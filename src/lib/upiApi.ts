export type PaymentOrderStatus =
  | 'CREATED'
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'EXPIRED'
  | 'MANUAL_REVIEW'
  | 'REFUNDED';

export type VerificationMode =
  | 'NONE'
  | 'AUTO_PROVIDER'
  | 'MANUAL_OPERATOR'
  | 'TEST_SIMULATED';

export type CentreStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED';
export type UpiQrMode = 'DYNAMIC_PROVIDER' | 'STATIC_UPI';
export type UpiConfigStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED';
export type ManualDecision = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'INFO_REQUESTED';
export type RefundMode = 'PROVIDER_API' | 'MANUAL_COUNTER';
export type RefundStatus = 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface UpiProviderStatus {
  providerKey: string;
  displayName: string;
  mode: 'TEST' | 'LIVE';
  configReady: boolean;
  isEnabled: boolean;
  supportsDynamicQr: boolean;
  supportsRefunds: boolean;
  notes: string;
}

export interface UpiServiceCatalogItem {
  key: string;
  label: string;
  labelEn: string;
  labelHi: string;
  basePaise: number;
  baseInr: number;
  unitLabel: string;
  allowCustomAmount: boolean;
}

export interface UpiSystemStatus {
  service: string;
  storageMode: 'neon_postgres' | 'test_memory';
  paymentMode: 'TEST' | 'LIVE';
  testMode: boolean;
  activeProvider: string;
  providers: UpiProviderStatus[];
  serviceCatalog: UpiServiceCatalogItem[];
}

export interface PublicCscCentre {
  cscCode: string;
  centreName: string;
  district: string;
  state: string;
  upiConfigured: boolean;
  upiVerified: boolean;
}

export interface CscCentre {
  id: string;
  cscCode: string;
  centreName: string;
  ownerName: string;
  mobile: string;
  email: string;
  address: string;
  state: string;
  district: string;
  status: CentreStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  cscId: string | null;
  username: string;
  email: string;
  fullName: string;
  role: 'CSC_OPERATOR' | 'SUPER_ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  lastLoginAt: string | null;
}

export interface CscUpiConfig {
  id: string;
  cscId: string;
  upiId: string;
  merchantDisplayName: string;
  bankDisplayLabel: string;
  qrMode: UpiQrMode;
  paymentInstructions: string;
  isVerified: boolean;
  status: UpiConfigStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UpiOrderView {
  id: string;
  cscId: string;
  orderNumber: string;
  printJobRef: string | null;
  serviceType: string;
  serviceDescription: string;
  customerName: string;
  amountPaise: number;
  amountInr: number;
  currency: 'INR';
  status: PaymentOrderStatus;
  verificationMode: VerificationMode;
  providerKey: string;
  qrPayload: string;
  failureReason: string;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  cscCode?: string;
  centreName?: string;
}

export interface UpiTransaction {
  id: string;
  cscId: string;
  orderId: string;
  providerKey: string;
  providerTransactionId: string | null;
  utrReference: string | null;
  amountPaise: number;
  currency: 'INR';
  status: string;
  source: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface ManualVerificationLog {
  id: string;
  cscId?: string;
  orderId?: string;
  submittedUtr: string;
  duplicateUtrDetected: boolean;
  decision: ManualDecision;
  reason: string;
  notes?: string;
  decidedAt: string | null;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  cscId: string;
  orderId: string;
  refundAmountPaise: number;
  reason: string;
  refundMode: RefundMode;
  status: RefundStatus;
  providerRefundRef: string | null;
  requestedAt: string;
  completedAt: string | null;
}

export interface AuditLogRecord {
  id: string;
  cscId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadataJson: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalOrders: number;
  todayTransactions: number;
  totalCollectionsPaise: number;
  todayCollectionsPaise: number;
  pendingCount: number;
  processingCount: number;
  paidCount: number;
  failedCount: number;
  expiredCount: number;
  manualReviewCount: number;
  refundedCount: number;
  refundedAmountPaise: number;
}

export interface AdminOverviewMetrics extends DashboardMetrics {
  totalCentres: number;
  activeCentres: number;
  pendingCentres: number;
  suspendedCentres: number;
}

export interface DashboardOverviewResponse {
  storageMode: 'neon_postgres' | 'test_memory';
  testMode: boolean;
  metrics: DashboardMetrics;
  centre: CscCentre;
  upiConfig: CscUpiConfig | null;
  orders: UpiOrderView[];
  transactions: UpiTransaction[];
  manualLogs: ManualVerificationLog[];
  refunds: RefundRecord[];
}

export interface AdminReviewQueueItem {
  order: UpiOrderView;
  cscCode: string;
  centreName: string;
  latestLog: ManualVerificationLog | null;
}

export interface AdminOverviewResponse {
  storageMode: 'neon_postgres' | 'test_memory';
  testMode: boolean;
  metrics: AdminOverviewMetrics;
  providers: UpiProviderStatus[];
  centres: CscCentre[];
  orders: UpiOrderView[];
  reviewQueue: AdminReviewQueueItem[];
  refunds: RefundRecord[];
  auditLogs: AuditLogRecord[];
}

export interface CreateOrderCentreInfo {
  cscCode: string;
  centreName: string;
  upiId: string;
  merchantDisplayName: string;
  bankDisplayLabel?: string;
  paymentInstructions: string;
  upiVerified: boolean;
  qrMode?: UpiQrMode;
}

export interface CreateOrderResponse {
  duplicate: boolean;
  testMode: boolean;
  statusToken?: string;
  order: UpiOrderView;
  centre: CreateOrderCentreInfo;
}

export interface OrderStatusResponse {
  fullAccess: boolean;
  testMode: boolean;
  order: {
    orderNumber: string;
    amountInr: number;
    currency: 'INR';
    status: PaymentOrderStatus;
    verificationMode: VerificationMode;
    paidAt: string | null;
    updatedAt: string;
    qrPayload?: string;
    serviceType?: string;
    serviceDescription?: string;
    customerName?: string;
    providerKey?: string;
    failureReason?: string;
    expiresAt?: string;
    createdAt?: string;
  };
  centreName?: string;
  centre?: CreateOrderCentreInfo;
  manualLogs?: ManualVerificationLog[];
}

export class UpiApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
  }
}

export async function upiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    statusToken?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.statusToken) {
    headers['X-Order-Status-Token'] = options.statusToken;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    const msg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Request failed (HTTP ${res.status})`;
    throw new UpiApiError(msg, res.status, typeof data.code === 'string' ? data.code : undefined);
  }

  return data as T;
}

export function formatInr(paise: number): string {
  const value = (paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatShortDate(iso: string | null | undefined, lang: 'en' | 'hi'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getOrderStatusClasses(status: PaymentOrderStatus): string {
  switch (status) {
    case 'PAID':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'MANUAL_REVIEW':
      return 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300';
    case 'PROCESSING':
      return 'border-cyan-500/35 bg-cyan-500/10 text-cyan-800 dark:text-cyan-300';
    case 'PENDING':
    case 'CREATED':
      return 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300';
    case 'FAILED':
      return 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300';
    case 'EXPIRED':
      return 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300';
    case 'REFUNDED':
      return 'border-violet-500/35 bg-violet-500/10 text-violet-800 dark:text-violet-300';
    default:
      return 'border-slate-400/30 bg-slate-500/10 text-slate-700 dark:text-slate-300';
  }
}

export function getCentreStatusClasses(status: CentreStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'SUSPENDED':
      return 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300';
    default:
      return 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300';
  }
}

export async function downloadAuthenticatedCsv(token: string, params?: {fromDate?: string; toDate?: string}) {
  const qs = new URLSearchParams();
  if (params?.fromDate) qs.set('fromDate', params.fromDate);
  if (params?.toDate) qs.set('toDate', params.toDate);
  const url = `/api/upi/dashboard/reports/csv${qs.toString() ? `?${qs.toString()}` : ''}`;
  const res = await fetch(url, {
    headers: {Authorization: `Bearer ${token}`},
  });
  if (!res.ok) {
    throw new Error(`Failed to export CSV (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `dropx-upi-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
