export type PaperSize = 'A4' | 'A3' | 'A5' | 'Legal' | 'Letter' | 'Custom';
export type ScaleMode = 'fit' | 'actual';
export type PrintQuality = 'draft' | 'normal' | 'high';
export type ColorMode = 'bw' | 'color';
export type DuplexMode = 'single' | 'double';
export type OrientationMode = 'portrait' | 'landscape';
export type PrintPriority = 'normal' | 'urgent';
export type JobStatus = 'pending' | 'claimed' | 'printing' | 'completed' | 'failed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'pending_verification' | 'paid' | 'refunded';
export type CscOperationMode = 'local' | 'online';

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

export interface CenterPublicConfig {
  centerName: string;
  address: string;
  contactPhone: string;
  upiId: string;
  upiPayeeName: string;
  autoPrintEnabled: boolean;
  maxUploadMb: number;
  retentionHours: number;
  avgSecondsPerPage?: number;
}

export interface PrinterInfo {
  name: string;
  isDefault: boolean;
  status: 'ready' | 'offline' | 'busy' | 'error' | 'unknown';
  paperStatus?: string;
  portName?: string;
}

export interface NetworkInfoResponse {
  reachable: boolean;
  service: string;
  port: number;
  lanIp: string;
  lanUrl: string;
  interfaces: Array<{interfaceName: string; address: string; isPrivate: boolean}>;
  center: CenterPublicConfig;
  pricing: PricingConfig;
  agent: {
    connected: boolean;
    printers: PrinterInfo[];
    defaultPrinter: string;
    lastSeenAt: number;
  };
  queuePaused: boolean;
  timestamp: number;
}

export interface PrintJobView {
  id: string;
  tokenNumber: string;
  customerName: string;
  mobileNumber: string;
  fileName: string;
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
  queuePosition: number;
  estimatedWaitMinutes: number;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
  expiresAt: number;
  spoolerJobId?: string;
  attempts?: number;
  customWidthMm?: number;
  customHeightMm?: number;
  scaleMode?: ScaleMode;
  marginMm?: number;
  printQuality?: PrintQuality;
  editedFromJobId?: string;
  operatorConfirmedAt?: number | null;
}

export interface PublicQueueSummary {
  paused: boolean;
  pendingCount: number;
  printingCount: number;
  completedToday: number;
  entries: Array<{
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
  }>;
}

export interface DailyStats {
  date: string;
  totalJobs: number;
  pendingCount: number;
  completedCount: number;
  failedCount: number;
  totalIncome: number;
  paidIncome: number;
  unpaidIncome: number;
  totalPrintPages: number;
  uniqueCustomers: number;
}

export interface SavedCustomerJobRef {
  id: string;
  tokenNumber: string;
  customerAccessToken: string;
  fileName: string;
  totalPrice: number;
  createdAt: number;
}

const CUSTOMER_JOBS_KEY = 'dropx_csc_customer_jobs_v1';
const LOCAL_BASE_KEY = 'dropx_csc_local_base_url';

export function getSavedLocalBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return (window.localStorage.getItem(LOCAL_BASE_KEY) || '').replace(/\/+$/, '');
}

export function setSavedLocalBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    window.localStorage.removeItem(LOCAL_BASE_KEY);
  } else {
    window.localStorage.setItem(LOCAL_BASE_KEY, cleaned);
  }
}

export function resolveApiBaseUrl(mode: CscOperationMode): string {
  if (mode === 'local') {
    const custom = getSavedLocalBaseUrl();
    if (custom) return custom;
  }
  return '';
}

export function isPrivateHostname(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.endsWith('.local') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)
  );
}

export function getSavedCustomerJobs(): SavedCustomerJobRef[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOMER_JOBS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomerJobRef(ref: SavedCustomerJobRef): void {
  if (typeof window === 'undefined') return;
  const existing = getSavedCustomerJobs().filter((j) => j.id !== ref.id);
  const next = [ref, ...existing].slice(0, 50);
  window.localStorage.setItem(CUSTOMER_JOBS_KEY, JSON.stringify(next));
}

export function removeCustomerJobRef(jobId: string): void {
  if (typeof window === 'undefined') return;
  const next = getSavedCustomerJobs().filter((j) => j.id !== jobId);
  window.localStorage.setItem(CUSTOMER_JOBS_KEY, JSON.stringify(next));
}

export function computeClientEstimate(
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
  const units = Math.max(1, params.selectedPageCount) * Math.max(1, params.copies);
  const subtotal = Number((effectiveUnit * units).toFixed(2));
  const urgentFee = params.priority === 'urgent' ? Math.max(0, Number(pricing.urgentSurcharge || 0)) : 0;
  return {
    pricePerPage: effectiveUnit,
    subtotal,
    urgentFee,
    totalPrice: Number((subtotal + urgentFee).toFixed(2)),
  };
}

export function parsePageRangeLocal(rangeStr: string, maxPages: number): {valid: boolean; count: number; pages: number[]} {
  const safeMax = Math.max(1, Math.floor(maxPages));
  const cleaned = rangeStr.replace(/\s+/g, '');
  if (!cleaned) return {valid: false, count: 0, pages: []};
  const parts = cleaned.split(',');
  const set = new Set<number>();
  for (const part of parts) {
    if (!part) return {valid: false, count: 0, pages: []};
    if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n < 1 || n > safeMax) return {valid: false, count: 0, pages: []};
      set.add(n);
    } else if (/^\d+-\d+$/.test(part)) {
      const [aStr, bStr] = part.split('-');
      const a = Number(aStr);
      const b = Number(bStr);
      if (a < 1 || b < a || b > safeMax) return {valid: false, count: 0, pages: []};
      for (let i = a; i <= b; i++) set.add(i);
    } else {
      return {valid: false, count: 0, pages: []};
    }
  }
  const pages = Array.from(set).sort((x, y) => x - y);
  return {valid: pages.length > 0, count: pages.length, pages};
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  note: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.payeeName.trim() || 'DROPX CSC');
  const am = params.amount.toFixed(2);
  const tn = encodeURIComponent(params.note.slice(0, 60));
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}
