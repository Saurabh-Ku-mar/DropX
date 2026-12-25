import type {
  AdminOverviewMetrics,
  AuditLogRecord,
  AuthenticatedPrincipal,
  CentreStatus,
  CscCentreRecord,
  CscUpiConfigRecord,
  CscUserRecord,
  DashboardMetrics,
  ManualDecision,
  ManualVerificationLogRecord,
  PaymentOrderRecord,
  PaymentOrderStatus,
  PaymentProviderRecord,
  PaymentTransactionRecord,
  PaymentWebhookRecord,
  RefundMode,
  RefundRecord,
  RefundStatus,
  StorageMode,
  TransactionSource,
  UpiConfigStatus,
  UpiQrMode,
  VerificationMode,
} from './types.ts';

export interface RegisterCentreInput {
  centreName: string;
  ownerName: string;
  mobile: string;
  email: string;
  address: string;
  state: string;
  district: string;
  username: string;
  password: string;
  ipAddress: string;
}

export interface CreateOrderInput {
  cscId: string;
  idempotencyKey: string;
  printJobRef?: string | null;
  serviceType: string;
  serviceDescription: string;
  customerName: string;
  customerMobile: string;
  amountPaise: number;
  providerKey: string;
  expiresAt: string;
}

export interface OrderFilterOptions {
  status?: PaymentOrderStatus;
  search?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
}

export interface UpiRepository {
  readonly storageMode: StorageMode;

  // Admin bootstrap & auth
  hasSuperAdmin(): Promise<boolean>;
  setupInitialSuperAdmin(input: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    ipAddress: string;
  }): Promise<CscUserRecord>;

  // Multi-CSC auth & sessions
  registerCentre(input: RegisterCentreInput): Promise<{
    centre: CscCentreRecord;
    user: CscUserRecord;
    upiConfig: CscUpiConfigRecord;
  }>;
  authenticateUser(identifier: string, password: string, expectedRole: 'CSC_OPERATOR' | 'SUPER_ADMIN'): Promise<{
    user: CscUserRecord;
    centre: CscCentreRecord | null;
  } | null>;
  createSession(user: CscUserRecord, ttlHours?: number): Promise<{rawToken: string; expiresAt: string}>;
  resolveSession(rawToken: string): Promise<AuthenticatedPrincipal | null>;
  revokeSession(rawToken: string): Promise<void>;
  changePassword(userId: string, currentPassword: string, newPassword: string, ipAddress: string): Promise<void>;

  // Centre profile & public lookup
  getCentreById(cscId: string): Promise<CscCentreRecord | null>;
  getCentreByCode(cscCode: string): Promise<CscCentreRecord | null>;
  listPublicCentres(): Promise<Array<{
    id: string;
    cscCode: string;
    centreName: string;
    state: string;
    district: string;
    upiConfigured: boolean;
    merchantDisplayName: string;
  }>>;
  updateCentreProfile(
    cscId: string,
    actorUserId: string,
    patch: Partial<Pick<CscCentreRecord, 'centreName' | 'ownerName' | 'mobile' | 'address' | 'state' | 'district'>>,
    ipAddress: string
  ): Promise<CscCentreRecord>;

  // Tenant-scoped UPI configuration
  getUpiConfig(cscId: string): Promise<CscUpiConfigRecord | null>;
  upsertUpiConfig(
    cscId: string,
    actorUserId: string,
    input: {
      upiId: string;
      merchantDisplayName: string;
      bankDisplayLabel: string;
      qrMode: UpiQrMode;
      paymentInstructions: string;
      status: UpiConfigStatus;
    },
    ipAddress: string
  ): Promise<CscUpiConfigRecord>;

  // Providers
  listProviders(): Promise<PaymentProviderRecord[]>;

  // Payment orders
  findOrderByIdempotencyKey(cscId: string, idempotencyKey: string): Promise<PaymentOrderRecord | null>;
  createOrder(input: CreateOrderInput): Promise<{order: PaymentOrderRecord; rawStatusToken: string; duplicate: boolean}>;
  attachProviderOrder(orderId: string, providerOrderId: string, qrPayload: string): Promise<PaymentOrderRecord>;
  getOrderById(orderId: string): Promise<PaymentOrderRecord | null>;
  getOrderByNumber(orderNumber: string): Promise<PaymentOrderRecord | null>;
  getOrderByProviderOrderId(providerKey: string, providerOrderId: string): Promise<PaymentOrderRecord | null>;
  listOrdersForCentre(cscId: string, filters?: OrderFilterOptions): Promise<PaymentOrderRecord[]>;
  listAllOrders(filters?: OrderFilterOptions & {cscId?: string}): Promise<Array<PaymentOrderRecord & {cscCode: string; centreName: string}>>;

  // Customer UTR submission & manual verification
  submitCustomerUtr(input: {
    orderId: string;
    utrReference: string;
    notes: string;
    ipAddress: string;
  }): Promise<{order: PaymentOrderRecord; log: ManualVerificationLogRecord; duplicateUtrDetected: boolean}>;

  checkDuplicateUtr(utrReference: string, excludeOrderId?: string): Promise<boolean>;

  decideManualReview(input: {
    cscId: string;
    orderId: string;
    operatorUserId: string;
    operatorRole: 'CSC_OPERATOR' | 'SUPER_ADMIN';
    decision: Exclude<ManualDecision, 'SUBMITTED'>;
    reason: string;
    notes: string;
    utrReference?: string;
    confirmDuplicateOverride?: boolean;
    ipAddress: string;
  }): Promise<{order: PaymentOrderRecord; log: ManualVerificationLogRecord; transaction: PaymentTransactionRecord | null}>;

  listManualLogsForCentre(cscId: string, orderId?: string): Promise<ManualVerificationLogRecord[]>;
  listManualReviewQueueAdmin(): Promise<Array<{order: PaymentOrderRecord; cscCode: string; centreName: string; latestLog: ManualVerificationLogRecord | null}>>;

  // Webhook & atomic payment settlement
  processWebhookEvent(input: {
    providerKey: string;
    eventId: string;
    signatureValid: boolean;
    orderId: string | null;
    providerOrderId?: string;
    orderNumber?: string;
    providerTransactionId?: string;
    utrReference?: string;
    cscCode?: string;
    amountPaise?: number;
    currency?: string;
    status: 'PAID' | 'FAILED' | 'PROCESSING';
    verificationMode: VerificationMode;
    source: TransactionSource;
    sanitizedPayload: Record<string, unknown>;
    failureReason?: string;
    ipAddress: string;
  }): Promise<{
    webhook: PaymentWebhookRecord;
    duplicate: boolean;
    order: PaymentOrderRecord | null;
    transaction: PaymentTransactionRecord | null;
  }>;

  // Transactions
  listTransactionsForCentre(cscId: string, orderId?: string): Promise<PaymentTransactionRecord[]>;

  // Refunds
  createRefundRequest(input: {
    cscId: string;
    orderId: string;
    refundAmountPaise: number;
    reason: string;
    refundMode: RefundMode;
    requestedByUserId: string;
    actorRole: 'CSC_OPERATOR' | 'SUPER_ADMIN';
    ipAddress: string;
  }): Promise<RefundRecord>;
  updateRefundStatus(input: {
    refundId: string;
    cscId: string | null; // null only for SUPER_ADMIN
    status: Exclude<RefundStatus, 'REQUESTED'>;
    providerRefundRef?: string;
    actorUserId: string;
    actorRole: 'CSC_OPERATOR' | 'SUPER_ADMIN';
    ipAddress: string;
  }): Promise<RefundRecord>;
  listRefundsForCentre(cscId: string): Promise<RefundRecord[]>;
  listAllRefunds(): Promise<Array<RefundRecord & {orderNumber: string; cscCode: string; centreName: string}>>;

  // Metrics & Admin management
  getCentreMetrics(cscId: string): Promise<DashboardMetrics>;
  getAdminOverview(): Promise<AdminOverviewMetrics>;
  listAllCentres(): Promise<Array<CscCentreRecord & {upiId: string; upiStatus: string; orderCount: number; paidPaise: number}>>;
  updateCentreStatusAdmin(input: {
    cscId: string;
    status: CentreStatus;
    reason: string;
    adminUserId: string;
    ipAddress: string;
  }): Promise<CscCentreRecord>;

  // Audit logs
  recordAudit(entry: {
    cscId: string | null;
    actorUserId: string | null;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
    ipAddress: string;
  }): Promise<void>;
  listAuditLogs(filters?: {cscId?: string | null; limit?: number}): Promise<AuditLogRecord[]>;

  // Lifecycle
  close(): Promise<void>;
}
