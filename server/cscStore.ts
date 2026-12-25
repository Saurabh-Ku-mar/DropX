import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import fssync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export type PaperSize = 'A4' | 'A3' | 'A5' | 'Legal' | 'Letter' | 'Custom';
export type ScaleMode = 'fit' | 'actual';
export type PrintQuality = 'draft' | 'normal' | 'high';
export type ColorMode = 'bw' | 'color';
export type DuplexMode = 'single' | 'double';
export type OrientationMode = 'portrait' | 'landscape';
export type PrintPriority = 'normal' | 'urgent';
export type JobStatus = 'pending' | 'claimed' | 'printing' | 'completed' | 'failed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'pending_verification' | 'paid' | 'refunded';

export interface PricingConfig {
  a4Bw: number;
  a4Color: number;
  a3Bw?: number;
  a3Color?: number;
  a5Bw: number;
  a5Color: number;
  legalBw: number;
  legalColor: number;
  letterBw: number;
  letterColor: number;
  duplexDiscountPercent: number;
  urgentSurcharge: number;
  currency: 'INR';
}

export interface CenterConfig {
  centerName: string;
  address: string;
  contactPhone: string;
  upiId: string;
  upiPayeeName: string;
  autoPrintEnabled: boolean;
  maxUploadMb: number;
  retentionHours: number;
  avgSecondsPerPage: number;
}

export interface PrintJobRecord {
  id: string;
  tokenNumber: string;
  tokenDate: string;
  idempotencyKey: string;
  customerTokenHash: string;
  customerName: string;
  mobileNumber: string;
  fileName: string;
  storedFileName: string | null;
  fileDeleted: boolean;
  fileSize: number;
  mimeType: string;
  sha256: string;
  totalDocumentPages: number;
  pageSelection: 'all' | 'range';
  pageRange: string;
  selectedPageCount: number;
  copies: number;
  paperSize: PaperSize;
  colorMode: ColorMode;
  duplex: DuplexMode;
  orientation: OrientationMode;
  priority: PrintPriority;
  printerName: string;
  instructions: string;
  pricePerPage: number;
  subtotal: number;
  urgentFee: number;
  totalPrice: number;
  currency: 'INR';
  paymentStatus: PaymentStatus;
  paymentRef: string;
  status: JobStatus;
  sourceMode: 'local' | 'online';
  statusNote: string;
  errorMessage: string;
  agentConfirmed: boolean;
  spoolerJobId: string;
  attempts: number;
  createdAt: number;
  updatedAt: number;
  startedAt: number | null;
  completedAt: number | null;
  expiresAt: number;
  customWidthMm?: number;
  customHeightMm?: number;
  scaleMode?: ScaleMode;
  marginMm?: number;
  printQuality?: PrintQuality;
  editedFromJobId?: string;
  operatorConfirmedAt?: number | null;
}

export interface PrinterInfo {
  name: string;
  isDefault: boolean;
  status: 'ready' | 'offline' | 'busy' | 'error' | 'unknown';
  paperStatus?: string;
  portName?: string;
}

export interface AgentHeartbeatState {
  connected: boolean;
  agentName: string;
  platform: string;
  version: string;
  lastSeenAt: number;
  printers: PrinterInfo[];
  defaultPrinter: string;
  note: string;
}

interface PersistedState {
  version: number;
  operatorSalt?: string;
  operatorPasswordHash?: string;
  agentTokenHash?: string;
  agentTokenHint?: string;
  queuePaused: boolean;
  lastTokenDate: string;
  lastTokenSeq: number;
  pricing: PricingConfig;
  center: CenterConfig;
  jobs: PrintJobRecord[];
  lastAgent?: AgentHeartbeatState;
}

export interface PublicQueueEntry {
  tokenNumber: string;
  status: JobStatus;
  priority: PrintPriority;
  paperSize: PaperSize;
  colorMode: ColorMode;
  billablePages: number;
  copies: number;
  queuePosition: number;
  estimatedWaitMinutes: number;
  createdAt: number;
}

export const DEFAULT_PRICING: PricingConfig = {
  a4Bw: 3,
  a4Color: 10,
  a3Bw: 8,
  a3Color: 25,
  a5Bw: 2,
  a5Color: 8,
  legalBw: 5,
  legalColor: 15,
  letterBw: 3,
  letterColor: 10,
  duplexDiscountPercent: 10,
  urgentSurcharge: 5,
  currency: 'INR',
};

export function createDefaultCenter(): CenterConfig {
  const retentionRaw = Number(process.env.CSC_UPLOAD_RETENTION_HOURS || 24);
  return {
    centerName: (process.env.CSC_CENTER_NAME || 'DROPX CSC Digital Seva Centre').trim(),
    address: '',
    contactPhone: '',
    upiId: (process.env.CSC_UPI_ID || '').trim(),
    upiPayeeName: (process.env.CSC_CENTER_NAME || 'DROPX CSC Centre').trim(),
    autoPrintEnabled: false,
    maxUploadMb: 50,
    retentionHours: Number.isFinite(retentionRaw) && retentionRaw >= 1 && retentionRaw <= 168 ? retentionRaw : 24,
    avgSecondsPerPage: 8,
  };
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parsePageRangeCount(rangeStr: string, maxPages: number): {valid: boolean; count: number; normalized: string} {
  const safeMax = Math.max(1, Math.floor(maxPages));
  const cleaned = rangeStr.replace(/\s+/g, '');
  if (!cleaned) {
    return {valid: false, count: 0, normalized: ''};
  }
  const parts = cleaned.split(',');
  const pages = new Set<number>();
  for (const part of parts) {
    if (!part) return {valid: false, count: 0, normalized: ''};
    if (/^\d+$/.test(part)) {
      const p = Number(part);
      if (p < 1 || p > safeMax) return {valid: false, count: 0, normalized: ''};
      pages.add(p);
    } else if (/^\d+-\d+$/.test(part)) {
      const [sStr, eStr] = part.split('-');
      const start = Number(sStr);
      const end = Number(eStr);
      if (start < 1 || end < start || end > safeMax) {
        return {valid: false, count: 0, normalized: ''};
      }
      for (let p = start; p <= end; p++) pages.add(p);
    } else {
      return {valid: false, count: 0, normalized: ''};
    }
  }
  if (pages.size === 0) return {valid: false, count: 0, normalized: ''};
  const sorted = Array.from(pages).sort((a, b) => a - b);
  return {valid: true, count: sorted.length, normalized: cleaned};
}

export function calculatePrintPrice(
  pricing: PricingConfig,
  params: {
    paperSize: PaperSize;
    colorMode: ColorMode;
    duplex: DuplexMode;
    priority: PrintPriority;
    selectedPageCount: number;
    copies: number;
  }
): {pricePerPage: number; subtotal: number; urgentFee: number; totalPrice: number} {
  const key = `${params.paperSize.toLowerCase()}${params.colorMode === 'color' ? 'Color' : 'Bw'}` as keyof PricingConfig;
  const fallbackA4 = params.colorMode === 'color' ? pricing.a4Color : pricing.a4Bw;
  const fallbackA3 = params.paperSize === 'A3' ? (params.colorMode === 'color' ? 25 : 8) : fallbackA4;
  const rawUnit = pricing[key];
  const baseUnit = Number(rawUnit !== undefined ? rawUnit : fallbackA3);
  let effectiveUnit = baseUnit;
  if (params.duplex === 'double' && params.selectedPageCount > 1) {
    const discount = Math.max(0, Math.min(50, pricing.duplexDiscountPercent)) / 100;
    effectiveUnit = Math.max(0.5, Number((baseUnit * (1 - discount)).toFixed(2)));
  }
  const billableUnits = Math.max(1, params.selectedPageCount) * Math.max(1, params.copies);
  const subtotal = Number((effectiveUnit * billableUnits).toFixed(2));
  const urgentFee = params.priority === 'urgent' ? Math.max(0, Number(pricing.urgentSurcharge || 0)) : 0;
  const totalPrice = Number((subtotal + urgentFee).toFixed(2));
  return {pricePerPage: effectiveUnit, subtotal, urgentFee, totalPrice};
}

export function detectLanAddresses(): Array<{interfaceName: string; address: string; isPrivate: boolean}> {
  const nets = os.networkInterfaces();
  const list: Array<{interfaceName: string; address: string; isPrivate: boolean}> = [];
  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const addr = info.address;
      const isPrivate =
        addr.startsWith('192.168.') ||
        addr.startsWith('10.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(addr);
      list.push({interfaceName: name, address: addr, isPrivate});
    }
  }
  list.sort((a, b) => Number(b.isPrivate) - Number(a.isPrivate));
  return list;
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export class CscStore {
  public readonly dataDir: string;
  public readonly uploadsDir: string;
  private readonly statePath: string;
  private state: PersistedState;
  private writeChain: Promise<void> = Promise.resolve();
  private operatorSessions = new Map<string, {expiresAt: number; createdAt: number}>();
  private failedLogins = new Map<string, {count: number; resetAt: number}>();
  private cleanupTimer: NodeJS.Timeout;
  private sseClients = new Set<(event: string, data: unknown) => void>();

  constructor() {
    const configuredDir = process.env.CSC_DATA_DIR?.trim();
    this.dataDir = configuredDir ? path.resolve(configuredDir) : path.resolve(__dirname, 'data');
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.statePath = path.join(this.dataDir, 'csc-state.json');

    fssync.mkdirSync(this.uploadsDir, {recursive: true});
    this.state = this.loadStateSync();
    this.recoverInterruptedJobs();

    this.cleanupTimer = setInterval(() => {
      void this.cleanupExpiredFilesAndSessions();
    }, 5 * 60_000);
    this.cleanupTimer.unref();
  }

  private loadStateSync(): PersistedState {
    const fallback: PersistedState = {
      version: 1,
      queuePaused: false,
      lastTokenDate: getTodayKey(),
      lastTokenSeq: 0,
      pricing: {...DEFAULT_PRICING},
      center: createDefaultCenter(),
      jobs: [],
    };
    try {
      if (!fssync.existsSync(this.statePath)) return fallback;
      const raw = fssync.readFileSync(this.statePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        ...fallback,
        ...parsed,
        pricing: {...DEFAULT_PRICING, ...(parsed.pricing || {})},
        center: {...createDefaultCenter(), ...(parsed.center || {})},
        jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
      };
    } catch {
      return fallback;
    }
  }

  private recoverInterruptedJobs(): void {
    let changed = false;
    for (const job of this.state.jobs) {
      if (job.status === 'claimed' || job.status === 'printing') {
        job.status = 'pending';
        job.statusNote = 'Recovered to queue after server restart.';
        job.updatedAt = Date.now();
        changed = true;
      }
    }
    if (changed) {
      void this.persist();
    }
  }

  public async persist(): Promise<void> {
    this.writeChain = this.writeChain
      .then(async () => {
        const tmp = `${this.statePath}.${process.pid}.${Date.now()}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(this.state, null, 2), 'utf-8');
        await fs.rename(tmp, this.statePath);
      })
      .catch(() => {
        // Keep in-memory state intact if transient FS error occurs
      });
    return this.writeChain;
  }

  public subscribeEvents(listener: (event: string, data: unknown) => void): () => void {
    this.sseClients.add(listener);
    return () => this.sseClients.delete(listener);
  }

  public broadcast(event: string, data: unknown): void {
    for (const fn of this.sseClients) {
      try {
        fn(event, data);
      } catch {
        // Ignore stale listener
      }
    }
  }

  // ---- Authentication helpers ----

  public isEnvOperatorPasscodeSet(): boolean {
    return Boolean(process.env.OPERATOR_PASSCODE && process.env.OPERATOR_PASSCODE.trim().length > 0);
  }

  public getOperatorAuthStatus(): {configured: boolean; needsSetup: boolean; source: 'env' | 'local' | 'none'} {
    if (this.isEnvOperatorPasscodeSet()) {
      return {configured: true, needsSetup: false, source: 'env'};
    }
    if (this.state.operatorPasswordHash && this.state.operatorSalt) {
      return {configured: true, needsSetup: false, source: 'local'};
    }
    return {configured: false, needsSetup: true, source: 'none'};
  }

  public async setupInitialOperatorPassword(password: string): Promise<{ok: boolean; error?: string}> {
    if (this.isEnvOperatorPasscodeSet()) {
      return {ok: false, error: 'Operator passcode is already managed by server configuration.'};
    }
    if (this.state.operatorPasswordHash && this.state.operatorSalt) {
      return {ok: false, error: 'Operator account has already been initialized.'};
    }
    if (password.length < 8 || password.length > 128) {
      return {ok: false, error: 'Password must be between 8 and 128 characters.'};
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 32).toString('hex');
    this.state.operatorSalt = salt;
    this.state.operatorPasswordHash = hash;
    await this.persist();
    return {ok: true};
  }

  public verifyOperatorPassword(password: string, ip: string): {ok: boolean; token?: string; error?: string; status?: number} {
    const now = Date.now();
    const rate = this.failedLogins.get(ip);
    if (rate && now < rate.resetAt && rate.count >= 8) {
      return {ok: false, status: 429, error: 'Too many failed attempts. Wait 15 minutes and try again.'};
    }

    const authStatus = this.getOperatorAuthStatus();
    if (!authStatus.configured) {
      return {ok: false, status: 400, error: 'Operator password is not configured yet.'};
    }

    let valid = false;
    if (this.isEnvOperatorPasscodeSet()) {
      const envVal = process.env.OPERATOR_PASSCODE!.trim();
      const a = crypto.createHash('sha256').update(password).digest();
      const b = crypto.createHash('sha256').update(envVal).digest();
      valid = crypto.timingSafeEqual(a, b);
    } else if (this.state.operatorPasswordHash && this.state.operatorSalt) {
      const candidate = crypto.scryptSync(password, Buffer.from(this.state.operatorSalt, 'hex'), 32);
      const expected = Buffer.from(this.state.operatorPasswordHash, 'hex');
      if (candidate.length === expected.length) {
        valid = crypto.timingSafeEqual(candidate, expected);
      }
    }

    if (!valid) {
      this.failedLogins.set(ip, {
        count: rate && now < rate.resetAt ? rate.count + 1 : 1,
        resetAt: rate && now < rate.resetAt ? rate.resetAt : now + 15 * 60_000,
      });
      return {ok: false, status: 401, error: 'Invalid operator password.'};
    }

    this.failedLogins.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    this.operatorSessions.set(tokenHash, {
      createdAt: now,
      expiresAt: now + 12 * 60 * 60_000,
    });
    return {ok: true, token};
  }

  public isValidOperatorToken(rawToken: string | undefined): boolean {
    if (!rawToken) return false;
    const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const session = this.operatorSessions.get(hash);
    if (!session) return false;
    if (Date.now() >= session.expiresAt) {
      this.operatorSessions.delete(hash);
      return false;
    }
    return true;
  }

  public revokeOperatorToken(rawToken: string | undefined): void {
    if (!rawToken) return;
    const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
    this.operatorSessions.delete(hash);
  }

  public async changeOperatorPassword(currentPassword: string, newPassword: string, ip: string): Promise<{ok: boolean; error?: string}> {
    if (this.isEnvOperatorPasscodeSet()) {
      return {ok: false, error: 'Passcode is controlled by the OPERATOR_PASSCODE environment variable.'};
    }
    const check = this.verifyOperatorPassword(currentPassword, ip);
    if (!check.ok) return {ok: false, error: check.error || 'Current password is incorrect.'};
    if (check.token) this.revokeOperatorToken(check.token);
    if (newPassword.length < 8 || newPassword.length > 128) {
      return {ok: false, error: 'New password must be between 8 and 128 characters.'};
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(newPassword, Buffer.from(salt, 'hex'), 32).toString('hex');
    this.state.operatorSalt = salt;
    this.state.operatorPasswordHash = hash;
    await this.persist();
    return {ok: true};
  }

  // ---- Print Agent auth ----

  public getAgentTokenInfo(): {configured: boolean; source: 'env' | 'local' | 'none'; hint: string} {
    if (process.env.PRINT_AGENT_TOKEN && process.env.PRINT_AGENT_TOKEN.trim().length > 0) {
      const val = process.env.PRINT_AGENT_TOKEN.trim();
      return {configured: true, source: 'env', hint: `••••${val.slice(-4)}`};
    }
    if (this.state.agentTokenHash) {
      return {configured: true, source: 'local', hint: this.state.agentTokenHint || '••••'};
    }
    return {configured: false, source: 'none', hint: ''};
  }

  public async rotateAgentToken(): Promise<{ok: boolean; token?: string; hint?: string; error?: string}> {
    if (process.env.PRINT_AGENT_TOKEN && process.env.PRINT_AGENT_TOKEN.trim().length > 0) {
      return {ok: false, error: 'PRINT_AGENT_TOKEN is managed by environment variables on the server.'};
    }
    const token = `dxp_${crypto.randomBytes(24).toString('hex')}`;
    this.state.agentTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    this.state.agentTokenHint = `••••${token.slice(-4)}`;
    await this.persist();
    return {ok: true, token, hint: this.state.agentTokenHint};
  }

  public isValidAgentToken(rawToken: string | undefined): boolean {
    if (!rawToken) return false;
    const candidateHash = crypto.createHash('sha256').update(rawToken).digest();
    const envTok = process.env.PRINT_AGENT_TOKEN?.trim();
    if (envTok) {
      const expected = crypto.createHash('sha256').update(envTok).digest();
      return crypto.timingSafeEqual(candidateHash, expected);
    }
    if (this.state.agentTokenHash) {
      const expected = Buffer.from(this.state.agentTokenHash, 'hex');
      if (candidateHash.length === expected.length) {
        return crypto.timingSafeEqual(candidateHash, expected);
      }
    }
    return false;
  }

  // ---- Config & Agent state ----

  public getPricing(): PricingConfig {
    return {...this.state.pricing};
  }

  public async updatePricing(next: Partial<PricingConfig>): Promise<PricingConfig> {
    const sanitizeNum = (val: unknown, fallback: number, min = 0, max = 500) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= min && n <= max ? Number(n.toFixed(2)) : fallback;
    };
    this.state.pricing = {
      a4Bw: sanitizeNum(next.a4Bw, this.state.pricing.a4Bw, 0.5, 500),
      a4Color: sanitizeNum(next.a4Color, this.state.pricing.a4Color, 0.5, 500),
      a3Bw: sanitizeNum(next.a3Bw, this.state.pricing.a3Bw ?? 8, 0.5, 500),
      a3Color: sanitizeNum(next.a3Color, this.state.pricing.a3Color ?? 25, 0.5, 500),
      a5Bw: sanitizeNum(next.a5Bw, this.state.pricing.a5Bw, 0.5, 500),
      a5Color: sanitizeNum(next.a5Color, this.state.pricing.a5Color, 0.5, 500),
      legalBw: sanitizeNum(next.legalBw, this.state.pricing.legalBw, 0.5, 500),
      legalColor: sanitizeNum(next.legalColor, this.state.pricing.legalColor, 0.5, 500),
      letterBw: sanitizeNum(next.letterBw, this.state.pricing.letterBw, 0.5, 500),
      letterColor: sanitizeNum(next.letterColor, this.state.pricing.letterColor, 0.5, 500),
      duplexDiscountPercent: sanitizeNum(next.duplexDiscountPercent, this.state.pricing.duplexDiscountPercent, 0, 50),
      urgentSurcharge: sanitizeNum(next.urgentSurcharge, this.state.pricing.urgentSurcharge, 0, 200),
      currency: 'INR',
    };
    await this.persist();
    this.broadcast('config_updated', {pricing: this.state.pricing});
    return {...this.state.pricing};
  }

  public getCenterConfig(): CenterConfig {
    return {...this.state.center};
  }

  public async updateCenterConfig(next: Partial<CenterConfig>): Promise<CenterConfig> {
    const cleanText = (v: unknown, max: number, fb: string) =>
      typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max) : fb;
    const retention = Number(next.retentionHours);
    const maxMb = Number(next.maxUploadMb);
    const avgSec = Number(next.avgSecondsPerPage);
    this.state.center = {
      centerName: cleanText(next.centerName, 100, this.state.center.centerName) || 'DROPX CSC Centre',
      address: cleanText(next.address, 200, this.state.center.address),
      contactPhone: cleanText(next.contactPhone, 24, this.state.center.contactPhone),
      upiId: cleanText(next.upiId, 80, this.state.center.upiId),
      upiPayeeName: cleanText(next.upiPayeeName, 80, this.state.center.upiPayeeName),
      autoPrintEnabled: typeof next.autoPrintEnabled === 'boolean' ? next.autoPrintEnabled : this.state.center.autoPrintEnabled,
      maxUploadMb: Number.isFinite(maxMb) && maxMb >= 1 && maxMb <= 100 ? Math.round(maxMb) : this.state.center.maxUploadMb,
      retentionHours: Number.isFinite(retention) && retention >= 1 && retention <= 168 ? Math.round(retention) : this.state.center.retentionHours,
      avgSecondsPerPage: Number.isFinite(avgSec) && avgSec >= 1 && avgSec <= 120 ? Math.round(avgSec) : this.state.center.avgSecondsPerPage,
    };
    await this.persist();
    this.broadcast('config_updated', {center: this.state.center});
    return {...this.state.center};
  }

  public isQueuePaused(): boolean {
    return this.state.queuePaused;
  }

  public async setQueuePaused(paused: boolean): Promise<boolean> {
    this.state.queuePaused = paused;
    await this.persist();
    this.broadcast('queue_updated', {paused, summary: this.getPublicQueueSummary()});
    return paused;
  }

  public getAgentStatus(): AgentHeartbeatState {
    const last = this.state.lastAgent;
    if (!last) {
      return {
        connected: false,
        agentName: '',
        platform: '',
        version: '',
        lastSeenAt: 0,
        printers: [],
        defaultPrinter: '',
        note: 'No Windows Print Agent has connected yet.',
      };
    }
    const isAlive = Date.now() - last.lastSeenAt < 30_000;
    return {...last, connected: isAlive};
  }

  public async recordAgentHeartbeat(payload: {
    agentName: string;
    platform: string;
    version: string;
    printers: PrinterInfo[];
    defaultPrinter: string;
    note?: string;
  }): Promise<AgentHeartbeatState> {
    this.state.lastAgent = {
      connected: true,
      agentName: payload.agentName.slice(0, 64),
      platform: payload.platform.slice(0, 64),
      version: payload.version.slice(0, 32),
      lastSeenAt: Date.now(),
      printers: payload.printers.slice(0, 30),
      defaultPrinter: payload.defaultPrinter.slice(0, 128),
      note: (payload.note || '').slice(0, 200),
    };
    await this.persist();
    this.broadcast('agent_status', this.getAgentStatus());
    return this.getAgentStatus();
  }

  // ---- Print Jobs & File Confinement ----

  public resolveSafeUploadPath(storedFileName: string): string | null {
    if (!storedFileName || !/^[a-zA-Z0-9._-]+$/.test(storedFileName)) return null;
    const resolved = path.resolve(this.uploadsDir, storedFileName);
    if (!resolved.startsWith(this.uploadsDir + path.sep)) return null;
    return resolved;
  }

  public async saveUploadedBuffer(storedFileName: string, buffer: Buffer): Promise<string> {
    const safePath = this.resolveSafeUploadPath(storedFileName);
    if (!safePath) throw new Error('Invalid storage filename.');
    await fs.writeFile(safePath, buffer);
    return safePath;
  }

  public async deleteStoredFile(storedFileName: string | null): Promise<void> {
    if (!storedFileName) return;
    const safePath = this.resolveSafeUploadPath(storedFileName);
    if (!safePath) return;
    try {
      await fs.unlink(safePath);
    } catch {
      // Already deleted
    }
  }

  private nextTokenNumber(): {tokenNumber: string; tokenDate: string} {
    const today = getTodayKey();
    if (this.state.lastTokenDate !== today) {
      this.state.lastTokenDate = today;
      this.state.lastTokenSeq = 0;
    }
    this.state.lastTokenSeq += 1;
    const seq = String(this.state.lastTokenSeq).padStart(3, '0');
    return {tokenNumber: `CSC-${seq}`, tokenDate: today};
  }

  public findByIdempotencyKey(key: string): PrintJobRecord | undefined {
    if (!key) return undefined;
    return this.state.jobs.find((j) => j.idempotencyKey === key);
  }

  public async createJob(
    input: Omit<
      PrintJobRecord,
      | 'id'
      | 'tokenNumber'
      | 'tokenDate'
      | 'createdAt'
      | 'updatedAt'
      | 'startedAt'
      | 'completedAt'
      | 'expiresAt'
      | 'attempts'
      | 'agentConfirmed'
      | 'spoolerJobId'
    >
  ): Promise<PrintJobRecord> {
    const now = Date.now();
    const {tokenNumber, tokenDate} = this.nextTokenNumber();
    const retentionMs = Math.max(1, this.state.center.retentionHours) * 3600_000;
    const job: PrintJobRecord = {
      ...input,
      id: `job_${crypto.randomBytes(6).toString('hex')}`,
      tokenNumber,
      tokenDate,
      attempts: 0,
      agentConfirmed: false,
      spoolerJobId: '',
      createdAt: now,
      updatedAt: now,
      startedAt: null,
      completedAt: null,
      expiresAt: now + retentionMs,
    };
    this.state.jobs.unshift(job);
    if (this.state.jobs.length > 2000) {
      const removed = this.state.jobs.splice(2000);
      for (const r of removed) void this.deleteStoredFile(r.storedFileName);
    }
    await this.persist();
    this.broadcast('queue_updated', {jobId: job.id, tokenNumber: job.tokenNumber, status: job.status});
    return job;
  }

  public getJobById(id: string): PrintJobRecord | undefined {
    return this.state.jobs.find((j) => j.id === id);
  }

  public getJobByToken(tokenNumber: string): PrintJobRecord | undefined {
    const norm = tokenNumber.trim().toUpperCase();
    return this.state.jobs.find((j) => j.tokenNumber.toUpperCase() === norm);
  }

  public getAllJobs(): PrintJobRecord[] {
    return this.state.jobs.map((j) => ({...j}));
  }

  public getQueueMetricsForJob(jobId: string): {queuePosition: number; estimatedWaitMinutes: number} {
    const active = this.state.jobs
      .filter((j) => j.status === 'pending' || j.status === 'claimed' || j.status === 'printing')
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
        return a.createdAt - b.createdAt;
      });
    const idx = active.findIndex((j) => j.id === jobId);
    if (idx === -1) return {queuePosition: 0, estimatedWaitMinutes: 0};
    let pagesAhead = 0;
    for (let i = 0; i <= idx; i++) {
      pagesAhead += active[i].selectedPageCount * active[i].copies;
    }
    const seconds = pagesAhead * Math.max(2, this.state.center.avgSecondsPerPage);
    return {
      queuePosition: idx + 1,
      estimatedWaitMinutes: Math.max(1, Math.ceil(seconds / 60)),
    };
  }

  public getPublicQueueSummary(): {
    paused: boolean;
    pendingCount: number;
    printingCount: number;
    completedToday: number;
    entries: PublicQueueEntry[];
  } {
    const today = getTodayKey();
    const active = this.state.jobs
      .filter((j) => j.status === 'pending' || j.status === 'claimed' || j.status === 'printing')
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
        return a.createdAt - b.createdAt;
      });
    let cumulativePages = 0;
    const entries: PublicQueueEntry[] = active.slice(0, 30).map((j, idx) => {
      const billablePages = j.selectedPageCount * j.copies;
      cumulativePages += billablePages;
      const waitMin = Math.max(1, Math.ceil((cumulativePages * Math.max(2, this.state.center.avgSecondsPerPage)) / 60));
      return {
        tokenNumber: j.tokenNumber,
        status: j.status,
        priority: j.priority,
        paperSize: j.paperSize,
        colorMode: j.colorMode,
        billablePages,
        copies: j.copies,
        queuePosition: idx + 1,
        estimatedWaitMinutes: waitMin,
        createdAt: j.createdAt,
      };
    });
    const completedToday = this.state.jobs.filter((j) => j.tokenDate === today && j.status === 'completed').length;
    return {
      paused: this.state.queuePaused,
      pendingCount: active.filter((j) => j.status === 'pending').length,
      printingCount: active.filter((j) => j.status === 'claimed' || j.status === 'printing').length,
      completedToday,
      entries,
    };
  }

  public getDailyStats(dateKey = getTodayKey()) {
    const dayJobs = this.state.jobs.filter((j) => j.tokenDate === dateKey);
    const activeJobs = dayJobs.filter((j) => j.status !== 'cancelled');
    const completedJobs = dayJobs.filter((j) => j.status === 'completed');
    const failedJobs = dayJobs.filter((j) => j.status === 'failed');
    const pendingJobs = dayJobs.filter((j) => j.status === 'pending' || j.status === 'claimed' || j.status === 'printing');
    const totalIncome = activeJobs.reduce((s, j) => s + j.totalPrice, 0);
    const paidIncome = activeJobs.filter((j) => j.paymentStatus === 'paid').reduce((s, j) => s + j.totalPrice, 0);
    const totalPrintPages = completedJobs.reduce((s, j) => s + j.selectedPageCount * j.copies, 0);
    const customers = new Set(activeJobs.map((j) => j.mobileNumber || j.customerName || j.id));
    return {
      date: dateKey,
      totalJobs: dayJobs.length,
      pendingCount: pendingJobs.length,
      completedCount: completedJobs.length,
      failedCount: failedJobs.length,
      totalIncome: Number(totalIncome.toFixed(2)),
      paidIncome: Number(paidIncome.toFixed(2)),
      unpaidIncome: Number(Math.max(0, totalIncome - paidIncome).toFixed(2)),
      totalPrintPages,
      uniqueCustomers: customers.size,
    };
  }

  public async claimNextPendingJob(): Promise<PrintJobRecord | null> {
    if (this.state.queuePaused) return null;
    const candidates = this.state.jobs
      .filter((j) => j.status === 'pending' && !j.fileDeleted && Boolean(j.storedFileName))
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
        return a.createdAt - b.createdAt;
      });
    const next = candidates[0];
    if (!next) return null;
    next.status = 'claimed';
    next.attempts += 1;
    next.startedAt = Date.now();
    next.updatedAt = Date.now();
    next.statusNote = 'Claimed by Windows Print Agent.';
    await this.persist();
    this.broadcast('queue_updated', {jobId: next.id, tokenNumber: next.tokenNumber, status: next.status});
    return {...next};
  }

  public async updateJob(
    id: string,
    mutate: (job: PrintJobRecord) => void
  ): Promise<PrintJobRecord | null> {
    const job = this.state.jobs.find((j) => j.id === id);
    if (!job) return null;
    mutate(job);
    job.updatedAt = Date.now();
    await this.persist();
    this.broadcast('queue_updated', {jobId: job.id, tokenNumber: job.tokenNumber, status: job.status});
    return {...job};
  }

  public async deleteJobDocument(id: string): Promise<PrintJobRecord | null> {
    const job = this.state.jobs.find((j) => j.id === id);
    if (!job) return null;
    await this.deleteStoredFile(job.storedFileName);
    job.storedFileName = null;
    job.fileDeleted = true;
    job.updatedAt = Date.now();
    if (job.status === 'pending') {
      job.status = 'cancelled';
      job.statusNote = 'Cancelled because uploaded document was deleted.';
    }
    await this.persist();
    this.broadcast('queue_updated', {jobId: job.id, tokenNumber: job.tokenNumber, status: job.status});
    return {...job};
  }

  public async cleanupExpiredFilesAndSessions(): Promise<number> {
    const now = Date.now();
    for (const [k, s] of this.operatorSessions.entries()) {
      if (now >= s.expiresAt) this.operatorSessions.delete(k);
    }
    let cleaned = 0;
    for (const job of this.state.jobs) {
      if (!job.fileDeleted && job.storedFileName && now >= job.expiresAt) {
        await this.deleteStoredFile(job.storedFileName);
        job.storedFileName = null;
        job.fileDeleted = true;
        cleaned += 1;
      }
    }
    if (cleaned > 0) await this.persist();
    return cleaned;
  }

  public sanitizeJobForCustomer(job: PrintJobRecord) {
    const metrics = this.getQueueMetricsForJob(job.id);
    return {
      id: job.id,
      tokenNumber: job.tokenNumber,
      customerName: job.customerName,
      mobileNumber: job.mobileNumber,
      fileName: job.fileName,
      fileDeleted: job.fileDeleted,
      fileSize: job.fileSize,
      mimeType: job.mimeType,
      sha256: job.sha256,
      totalDocumentPages: job.totalDocumentPages,
      pageSelection: job.pageSelection,
      pageRange: job.pageRange,
      selectedPageCount: job.selectedPageCount,
      copies: job.copies,
      paperSize: job.paperSize,
      colorMode: job.colorMode,
      duplex: job.duplex,
      orientation: job.orientation,
      priority: job.priority,
      printerName: job.printerName,
      instructions: job.instructions,
      pricePerPage: job.pricePerPage,
      subtotal: job.subtotal,
      urgentFee: job.urgentFee,
      totalPrice: job.totalPrice,
      currency: job.currency,
      paymentStatus: job.paymentStatus,
      paymentRef: job.paymentRef,
      status: job.status,
      sourceMode: job.sourceMode,
      statusNote: job.statusNote,
      errorMessage: job.errorMessage,
      agentConfirmed: job.agentConfirmed,
      queuePosition: metrics.queuePosition,
      estimatedWaitMinutes: metrics.estimatedWaitMinutes,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      completedAt: job.completedAt,
      expiresAt: job.expiresAt,
      customWidthMm: job.customWidthMm,
      customHeightMm: job.customHeightMm,
      scaleMode: job.scaleMode,
      marginMm: job.marginMm,
      printQuality: job.printQuality,
      editedFromJobId: job.editedFromJobId,
      operatorConfirmedAt: job.operatorConfirmedAt,
    };
  }

  public sanitizeJobForOperator(job: PrintJobRecord) {
    return {
      ...this.sanitizeJobForCustomer(job),
      spoolerJobId: job.spoolerJobId,
      attempts: job.attempts,
    };
  }

  public exportJobsCsv(dateFilter?: string): string {
    const rows = dateFilter ? this.state.jobs.filter((j) => j.tokenDate === dateFilter) : this.state.jobs;
    const header = [
      'Token',
      'Date',
      'Job ID',
      'Customer Name',
      'Mobile',
      'File Name',
      'Pages',
      'Copies',
      'Paper Size',
      'Color Mode',
      'Duplex',
      'Priority',
      'Status',
      'Payment Status',
      'Amount (INR)',
      'Payment Ref',
      'Source Mode',
      'Agent Confirmed',
      'Spooler Job ID',
    ].map(sanitizeCsvCell);
    const lines = [header.join(',')];
    for (const j of rows) {
      lines.push(
        [
          j.tokenNumber,
          j.tokenDate,
          j.id,
          j.customerName,
          j.mobileNumber,
          j.fileName,
          j.selectedPageCount,
          j.copies,
          j.paperSize,
          j.colorMode,
          j.duplex,
          j.priority,
          j.status,
          j.paymentStatus,
          j.totalPrice,
          j.paymentRef,
          j.sourceMode,
          j.agentConfirmed ? 'YES' : 'NO',
          j.spoolerJobId,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      );
    }
    return lines.join('\r\n');
  }
}
