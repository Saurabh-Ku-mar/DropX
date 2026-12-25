#!/usr/bin/env node
/**
 * DROPX Windows Local Print Agent
 * Connects a Windows CSC computer's real print spooler to the DROPX CSC server.
 * Zero external dependencies — requires Node.js 20+.
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import fssync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const execFileAsync = promisify(execFile);

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fssync.existsSync(envPath)) return;
  const content = fssync.readFileSync(envPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const SERVER_URL = (process.env.DROPX_SERVER_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const AGENT_TOKEN = (process.env.DROPX_AGENT_TOKEN || '').trim();
const AGENT_NAME = (process.env.DROPX_AGENT_NAME || os.hostname() || 'Windows CSC PC').slice(0, 64);
const SUMATRA_PATH = (process.env.SUMATRA_PDF_PATH || 'C:\\Program Files\\SumatraPDF\\SumatraPDF.exe').trim();
const POLL_MS = Math.max(3000, Number(process.env.POLL_INTERVAL_MS || 5000));
const TEMP_DIR = path.join(os.tmpdir(), 'dropx-print-agent');

if (!AGENT_TOKEN) {
  console.error('ERROR: DROPX_AGENT_TOKEN is required.');
  console.error('Generate a token in the DROPX Operator Dashboard -> Print Agent Settings, or set PRINT_AGENT_TOKEN on the server.');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${AGENT_TOKEN}`,
  'Content-Type': 'application/json',
};

function mapWinPrinterStatus(code) {
  // Windows CIM PrinterStatus: 1=Other, 2=Unknown, 3=Idle, 4=Printing, 5=Warmup, 6=Stopped, 7=Offline
  if (code === 3 || code === 0) return 'ready';
  if (code === 4 || code === 5) return 'busy';
  if (code === 6) return 'error';
  if (code === 7) return 'offline';
  return 'unknown';
}

async function discoverPrinters() {
  if (process.platform === 'win32') {
    try {
      const psScript = 'Get-Printer | Select-Object Name, Default, PrinterStatus, PortName | ConvertTo-Json -Compress';
      const {stdout} = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
        timeout: 10000,
      });
      const trimmed = stdout.trim();
      if (!trimmed) return {printers: [], defaultPrinter: ''};
      const raw = JSON.parse(trimmed);
      const list = Array.isArray(raw) ? raw : [raw];
      const printers = list.map((p) => ({
        name: String(p.Name || 'Printer'),
        isDefault: Boolean(p.Default),
        status: mapWinPrinterStatus(Number(p.PrinterStatus)),
        portName: String(p.PortName || ''),
      }));
      const def = printers.find((p) => p.isDefault)?.name || printers[0]?.name || '';
      return {printers, defaultPrinter: def};
    } catch (err) {
      return {
        printers: [],
        defaultPrinter: '',
        note: `PowerShell Get-Printer failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }
  return {
    printers: [],
    defaultPrinter: '',
    note: `Running on ${process.platform}; native Windows Print Spooler commands require win32.`,
  };
}

async function submitToWindowsSpooler(filePath, job) {
  if (process.platform !== 'win32') {
    throw new Error('Automatic physical spooler printing requires running this agent on Windows.');
  }

  const printerName = job.printerName && job.printerName !== 'Default Printer' ? job.printerName : '';
  const isPdf = job.mimeType === 'application/pdf';

  // Prefer SumatraPDF for silent PDF printing with exact copies/duplex/color/paper/range controls
  if (isPdf && fssync.existsSync(SUMATRA_PATH)) {
    const settings = [];
    if (job.copies > 1) settings.push(`${Math.min(200, job.copies)}x`);
    if (job.pageSelection === 'range' && job.pageRange) {
      settings.push(job.pageRange.replace(/[^0-9,-]/g, ''));
    }
    settings.push(job.colorMode === 'color' ? 'color' : 'monochrome');
    settings.push(job.duplex === 'double' ? 'duplex' : 'simplex');
    settings.push(job.orientation === 'landscape' ? 'landscape' : 'portrait');
    settings.push(job.scaleMode === 'actual' ? 'noscale' : 'fit');
    if (['A4', 'A3', 'A5', 'Legal', 'Letter'].includes(job.paperSize)) {
      settings.push(`paper=${job.paperSize}`);
    }

    const args = [];
    if (printerName) {
      args.push('-print-to', printerName);
    } else {
      args.push('-print-to-default');
    }
    args.push('-print-settings', settings.join(','), '-silent', '-exit-on-print', filePath);

    await execFileAsync(SUMATRA_PATH, args, {timeout: 120000});
    return {spoolerJobId: `SUMATRA-${Date.now()}`, note: `Dispatched to "${printerName || 'Default Printer'}" via SumatraPDF.`};
  }

  // Fallback for images or when SumatraPDF is not installed: Windows Shell PrintTo verb
  const escapedFile = filePath.replace(/'/g, "''");
  const escapedPrinter = printerName.replace(/'/g, "''");
  const psCmd = escapedPrinter
    ? `Start-Process -FilePath '${escapedFile}' -Verb PrintTo -ArgumentList '${escapedPrinter}' -WindowStyle Hidden -PassThru | Select-Object -ExpandProperty Id`
    : `Start-Process -FilePath '${escapedFile}' -Verb Print -WindowStyle Hidden -PassThru | Select-Object -ExpandProperty Id`;

  const {stdout} = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
    timeout: 60000,
  });
  const pid = stdout.trim() || String(Date.now());
  return {
    spoolerJobId: `WIN-${pid}`,
    note: `Submitted to Windows spooler (${printerName || 'Default Printer'}). Install SumatraPDF for exact duplex/color/copy flags.`,
  };
}

async function reportJobStatus(jobId, payload) {
  await fetch(`${SERVER_URL}/api/agent/jobs/${encodeURIComponent(jobId)}/status`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

async function processJob(job) {
  await fs.mkdir(TEMP_DIR, {recursive: true});
  const ext =
    job.mimeType === 'application/pdf'
      ? '.pdf'
      : job.mimeType === 'image/png'
        ? '.png'
        : job.mimeType === 'image/webp'
          ? '.webp'
          : '.jpg';
  const tempPath = path.join(TEMP_DIR, `${job.id}${ext}`);

  try {
    await reportJobStatus(job.id, {
      status: 'printing',
      note: `Agent "${AGENT_NAME}" downloading and verifying document...`,
    });

    const fileRes = await fetch(`${SERVER_URL}/api/agent/jobs/${encodeURIComponent(job.id)}/file`, {
      headers: {Authorization: `Bearer ${AGENT_TOKEN}`},
    });
    if (!fileRes.ok) {
      throw new Error(`Failed to download print file (HTTP ${fileRes.status}).`);
    }

    const arrayBuf = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const actualSha = crypto.createHash('sha256').update(buffer).digest('hex');
    if (job.sha256 && actualSha !== job.sha256) {
      throw new Error('File integrity checksum mismatch (SHA-256 verification failed).');
    }

    await fs.writeFile(tempPath, buffer);
    const spool = await submitToWindowsSpooler(tempPath, job);

    await reportJobStatus(job.id, {
      status: 'completed',
      spoolerJobId: spool.spoolerJobId,
      note: spool.note,
    });
    console.log(`[PRINTED] ${job.tokenNumber} (${job.fileName}) -> ${spool.spoolerJobId}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await reportJobStatus(job.id, {
      status: 'failed',
      error: message,
      note: `Print failed on ${AGENT_NAME}: ${message}`,
    });
    console.error(`[FAILED] ${job.tokenNumber}: ${message}`);
  } finally {
    try {
      await fs.unlink(tempPath);
    } catch {
      // Temp file already cleaned
    }
  }
}

let lastHeartbeat = 0;
let busy = false;

async function tick() {
  if (busy) return;
  busy = true;
  try {
    const now = Date.now();
    let autoPrintEnabled = false;
    let queuePaused = false;

    if (now - lastHeartbeat >= 10000) {
      const discovery = await discoverPrinters();
      const hbRes = await fetch(`${SERVER_URL}/api/agent/heartbeat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          agentName: AGENT_NAME,
          platform: process.platform,
          version: '1.0.0',
          printers: discovery.printers,
          defaultPrinter: discovery.defaultPrinter,
          note: discovery.note || '',
        }),
      });
      if (!hbRes.ok) {
        console.error(`[HEARTBEAT] Server responded HTTP ${hbRes.status}`);
        return;
      }
      const hbJson = await hbRes.json();
      autoPrintEnabled = Boolean(hbJson.autoPrintEnabled);
      queuePaused = Boolean(hbJson.queuePaused);
      lastHeartbeat = now;
    } else {
      const infoRes = await fetch(`${SERVER_URL}/api/csc/network-info`);
      if (infoRes.ok) {
        const info = await infoRes.json();
        autoPrintEnabled = Boolean(info.center?.autoPrintEnabled);
        queuePaused = Boolean(info.queuePaused);
      }
    }

    if (!queuePaused && (autoPrintEnabled || process.argv.includes('--auto-print'))) {
      const claimRes = await fetch(`${SERVER_URL}/api/agent/jobs/claim`, {
        method: 'POST',
        headers,
      });
      if (claimRes.ok) {
        const {job} = await claimRes.json();
        if (job) {
          await processJob(job);
        }
      }
    }
  } catch (err) {
    console.error(`[POLL] ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    busy = false;
  }
}

console.log(`DROPX Print Agent started (${AGENT_NAME}) -> ${SERVER_URL}`);
void tick();
setInterval(() => void tick(), POLL_MS);
