#!/usr/bin/env node
/**
 * DropX Print Agent — Windows local print bridge.
 * Binds only to 127.0.0.1. Requires a shared bearer token and exact allowed origins.
 * Node.js 22+; SumatraPDF is used for silent PDF spooling.
 */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = '127.0.0.1';
const PORT = Number(process.env.DROPX_PRINT_PORT || 17321);
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_COPIES = 10;
const JOB_DIR = path.join(os.tmpdir(), 'DropXPrint', 'queue');
const TOKEN_FILE = path.join(ROOT, 'agent-token.txt');
const CONFIG_FILE = path.join(ROOT, 'agent.config.json');

async function loadConfig() {
  let config = {};
  try { config = JSON.parse(await fs.readFile(CONFIG_FILE, 'utf8')); } catch {}
  let token = process.env.DROPX_PRINT_TOKEN || config.token;
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    await fs.writeFile(TOKEN_FILE, token + '\n', {mode: 0o600});
    console.log('\n[DropX Print] First-run pairing token saved to: ' + TOKEN_FILE);
  }
  const origins = (process.env.DROPX_ALLOWED_ORIGINS || config.allowedOrigins ||
    'https://dropx-six.vercel.app,http://localhost:5173')
    .split(',').map(x => x.trim()).filter(Boolean);
  const sumatraPath = process.env.DROPX_SUMATRA_PATH || config.sumatraPath ||
    'C:\\Program Files\\SumatraPDF\\SumatraPDF.exe';
  const printer = process.env.DROPX_PRINTER || config.printer || '';
  return {token, origins, sumatraPath, printer};
}

function send(res, status, body) {
  const data = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8',
    'Content-Length':data.length, 'Cache-Control':'no-store'});
  res.end(data);
}

function cors(req, res, config) {
  const origin = req.headers.origin || '';
  if (!origin || !config.origins.includes(origin)) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-File-Name, X-Print-Copies, X-Print-Color, X-Print-Paper, X-Print-Duplex');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '600');
  return true;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        reject(Object.assign(new Error('PDF exceeds the 25 MB limit.'), {status:413}));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeName(raw) {
  let name = 'DropX-print.pdf';
  try { name = decodeURIComponent(raw || name); } catch {}
  name = path.basename(name).replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').slice(0, 120);
  if (!name.toLowerCase().endsWith('.pdf')) name += '.pdf';
  return name || 'DropX-print.pdf';
}

function printArgs(config, filePath, req) {
  const copies = Number(req.headers['x-print-copies'] || 1);
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) {
    throw Object.assign(new Error('Copies must be between 1 and 10.'), {status:400});
  }
  const color = String(req.headers['x-print-color'] || 'color');
  if (!['color','monochrome'].includes(color)) throw Object.assign(new Error('Invalid color mode.'), {status:400});
  const paper = String(req.headers['x-print-paper'] || 'A4');
  if (!['A4','A5','Letter','Legal'].includes(paper)) throw Object.assign(new Error('Unsupported paper size.'), {status:400});
  const duplex = String(req.headers['x-print-duplex'] || 'false') === 'true';
  const settings = [copies + 'x', color, 'paper=' + paper];
  if (duplex) settings.push('duplexlong');
  const args = ['-silent', '-exit-on-print', '-print-settings', settings.join(',')];
  if (config.printer) args.push('-print-to', config.printer);
  else args.push('-print-to-default');
  args.push(filePath);
  return args;
}

function runPrint(exe, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, {windowsHide:true, stdio:['ignore','ignore','pipe']});
    let stderr = '';
    child.stderr.on('data', d => { stderr += d.toString().slice(0, 2000); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() :
      reject(new Error('SumatraPDF exited with code ' + code + (stderr ? ': ' + stderr : ''))));
  });
}

const config = await loadConfig();
await fs.mkdir(JOB_DIR, {recursive:true});
const server = http.createServer(async (req, res) => {
  if (!cors(req, res, config)) {
    send(res, 403, {error:'Origin not allowed. Configure DROPX_ALLOWED_ORIGINS.'});
    return;
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.url === '/health' && req.method === 'GET') {
    send(res, 200, {status:'ready', agent:'DropX Print', version:'1.0.0'});
    return;
  }
  if (req.url !== '/print' || req.method !== 'POST') {
    send(res, 404, {error:'Not found'}); return;
  }
  const auth = String(req.headers.authorization || '');
  const supplied = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const a = Buffer.from(supplied), b = Buffer.from(config.token);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    send(res, 401, {error:'Invalid pairing token.'}); return;
  }
  let filePath = '';
  try {
    if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/pdf')) {
      send(res, 415, {error:'Only PDF files can be printed.'}); return;
    }
    const data = await readBody(req);
    if (data.length < 5 || data.subarray(0,5).toString('ascii') !== '%PDF-') {
      send(res, 400, {error:'Invalid PDF content.'}); return;
    }
    const name = safeName(String(req.headers['x-file-name'] || 'DropX-print.pdf'));
    const jobId = crypto.randomUUID();
    filePath = path.join(JOB_DIR, jobId + '-' + name);
    await fs.writeFile(filePath, data, {flag:'wx'});
    const args = printArgs(config, filePath, req);
    await fs.access(config.sumatraPath);
    await runPrint(config.sumatraPath, args);
    send(res, 200, {status:'submitted', jobId, fileName:name,
      message:'Submitted to the Windows printer queue.'});
  } catch (err) {
    send(res, err.status || 500, {error:err.message || 'Print failed.'});
  } finally {
    if (filePath) setTimeout(() => fs.rm(filePath, {force:true}).catch(()=>{}), 60_000);
  }
});

server.listen(PORT, HOST, () => {
  console.log('[DropX Print] Listening on http://' + HOST + ':' + PORT);
  console.log('[DropX Print] Allowed web origins: ' + config.origins.join(', '));
  console.log('[DropX Print] Printer: ' + (config.printer || 'Windows default printer'));
  console.log('[DropX Print] Token file: ' + TOKEN_FILE);
  console.log('[DropX Print] Install SumatraPDF and keep this window running.');
});
server.on('error', err => { console.error('[DropX Print] Server error:', err); process.exitCode = 1; });
