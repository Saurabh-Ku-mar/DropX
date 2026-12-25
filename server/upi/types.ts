import crypto from 'node:crypto';

export type CentreStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED';
export type UserRole = 'CSC_OPERATOR' | 'SUPER_ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED';
export type UpiQrMode = 'DYNAMIC_PROVIDER' | 'STATIC_UPI';
export type UpiConfigStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED';
export type ProviderMode = 'TEST' | 'LIVE';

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

export type TransactionStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type TransactionSource = 'WEBHOOK' | 'STATUS_POLL' | 'MANUAL_REVIEW' | 'TEST_MODE';
export type WebhookProcessingStatus = 'RECEIVED' | 'PROCESSED' | 'DUPLICATE' | 'REJECTED' | 'FAILED';
export type ManualDecision = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'INFO_REQUESTED';
export type RefundMode = 'PROVIDER_API' | 'MANUAL_COUNTER';
export type RefundStatus = 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type StorageMode = 'neon_postgres' | 'test_memory';

export const ALLOWED_ORDER_TRANSITIONS: Readonly<Record<PaymentOrderStatus, readonly PaymentOrderStatus[]>> = {
  CREATED: ['PENDING', 'PROCESSING', 'FAILED', 'EXPIRED', 'MANUAL_REVIEW'],
  PENDING: ['PROCESSING', 'PAID', 'FAILED', 'EXPIRED', 'MANUAL_REVIEW'],
  PROCESSING: ['PAID', 'FAILED', 'EXPIRED', 'MANUAL_REVIEW'],
  MANUAL_REVIEW: ['PAID', 'FAILED', 'PENDING'],
  PAID: ['REFUNDED'],
  FAILED: ['PENDING', 'MANUAL_REVIEW'],
  EXPIRED: [],
  REFUNDED: [],
};

export function canTransitionOrderStatus(
  from: PaymentOrderStatus,
  to: PaymentOrderStatus
): boolean {
  if (from === to) return false;
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface CscCentreRecord {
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

export interface CscUserRecord {
  id: string;
  cscId: string | null;
  username: string;
  email: string;
  fullName: string;
  passwordSalt: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUserView {
  id: string;
  cscId: string | null;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt: string | null;
}

export interface UserSessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  cscId: string | null;
  role: UserRole;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface CscUpiConfigRecord {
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

export interface PaymentProviderRecord {
  id: string;
  providerKey: string;
  displayName: string;
  mode: ProviderMode;
  isEnabled: boolean;
  supportsDynamicQr: boolean;
  supportsRefunds: boolean;
  configReady: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentOrderRecord {
  id: string;
  cscId: string;
  orderNumber: string;
  idempotencyKey: string;
  printJobRef: string | null;
  serviceType: string;
  serviceDescription: string;
  customerName: string;
  customerMobile: string;
  amountPaise: number;
  currency: 'INR';
  status: PaymentOrderStatus;
  verificationMode: VerificationMode;
  providerKey: string;
  providerOrderId: string | null;
  qrPayload: string;
  statusTokenHash: string;
  failureReason: string;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransactionRecord {
  id: string;
  cscId: string;
  orderId: string;
  providerKey: string;
  providerTransactionId: string | null;
  utrReference: string | null;
  amountPaise: number;
  currency: 'INR';
  status: TransactionStatus;
  source: TransactionSource;
  sanitizedPayloadJson: Record<string, unknown>;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentWebhookRecord {
  id: string;
  providerKey: string;
  eventId: string;
  orderId: string | null;
  signatureValid: boolean;
  processingStatus: WebhookProcessingStatus;
  failureReason: string;
  sanitizedPayloadJson: Record<string, unknown>;
  receivedAt: string;
  processedAt: string | null;
}

export interface ManualVerificationLogRecord {
  id: string;
  cscId: string;
  orderId: string;
  submittedUtr: string;
  duplicateUtrDetected: boolean;
  decision: ManualDecision;
  operatorUserId: string | null;
  reason: string;
  notes: string;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  cscId: string;
  orderId: string;
  transactionId: string | null;
  refundAmountPaise: number;
  reason: string;
  refundMode: RefundMode;
  status: RefundStatus;
  providerRefundRef: string | null;
  requestedByUserId: string | null;
  requestedAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  cscId: string | null;
  actorUserId: string | null;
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

export interface AuthenticatedPrincipal {
  sessionId: string;
  user: PublicUserView;
  centre: CscCentreRecord | null;
}

export interface UpiRepositoryError extends Error {
  statusCode: number;
  code: string;
}

export function createUpiError(statusCode: number, code: string, message: string): UpiRepositoryError {
  const err = new Error(message) as UpiRepositoryError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

// ---- Security & Crypto Helpers ----

export function hashPassword(password: string, existingSalt?: string): {salt: string; hash: string} {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex');
  return {salt, hash};
}

export function verifyPassword(password: string, saltHex: string, expectedHashHex: string): boolean {
  try {
    const candidate = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function verifyOpaqueToken(rawToken: string, expectedHashHex: string): boolean {
  if (!rawToken || !expectedHashHex) return false;
  try {
    const candidate = crypto.createHash('sha256').update(rawToken).digest();
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateOrderNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DXU-${y}${m}${d}-${suffix}`;
}

export function generateCscCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const alpha = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `CSC-${alpha}${num}`;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'passwordsalt',
  'token',
  'authorization',
  'secret',
  'apikey',
  'api_key',
  'pin',
  'upi_pin',
  'upipin',
  'otp',
  'cvv',
  'cardnumber',
  'card_number',
  'webhooksecret',
  'signature',
  'statustoken',
]);

export function redactSensitive(input: unknown, depth = 0): Record<string, unknown> {
  if (depth > 4 || !input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = redactSensitive(v, depth + 1);
    } else if (typeof v === 'string') {
      out[k] = v.slice(0, 300);
    } else if (typeof v === 'number' || typeof v === 'boolean' || v === null) {
      out[k] = v;
    }
  }
  return out;
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildStaticUpiUri(params: {
  upiId: string;
  merchantDisplayName: string;
  amountPaise: number;
  orderNumber: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.merchantDisplayName.trim() || 'DropX CSC');
  const am = (params.amountPaise / 100).toFixed(2);
  const tr = encodeURIComponent(params.orderNumber);
  const tn = encodeURIComponent(`DropX Order ${params.orderNumber}`.slice(0, 60));
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tr=${tr}&tn=${tn}`;
}

export function toPublicUser(user: CscUserRecord): PublicUserView {
  return {
    id: user.id,
    cscId: user.cscId,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
  };
}

export function sanitizeOrderForCustomer(order: PaymentOrderRecord) {
  return {
    id: order.id,
    cscId: order.cscId,
    orderNumber: order.orderNumber,
    printJobRef: order.printJobRef,
    serviceType: order.serviceType,
    serviceDescription: order.serviceDescription,
    customerName: order.customerName,
    amountPaise: order.amountPaise,
    amountInr: Number((order.amountPaise / 100).toFixed(2)),
    currency: order.currency,
    status: order.status,
    verificationMode: order.verificationMode,
    providerKey: order.providerKey,
    qrPayload: order.qrPayload,
    failureReason: order.failureReason,
    expiresAt: order.expiresAt,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
