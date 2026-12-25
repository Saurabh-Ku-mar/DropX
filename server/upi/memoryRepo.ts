import crypto from 'node:crypto';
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
  TransactionSource,
  UpiConfigStatus,
  UpiQrMode,
  UserSessionRecord,
  VerificationMode,
} from './types.ts';
import {
  canTransitionOrderStatus,
  createUpiError,
  generateCscCode,
  generateOpaqueToken,
  generateOrderNumber,
  hashOpaqueToken,
  hashPassword,
  redactSensitive,
  toPublicUser,
  verifyPassword,
} from './types.ts';
import type {
  CreateOrderInput,
  OrderFilterOptions,
  RegisterCentreInput,
  UpiRepository,
} from './repository.ts';

function nowIso(): string {
  return new Date().toISOString();
}

function isSameUtcDay(iso: string, refDate = new Date()): boolean {
  return iso.slice(0, 10) === refDate.toISOString().slice(0, 10);
}

/**
 * InMemoryUpiRepository — strictly for TEST MODE / preview when NEON_DATABASE_URL is not configured,
 * and for fast deterministic automated tests.
 * Never used as a silent fallback when a real PostgreSQL URL fails.
 */
export class InMemoryUpiRepository implements UpiRepository {
  public readonly storageMode = 'test_memory' as const;

  private centres = new Map<string, CscCentreRecord>();
  private users = new Map<string, CscUserRecord>();
  private sessions = new Map<string, UserSessionRecord>();
  private upiConfigs = new Map<string, CscUpiConfigRecord>();
  private providers = new Map<string, PaymentProviderRecord>();
  private orders = new Map<string, PaymentOrderRecord>();
  private transactions = new Map<string, PaymentTransactionRecord>();
  private webhooks = new Map<string, PaymentWebhookRecord>();
  private manualLogs = new Map<string, ManualVerificationLogRecord>();
  private refunds = new Map<string, RefundRecord>();
  private auditLogs: AuditLogRecord[] = [];

  constructor() {
    const ts = nowIso();
    const defaults: PaymentProviderRecord[] = [
      {
        id: crypto.randomUUID(),
        providerKey: 'test_mode',
        displayName: 'TEST MODE (Simulation Only)',
        mode: 'TEST',
        isEnabled: true,
        supportsDynamicQr: true,
        supportsRefunds: true,
        configReady: true,
        notes: 'In-memory TEST MODE storage active because NEON_DATABASE_URL is not set.',
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: crypto.randomUUID(),
        providerKey: 'razorpay',
        displayName: 'Razorpay UPI / Dynamic QR',
        mode: 'LIVE',
        isEnabled: false,
        supportsDynamicQr: true,
        supportsRefunds: true,
        configReady: false,
        notes: 'Requires merchant KYC onboarding and RAZORPAY_* server environment variables.',
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: crypto.randomUUID(),
        providerKey: 'cashfree',
        displayName: 'Cashfree Payments UPI',
        mode: 'LIVE',
        isEnabled: false,
        supportsDynamicQr: true,
        supportsRefunds: true,
        configReady: false,
        notes: 'Requires merchant KYC onboarding and CASHFREE_* server environment variables.',
        createdAt: ts,
        updatedAt: ts,
      },
    ];
    for (const p of defaults) this.providers.set(p.providerKey, p);
  }

  public async hasSuperAdmin(): Promise<boolean> {
    for (const u of this.users.values()) {
      if (u.role === 'SUPER_ADMIN') return true;
    }
    return false;
  }

  public async setupInitialSuperAdmin(input: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    ipAddress: string;
  }): Promise<CscUserRecord> {
    if (await this.hasSuperAdmin()) {
      throw createUpiError(409, 'ADMIN_EXISTS', 'Super-admin account has already been initialized.');
    }
    const ts = nowIso();
    const {salt, hash} = hashPassword(input.password);
    const admin: CscUserRecord = {
      id: crypto.randomUUID(),
      cscId: null,
      username: input.username.toLowerCase(),
      email: input.email.toLowerCase(),
      fullName: input.fullName,
      passwordSalt: salt,
      passwordHash: hash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      lastLoginAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    this.users.set(admin.id, admin);
    await this.recordAudit({
      cscId: null,
      actorUserId: admin.id,
      actorRole: 'SUPER_ADMIN',
      action: 'SUPER_ADMIN_INITIALIZED',
      entityType: 'csc_users',
      entityId: admin.id,
      metadata: {username: admin.username},
      ipAddress: input.ipAddress,
    });
    return {...admin};
  }

  public async registerCentre(input: RegisterCentreInput) {
    const lowerUser = input.username.toLowerCase();
    const lowerEmail = input.email.toLowerCase();
    for (const u of this.users.values()) {
      if (u.username === lowerUser) {
        throw createUpiError(409, 'USERNAME_TAKEN', 'This username is already registered.');
      }
      if (u.email === lowerEmail) {
        throw createUpiError(409, 'EMAIL_TAKEN', 'This email address is already registered.');
      }
    }

    const ts = nowIso();
    let cscCode = generateCscCode();
    while (Array.from(this.centres.values()).some((c) => c.cscCode === cscCode)) {
      cscCode = generateCscCode();
    }

    const centre: CscCentreRecord = {
      id: crypto.randomUUID(),
      cscCode,
      centreName: input.centreName,
      ownerName: input.ownerName,
      mobile: input.mobile,
      email: lowerEmail,
      address: input.address,
      state: input.state,
      district: input.district,
      status: 'ACTIVE',
      createdAt: ts,
      updatedAt: ts,
    };

    const {salt, hash} = hashPassword(input.password);
    const user: CscUserRecord = {
      id: crypto.randomUUID(),
      cscId: centre.id,
      username: lowerUser,
      email: lowerEmail,
      fullName: input.ownerName,
      passwordSalt: salt,
      passwordHash: hash,
      role: 'CSC_OPERATOR',
      status: 'ACTIVE',
      lastLoginAt: null,
      createdAt: ts,
      updatedAt: ts,
    };

    const upiConfig: CscUpiConfigRecord = {
      id: crypto.randomUUID(),
      cscId: centre.id,
      upiId: '',
      merchantDisplayName: input.centreName,
      bankDisplayLabel: '',
      qrMode: 'STATIC_UPI',
      paymentInstructions: '',
      isVerified: false,
      status: 'DRAFT',
      createdAt: ts,
      updatedAt: ts,
    };

    this.centres.set(centre.id, centre);
    this.users.set(user.id, user);
    this.upiConfigs.set(centre.id, upiConfig);

    await this.recordAudit({
      cscId: centre.id,
      actorUserId: user.id,
      actorRole: 'CSC_OPERATOR',
      action: 'CSC_REGISTERED',
      entityType: 'csc_centres',
      entityId: centre.id,
      metadata: {cscCode: centre.cscCode, state: centre.state, district: centre.district},
      ipAddress: input.ipAddress,
    });

    return {centre: {...centre}, user: {...user}, upiConfig: {...upiConfig}};
  }

  public async authenticateUser(
    identifier: string,
    password: string,
    expectedRole: 'CSC_OPERATOR' | 'SUPER_ADMIN'
  ) {
    const key = identifier.trim().toLowerCase();
    let found: CscUserRecord | undefined;
    for (const u of this.users.values()) {
      if (u.role !== expectedRole) continue;
      if (u.username === key || u.email === key) {
        found = u;
        break;
      }
    }
    if (!found) return null;
    if (!verifyPassword(password, found.passwordSalt, found.passwordHash)) return null;
    if (found.status === 'SUSPENDED') {
      throw createUpiError(403, 'USER_SUSPENDED', 'Your account has been suspended by the platform admin.');
    }
    const centre = found.cscId ? this.centres.get(found.cscId) || null : null;
    if (centre && centre.status === 'SUSPENDED') {
      throw createUpiError(403, 'CENTRE_SUSPENDED', 'This CSC centre is currently suspended.');
    }
    found.lastLoginAt = nowIso();
    found.updatedAt = found.lastLoginAt;
    return {user: {...found}, centre: centre ? {...centre} : null};
  }

  public async createSession(user: CscUserRecord, ttlHours = 12) {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(rawToken);
    const ts = nowIso();
    const expiresAt = new Date(Date.now() + ttlHours * 3600_000).toISOString();
    const session: UserSessionRecord = {
      id: crypto.randomUUID(),
      tokenHash,
      userId: user.id,
      cscId: user.cscId,
      role: user.role,
      expiresAt,
      revokedAt: null,
      createdAt: ts,
    };
    this.sessions.set(tokenHash, session);
    return {rawToken, expiresAt};
  }

  public async resolveSession(rawToken: string): Promise<AuthenticatedPrincipal | null> {
    if (!rawToken) return null;
    const tokenHash = hashOpaqueToken(rawToken);
    const session = this.sessions.get(tokenHash);
    if (!session || session.revokedAt) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      this.sessions.delete(tokenHash);
      return null;
    }
    const user = this.users.get(session.userId);
    if (!user || user.status !== 'ACTIVE') return null;
    const centre = user.cscId ? this.centres.get(user.cscId) || null : null;
    if (centre && centre.status === 'SUSPENDED') return null;
    return {sessionId: session.id, user: toPublicUser(user), centre: centre ? {...centre} : null};
  }

  public async revokeSession(rawToken: string): Promise<void> {
    if (!rawToken) return;
    const tokenHash = hashOpaqueToken(rawToken);
    const session = this.sessions.get(tokenHash);
    if (session) session.revokedAt = nowIso();
  }

  public async changePassword(userId: string, currentPassword: string, newPassword: string, ipAddress: string) {
    const user = this.users.get(userId);
    if (!user) throw createUpiError(404, 'USER_NOT_FOUND', 'User not found.');
    if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
      throw createUpiError(401, 'INVALID_PASSWORD', 'Current password is incorrect.');
    }
    const {salt, hash} = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    user.updatedAt = nowIso();
    // Revoke existing sessions
    for (const s of this.sessions.values()) {
      if (s.userId === userId) s.revokedAt = nowIso();
    }
    await this.recordAudit({
      cscId: user.cscId,
      actorUserId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'csc_users',
      entityId: user.id,
      ipAddress,
    });
  }

  public async getCentreById(cscId: string): Promise<CscCentreRecord | null> {
    const c = this.centres.get(cscId);
    return c ? {...c} : null;
  }

  public async getCentreByCode(cscCode: string): Promise<CscCentreRecord | null> {
    const norm = cscCode.trim().toUpperCase();
    for (const c of this.centres.values()) {
      if (c.cscCode.toUpperCase() === norm) return {...c};
    }
    return null;
  }

  public async listPublicCentres() {
    return Array.from(this.centres.values())
      .filter((c) => c.status === 'ACTIVE')
      .map((c) => {
        const upi = this.upiConfigs.get(c.id);
        return {
          id: c.id,
          cscCode: c.cscCode,
          centreName: c.centreName,
          state: c.state,
          district: c.district,
          upiConfigured: Boolean(upi && upi.upiId && upi.status === 'ACTIVE'),
          merchantDisplayName: upi?.merchantDisplayName || c.centreName,
        };
      });
  }

  public async updateCentreProfile(
    cscId: string,
    actorUserId: string,
    patch: Partial<Pick<CscCentreRecord, 'centreName' | 'ownerName' | 'mobile' | 'address' | 'state' | 'district'>>,
    ipAddress: string
  ): Promise<CscCentreRecord> {
    const c = this.centres.get(cscId);
    if (!c) throw createUpiError(404, 'CENTRE_NOT_FOUND', 'CSC centre not found.');
    if (patch.centreName !== undefined) c.centreName = patch.centreName;
    if (patch.ownerName !== undefined) c.ownerName = patch.ownerName;
    if (patch.mobile !== undefined) c.mobile = patch.mobile;
    if (patch.address !== undefined) c.address = patch.address;
    if (patch.state !== undefined) c.state = patch.state;
    if (patch.district !== undefined) c.district = patch.district;
    c.updatedAt = nowIso();
    await this.recordAudit({
      cscId,
      actorUserId,
      actorRole: 'CSC_OPERATOR',
      action: 'CENTRE_PROFILE_UPDATED',
      entityType: 'csc_centres',
      entityId: cscId,
      metadata: {fields: Object.keys(patch)},
      ipAddress,
    });
    return {...c};
  }

  public async getUpiConfig(cscId: string): Promise<CscUpiConfigRecord | null> {
    const cfg = this.upiConfigs.get(cscId);
    return cfg ? {...cfg} : null;
  }

  public async upsertUpiConfig(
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
  ): Promise<CscUpiConfigRecord> {
    const ts = nowIso();
    const existing = this.upiConfigs.get(cscId);
    const upiChanged = existing && existing.upiId !== input.upiId;
    const next: CscUpiConfigRecord = {
      id: existing?.id || crypto.randomUUID(),
      cscId,
      upiId: input.upiId,
      merchantDisplayName: input.merchantDisplayName,
      bankDisplayLabel: input.bankDisplayLabel,
      qrMode: input.qrMode,
      paymentInstructions: input.paymentInstructions,
      // Changing UPI ID resets verification until re-verified
      isVerified: upiChanged ? false : existing?.isVerified || false,
      status: input.status,
      createdAt: existing?.createdAt || ts,
      updatedAt: ts,
    };
    this.upiConfigs.set(cscId, next);
    await this.recordAudit({
      cscId,
      actorUserId,
      actorRole: 'CSC_OPERATOR',
      action: 'UPI_CONFIG_UPDATED',
      entityType: 'csc_upi_configurations',
      entityId: next.id,
      metadata: {upiId: next.upiId, qrMode: next.qrMode, status: next.status},
      ipAddress,
    });
    return {...next};
  }

  public async listProviders(): Promise<PaymentProviderRecord[]> {
    return Array.from(this.providers.values()).map((p) => ({...p}));
  }

  public async findOrderByIdempotencyKey(cscId: string, idempotencyKey: string): Promise<PaymentOrderRecord | null> {
    for (const o of this.orders.values()) {
      if (o.cscId === cscId && o.idempotencyKey === idempotencyKey) return {...o};
    }
    return null;
  }

  public async createOrder(input: CreateOrderInput) {
    const existing = await this.findOrderByIdempotencyKey(input.cscId, input.idempotencyKey);
    if (existing) {
      return {order: existing, rawStatusToken: '', duplicate: true};
    }

    const ts = nowIso();
    let orderNumber = generateOrderNumber();
    while (Array.from(this.orders.values()).some((o) => o.orderNumber === orderNumber)) {
      orderNumber = generateOrderNumber();
    }
    const rawStatusToken = generateOpaqueToken(20);
    const order: PaymentOrderRecord = {
      id: crypto.randomUUID(),
      cscId: input.cscId,
      orderNumber,
      idempotencyKey: input.idempotencyKey,
      printJobRef: input.printJobRef || null,
      serviceType: input.serviceType,
      serviceDescription: input.serviceDescription,
      customerName: input.customerName,
      customerMobile: input.customerMobile,
      amountPaise: input.amountPaise,
      currency: 'INR',
      status: 'CREATED',
      verificationMode: 'NONE',
      providerKey: input.providerKey,
      providerOrderId: null,
      qrPayload: '',
      statusTokenHash: hashOpaqueToken(rawStatusToken),
      failureReason: '',
      expiresAt: input.expiresAt,
      paidAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    this.orders.set(order.id, order);
    return {order: {...order}, rawStatusToken, duplicate: false};
  }

  public async attachProviderOrder(orderId: string, providerOrderId: string, qrPayload: string): Promise<PaymentOrderRecord> {
    const order = this.orders.get(orderId);
    if (!order) throw createUpiError(404, 'ORDER_NOT_FOUND', 'Payment order not found.');
    order.providerOrderId = providerOrderId;
    order.qrPayload = qrPayload;
    if (canTransitionOrderStatus(order.status, 'PENDING')) {
      order.status = 'PENDING';
    }
    order.updatedAt = nowIso();
    return {...order};
  }

  public async getOrderById(orderId: string): Promise<PaymentOrderRecord | null> {
    const o = this.orders.get(orderId);
    return o ? {...o} : null;
  }

  public async getOrderByNumber(orderNumber: string): Promise<PaymentOrderRecord | null> {
    const norm = orderNumber.trim().toUpperCase();
    for (const o of this.orders.values()) {
      if (o.orderNumber.toUpperCase() === norm) return {...o};
    }
    return null;
  }

  public async getOrderByProviderOrderId(providerKey: string, providerOrderId: string): Promise<PaymentOrderRecord | null> {
    for (const o of this.orders.values()) {
      if (o.providerKey === providerKey && o.providerOrderId === providerOrderId) return {...o};
    }
    return null;
  }

  private matchesFilter(o: PaymentOrderRecord, filters?: OrderFilterOptions): boolean {
    if (!filters) return true;
    if (filters.status && o.status !== filters.status) return false;
    if (filters.fromDate && o.createdAt.slice(0, 10) < filters.fromDate) return false;
    if (filters.toDate && o.createdAt.slice(0, 10) > filters.toDate) return false;
    if (filters.search) {
      const q = filters.search.trim().toLowerCase();
      if (q) {
        const hit =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerMobile.toLowerCase().includes(q) ||
          o.serviceType.toLowerCase().includes(q);
        if (!hit) return false;
      }
    }
    return true;
  }

  public async listOrdersForCentre(cscId: string, filters?: OrderFilterOptions): Promise<PaymentOrderRecord[]> {
    const limit = Math.min(500, Math.max(1, filters?.limit || 200));
    return Array.from(this.orders.values())
      .filter((o) => o.cscId === cscId && this.matchesFilter(o, filters))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((o) => ({...o}));
  }

  public async listAllOrders(filters?: OrderFilterOptions & {cscId?: string}) {
    const limit = Math.min(500, Math.max(1, filters?.limit || 200));
    return Array.from(this.orders.values())
      .filter((o) => (!filters?.cscId || o.cscId === filters.cscId) && this.matchesFilter(o, filters))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((o) => {
        const c = this.centres.get(o.cscId);
        return {...o, cscCode: c?.cscCode || '', centreName: c?.centreName || ''};
      });
  }

  public async checkDuplicateUtr(utrReference: string, excludeOrderId?: string): Promise<boolean> {
    const norm = utrReference.trim().toUpperCase();
    if (!norm) return false;
    for (const tx of this.transactions.values()) {
      if (tx.utrReference?.toUpperCase() === norm && tx.orderId !== excludeOrderId) return true;
    }
    for (const log of this.manualLogs.values()) {
      if (log.submittedUtr.toUpperCase() === norm && log.orderId !== excludeOrderId) return true;
    }
    return false;
  }

  public async submitCustomerUtr(input: {
    orderId: string;
    utrReference: string;
    notes: string;
    ipAddress: string;
  }) {
    const order = this.orders.get(input.orderId);
    if (!order) throw createUpiError(404, 'ORDER_NOT_FOUND', 'Payment order not found.');
    if (order.status === 'PAID' || order.status === 'REFUNDED' || order.status === 'EXPIRED') {
      throw createUpiError(409, 'ORDER_CLOSED', `Cannot submit reference for order in ${order.status} state.`);
    }
    const normUtr = input.utrReference.trim().toUpperCase();
    const dup = await this.checkDuplicateUtr(normUtr, order.id);

    if (canTransitionOrderStatus(order.status, 'MANUAL_REVIEW')) {
      order.status = 'MANUAL_REVIEW';
      order.updatedAt = nowIso();
    }

    const ts = nowIso();
    const log: ManualVerificationLogRecord = {
      id: crypto.randomUUID(),
      cscId: order.cscId,
      orderId: order.id,
      submittedUtr: normUtr,
      duplicateUtrDetected: dup,
      decision: 'SUBMITTED',
      operatorUserId: null,
      reason: 'Customer submitted UTR/reference — awaiting operator bank statement check.',
      notes: input.notes,
      decidedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    this.manualLogs.set(log.id, log);

    await this.recordAudit({
      cscId: order.cscId,
      actorUserId: null,
      actorRole: 'CUSTOMER',
      action: 'UTR_SUBMITTED',
      entityType: 'payment_orders',
      entityId: order.id,
      metadata: {orderNumber: order.orderNumber, duplicateUtrDetected: dup},
      ipAddress: input.ipAddress,
    });

    return {order: {...order}, log: {...log}, duplicateUtrDetected: dup};
  }

  public async decideManualReview(input: {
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
  }) {
    const order = this.orders.get(input.orderId);
    if (!order || order.cscId !== input.cscId) {
      throw createUpiError(404, 'ORDER_NOT_FOUND', 'Payment order not found for this CSC centre.');
    }
    if (order.status === 'PAID' || order.status === 'REFUNDED' || order.status === 'EXPIRED') {
      throw createUpiError(409, 'INVALID_TRANSITION', `Order is already ${order.status}.`);
    }

    const latestSubmitted = Array.from(this.manualLogs.values())
      .filter((l) => l.orderId === order.id && l.submittedUtr)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    const effectiveUtr = (input.utrReference || latestSubmitted?.submittedUtr || '').trim().toUpperCase();
    const dup = effectiveUtr ? await this.checkDuplicateUtr(effectiveUtr, order.id) : false;

    if (input.decision === 'APPROVED' && dup && !input.confirmDuplicateOverride) {
      throw createUpiError(
        409,
        'DUPLICATE_UTR_WARNING',
        'This UTR reference already appears on another order. Confirm duplicate override only after verifying your bank statement.'
      );
    }

    const nextStatus: PaymentOrderStatus =
      input.decision === 'APPROVED' ? 'PAID' : input.decision === 'REJECTED' ? 'FAILED' : 'PENDING';

    if (!canTransitionOrderStatus(order.status, nextStatus)) {
      throw createUpiError(409, 'INVALID_TRANSITION', `Cannot transition order from ${order.status} to ${nextStatus}.`);
    }

    const ts = nowIso();
    order.status = nextStatus;
    order.updatedAt = ts;
    let tx: PaymentTransactionRecord | null = null;

    if (input.decision === 'APPROVED') {
      order.verificationMode = 'MANUAL_OPERATOR';
      order.paidAt = ts;
      order.failureReason = '';
      tx = {
        id: crypto.randomUUID(),
        cscId: order.cscId,
        orderId: order.id,
        providerKey: order.providerKey,
        providerTransactionId: null,
        utrReference: effectiveUtr || null,
        amountPaise: order.amountPaise,
        currency: 'INR',
        status: 'PAID',
        source: 'MANUAL_REVIEW',
        sanitizedPayloadJson: {
          note: 'Manually verified against merchant bank/UPI statement by operator.',
          operatorUserId: input.operatorUserId,
        },
        verifiedAt: ts,
        createdAt: ts,
        updatedAt: ts,
      };
      this.transactions.set(tx.id, tx);
    } else if (input.decision === 'REJECTED') {
      order.failureReason = input.reason;
    }

    const log: ManualVerificationLogRecord = {
      id: crypto.randomUUID(),
      cscId: order.cscId,
      orderId: order.id,
      submittedUtr: effectiveUtr,
      duplicateUtrDetected: dup,
      decision: input.decision,
      operatorUserId: input.operatorUserId,
      reason: input.reason,
      notes: input.notes,
      decidedAt: ts,
      createdAt: ts,
      updatedAt: ts,
    };
    this.manualLogs.set(log.id, log);

    await this.recordAudit({
      cscId: order.cscId,
      actorUserId: input.operatorUserId,
      actorRole: input.operatorRole,
      action: `MANUAL_REVIEW_${input.decision}`,
      entityType: 'payment_orders',
      entityId: order.id,
      metadata: {
        orderNumber: order.orderNumber,
        reason: input.reason,
        duplicateUtrDetected: dup,
        verificationMode: order.verificationMode,
      },
      ipAddress: input.ipAddress,
    });

    return {order: {...order}, log: {...log}, transaction: tx ? {...tx} : null};
  }

  public async listManualLogsForCentre(cscId: string, orderId?: string) {
    return Array.from(this.manualLogs.values())
      .filter((l) => l.cscId === cscId && (!orderId || l.orderId === orderId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((l) => ({...l}));
  }

  public async listManualReviewQueueAdmin() {
    return Array.from(this.orders.values())
      .filter((o) => o.status === 'MANUAL_REVIEW')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((o) => {
        const c = this.centres.get(o.cscId);
        const latestLog =
          Array.from(this.manualLogs.values())
            .filter((l) => l.orderId === o.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
        return {
          order: {...o},
          cscCode: c?.cscCode || '',
          centreName: c?.centreName || '',
          latestLog: latestLog ? {...latestLog} : null,
        };
      });
  }

  public async processWebhookEvent(input: {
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
  }) {
    const ts = nowIso();
    // Duplicate webhook event protection
    for (const existing of this.webhooks.values()) {
      if (existing.providerKey === input.providerKey && existing.eventId === input.eventId) {
        return {
          webhook: {...existing, processingStatus: 'DUPLICATE' as const},
          duplicate: true,
          order: input.orderId ? await this.getOrderById(input.orderId) : null,
          transaction: null,
        };
      }
    }

    const webhook: PaymentWebhookRecord = {
      id: crypto.randomUUID(),
      providerKey: input.providerKey,
      eventId: input.eventId,
      orderId: input.orderId,
      signatureValid: input.signatureValid,
      processingStatus: 'RECEIVED',
      failureReason: input.failureReason || '',
      sanitizedPayloadJson: redactSensitive(input.sanitizedPayload),
      receivedAt: ts,
      processedAt: null,
    };

    if (!input.signatureValid) {
      webhook.processingStatus = 'REJECTED';
      webhook.failureReason = input.failureReason || 'Invalid webhook signature.';
      webhook.processedAt = ts;
      this.webhooks.set(webhook.id, webhook);
      await this.recordAudit({
        cscId: null,
        actorUserId: null,
        actorRole: 'WEBHOOK',
        action: 'WEBHOOK_REJECTED_SIGNATURE',
        entityType: 'payment_webhooks',
        entityId: webhook.id,
        metadata: {providerKey: input.providerKey, eventId: input.eventId},
        ipAddress: input.ipAddress,
      });
      return {webhook: {...webhook}, duplicate: false, order: null, transaction: null};
    }

    let order = input.orderId ? this.orders.get(input.orderId) || null : null;
    if (!order && input.providerOrderId) {
      for (const o of this.orders.values()) {
        if (o.providerKey === input.providerKey && o.providerOrderId === input.providerOrderId) {
          order = o;
          break;
        }
      }
    }
    if (!order && input.orderNumber) {
      for (const o of this.orders.values()) {
        if (o.orderNumber === input.orderNumber) {
          order = o;
          break;
        }
      }
    }

    if (!order) {
      webhook.processingStatus = 'REJECTED';
      webhook.failureReason = 'Matching payment order not found.';
      webhook.processedAt = ts;
      this.webhooks.set(webhook.id, webhook);
      return {webhook: {...webhook}, duplicate: false, order: null, transaction: null};
    }

    webhook.orderId = order.id;

    // Merchant / CSC matching guard
    if (input.cscCode) {
      const centre = this.centres.get(order.cscId);
      if (!centre || centre.cscCode.toUpperCase() !== input.cscCode.toUpperCase()) {
        webhook.processingStatus = 'REJECTED';
        webhook.failureReason = 'CSC merchant mismatch.';
        webhook.processedAt = ts;
        this.webhooks.set(webhook.id, webhook);
        return {webhook: {...webhook}, duplicate: false, order: {...order}, transaction: null};
      }
    }

    // Strict currency & exact amount matching
    if (input.currency && input.currency.toUpperCase() !== order.currency) {
      webhook.processingStatus = 'REJECTED';
      webhook.failureReason = `Currency mismatch (${input.currency} vs ${order.currency}).`;
      webhook.processedAt = ts;
      this.webhooks.set(webhook.id, webhook);
      return {webhook: {...webhook}, duplicate: false, order: {...order}, transaction: null};
    }

    if (typeof input.amountPaise === 'number' && input.amountPaise !== order.amountPaise) {
      webhook.processingStatus = 'REJECTED';
      webhook.failureReason = `Amount mismatch (${input.amountPaise} vs ${order.amountPaise} paise).`;
      webhook.processedAt = ts;
      this.webhooks.set(webhook.id, webhook);
      await this.recordAudit({
        cscId: order.cscId,
        actorUserId: null,
        actorRole: 'WEBHOOK',
        action: 'WEBHOOK_REJECTED_AMOUNT_MISMATCH',
        entityType: 'payment_orders',
        entityId: order.id,
        metadata: {expectedPaise: order.amountPaise, receivedPaise: input.amountPaise},
        ipAddress: input.ipAddress,
      });
      return {webhook: {...webhook}, duplicate: false, order: {...order}, transaction: null};
    }

    // Duplicate provider transaction protection
    if (input.providerTransactionId) {
      for (const tx of this.transactions.values()) {
        if (
          tx.providerKey === input.providerKey &&
          tx.providerTransactionId === input.providerTransactionId
        ) {
          webhook.processingStatus = 'DUPLICATE';
          webhook.processedAt = ts;
          this.webhooks.set(webhook.id, webhook);
          return {webhook: {...webhook}, duplicate: true, order: {...order}, transaction: null};
        }
      }
    }

    // Prevent double confirmation
    if (order.status === 'PAID' && input.status === 'PAID') {
      webhook.processingStatus = 'DUPLICATE';
      webhook.processedAt = ts;
      this.webhooks.set(webhook.id, webhook);
      return {webhook: {...webhook}, duplicate: true, order: {...order}, transaction: null};
    }

    if (!canTransitionOrderStatus(order.status, input.status)) {
      webhook.processingStatus = 'REJECTED';
      webhook.failureReason = `Illegal transition ${order.status} -> ${input.status}.`;
      webhook.processedAt = ts;
      this.webhooks.set(webhook.id, webhook);
      return {webhook: {...webhook}, duplicate: false, order: {...order}, transaction: null};
    }

    order.status = input.status;
    order.updatedAt = ts;
    if (input.status === 'PAID') {
      order.verificationMode = input.verificationMode;
      order.paidAt = ts;
      order.failureReason = '';
    } else if (input.status === 'FAILED') {
      order.failureReason = input.failureReason || 'Payment failed at provider.';
    }

    const tx: PaymentTransactionRecord = {
      id: crypto.randomUUID(),
      cscId: order.cscId,
      orderId: order.id,
      providerKey: input.providerKey,
      providerTransactionId: input.providerTransactionId || null,
      utrReference: input.utrReference || null,
      amountPaise: order.amountPaise,
      currency: 'INR',
      status: input.status,
      source: input.source,
      sanitizedPayloadJson: redactSensitive(input.sanitizedPayload),
      verifiedAt: input.status === 'PAID' ? ts : null,
      createdAt: ts,
      updatedAt: ts,
    };
    this.transactions.set(tx.id, tx);

    webhook.processingStatus = 'PROCESSED';
    webhook.processedAt = ts;
    this.webhooks.set(webhook.id, webhook);

    await this.recordAudit({
      cscId: order.cscId,
      actorUserId: null,
      actorRole: input.source,
      action: `PAYMENT_${input.status}`,
      entityType: 'payment_orders',
      entityId: order.id,
      metadata: {
        orderNumber: order.orderNumber,
        providerKey: input.providerKey,
        verificationMode: order.verificationMode,
        amountPaise: order.amountPaise,
      },
      ipAddress: input.ipAddress,
    });

    return {webhook: {...webhook}, duplicate: false, order: {...order}, transaction: {...tx}};
  }

  public async listTransactionsForCentre(cscId: string, orderId?: string) {
    return Array.from(this.transactions.values())
      .filter((tx) => tx.cscId === cscId && (!orderId || tx.orderId === orderId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((tx) => ({...tx}));
  }

  public async createRefundRequest(input: {
    cscId: string;
    orderId: string;
    refundAmountPaise: number;
    reason: string;
    refundMode: RefundMode;
    requestedByUserId: string;
    actorRole: 'CSC_OPERATOR' | 'SUPER_ADMIN';
    ipAddress: string;
  }) {
    const order = this.orders.get(input.orderId);
    if (!order || order.cscId !== input.cscId) {
      throw createUpiError(404, 'ORDER_NOT_FOUND', 'Order not found for this CSC centre.');
    }
    if (order.status !== 'PAID') {
      throw createUpiError(409, 'ORDER_NOT_PAID', 'Refunds can only be requested for PAID orders.');
    }
    const existingRefunded = Array.from(this.refunds.values())
      .filter((r) => r.orderId === order.id && r.status !== 'FAILED' && r.status !== 'CANCELLED')
      .reduce((sum, r) => sum + r.refundAmountPaise, 0);

    if (existingRefunded + input.refundAmountPaise > order.amountPaise) {
      throw createUpiError(
        409,
        'REFUND_EXCEEDS_AMOUNT',
        'Total refund amount exceeds the original paid order amount.'
      );
    }

    const tx = Array.from(this.transactions.values()).find(
      (t) => t.orderId === order.id && t.status === 'PAID'
    );
    const ts = nowIso();
    const refund: RefundRecord = {
      id: crypto.randomUUID(),
      cscId: order.cscId,
      orderId: order.id,
      transactionId: tx?.id || null,
      refundAmountPaise: input.refundAmountPaise,
      reason: input.reason,
      refundMode: input.refundMode,
      status: 'REQUESTED',
      providerRefundRef: null,
      requestedByUserId: input.requestedByUserId,
      requestedAt: ts,
      completedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    this.refunds.set(refund.id, refund);
    await this.recordAudit({
      cscId: order.cscId,
      actorUserId: input.requestedByUserId,
      actorRole: input.actorRole,
      action: 'REFUND_REQUESTED',
      entityType: 'refunds',
      entityId: refund.id,
      metadata: {orderNumber: order.orderNumber, amountPaise: input.refundAmountPaise, mode: input.refundMode},
      ipAddress: input.ipAddress,
    });
    return {...refund};
  }

  public async updateRefundStatus(input: {
    refundId: string;
    cscId: string | null;
    status: Exclude<RefundStatus, 'REQUESTED'>;
    providerRefundRef?: string;
    actorUserId: string;
    actorRole: 'CSC_OPERATOR' | 'SUPER_ADMIN';
    ipAddress: string;
  }) {
    const refund = this.refunds.get(input.refundId);
    if (!refund || (input.cscId !== null && refund.cscId !== input.cscId)) {
      throw createUpiError(404, 'REFUND_NOT_FOUND', 'Refund record not found.');
    }
    const ts = nowIso();
    refund.status = input.status;
    if (input.providerRefundRef) refund.providerRefundRef = input.providerRefundRef;
    refund.updatedAt = ts;
    if (input.status === 'COMPLETED') {
      refund.completedAt = ts;
      const order = this.orders.get(refund.orderId);
      if (order) {
        const totalCompleted = Array.from(this.refunds.values())
          .filter((r) => r.orderId === order.id && r.status === 'COMPLETED')
          .reduce((s, r) => s + r.refundAmountPaise, 0);
        if (totalCompleted >= order.amountPaise && canTransitionOrderStatus(order.status, 'REFUNDED')) {
          order.status = 'REFUNDED';
          order.updatedAt = ts;
        }
      }
    }
    await this.recordAudit({
      cscId: refund.cscId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: `REFUND_${input.status}`,
      entityType: 'refunds',
      entityId: refund.id,
      metadata: {providerRefundRef: refund.providerRefundRef},
      ipAddress: input.ipAddress,
    });
    return {...refund};
  }

  public async listRefundsForCentre(cscId: string) {
    return Array.from(this.refunds.values())
      .filter((r) => r.cscId === cscId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => ({...r}));
  }

  public async listAllRefunds() {
    return Array.from(this.refunds.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const o = this.orders.get(r.orderId);
        const c = this.centres.get(r.cscId);
        return {
          ...r,
          orderNumber: o?.orderNumber || '',
          cscCode: c?.cscCode || '',
          centreName: c?.centreName || '',
        };
      });
  }

  private computeMetricsFromOrders(orders: PaymentOrderRecord[], refunds: RefundRecord[]): DashboardMetrics {
    const today = new Date();
    let totalCollectionsPaise = 0;
    let todayCollectionsPaise = 0;
    let todayTransactions = 0;
    let pendingCount = 0;
    let processingCount = 0;
    let paidCount = 0;
    let failedCount = 0;
    let expiredCount = 0;
    let manualReviewCount = 0;
    let refundedCount = 0;

    for (const o of orders) {
      if (isSameUtcDay(o.createdAt, today)) todayTransactions += 1;
      if (o.status === 'PENDING' || o.status === 'CREATED') pendingCount += 1;
      else if (o.status === 'PROCESSING') processingCount += 1;
      else if (o.status === 'PAID') {
        paidCount += 1;
        totalCollectionsPaise += o.amountPaise;
        if (o.paidAt && isSameUtcDay(o.paidAt, today)) todayCollectionsPaise += o.amountPaise;
      } else if (o.status === 'FAILED') failedCount += 1;
      else if (o.status === 'EXPIRED') expiredCount += 1;
      else if (o.status === 'MANUAL_REVIEW') manualReviewCount += 1;
      else if (o.status === 'REFUNDED') refundedCount += 1;
    }

    const refundedAmountPaise = refunds
      .filter((r) => r.status === 'COMPLETED')
      .reduce((s, r) => s + r.refundAmountPaise, 0);

    return {
      totalOrders: orders.length,
      todayTransactions,
      totalCollectionsPaise,
      todayCollectionsPaise,
      pendingCount,
      processingCount,
      paidCount,
      failedCount,
      expiredCount,
      manualReviewCount,
      refundedCount,
      refundedAmountPaise,
    };
  }

  public async getCentreMetrics(cscId: string): Promise<DashboardMetrics> {
    const orders = Array.from(this.orders.values()).filter((o) => o.cscId === cscId);
    const refunds = Array.from(this.refunds.values()).filter((r) => r.cscId === cscId);
    return this.computeMetricsFromOrders(orders, refunds);
  }

  public async getAdminOverview(): Promise<AdminOverviewMetrics> {
    const base = this.computeMetricsFromOrders(
      Array.from(this.orders.values()),
      Array.from(this.refunds.values())
    );
    const allCentres = Array.from(this.centres.values());
    return {
      ...base,
      totalCentres: allCentres.length,
      activeCentres: allCentres.filter((c) => c.status === 'ACTIVE').length,
      pendingCentres: allCentres.filter((c) => c.status === 'PENDING').length,
      suspendedCentres: allCentres.filter((c) => c.status === 'SUSPENDED').length,
    };
  }

  public async listAllCentres() {
    return Array.from(this.centres.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => {
        const upi = this.upiConfigs.get(c.id);
        const cOrders = Array.from(this.orders.values()).filter((o) => o.cscId === c.id);
        const paidPaise = cOrders
          .filter((o) => o.status === 'PAID')
          .reduce((s, o) => s + o.amountPaise, 0);
        return {
          ...c,
          upiId: upi?.upiId || '',
          upiStatus: upi?.status || 'DRAFT',
          orderCount: cOrders.length,
          paidPaise,
        };
      });
  }

  public async updateCentreStatusAdmin(input: {
    cscId: string;
    status: CentreStatus;
    reason: string;
    adminUserId: string;
    ipAddress: string;
  }) {
    const c = this.centres.get(input.cscId);
    if (!c) throw createUpiError(404, 'CENTRE_NOT_FOUND', 'CSC centre not found.');
    const prev = c.status;
    c.status = input.status;
    c.updatedAt = nowIso();

    if (input.status === 'SUSPENDED') {
      const ts = nowIso();
      for (const s of this.sessions.values()) {
        if (s.cscId === c.id) s.revokedAt = ts;
      }
    }

    await this.recordAudit({
      cscId: c.id,
      actorUserId: input.adminUserId,
      actorRole: 'SUPER_ADMIN',
      action: `CENTRE_STATUS_${input.status}`,
      entityType: 'csc_centres',
      entityId: c.id,
      metadata: {previousStatus: prev, newStatus: input.status, reason: input.reason},
      ipAddress: input.ipAddress,
    });
    return {...c};
  }

  public async recordAudit(entry: {
    cscId: string | null;
    actorUserId: string | null;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
    ipAddress: string;
  }) {
    this.auditLogs.unshift({
      id: crypto.randomUUID(),
      cscId: entry.cscId,
      actorUserId: entry.actorUserId,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadataJson: redactSensitive(entry.metadata || {}),
      ipAddress: entry.ipAddress,
      createdAt: nowIso(),
    });
    if (this.auditLogs.length > 2000) this.auditLogs.length = 2000;
  }

  public async listAuditLogs(filters?: {cscId?: string | null; limit?: number}) {
    const limit = Math.min(200, Math.max(1, filters?.limit || 100));
    return this.auditLogs
      .filter((a) => (filters?.cscId === undefined ? true : a.cscId === filters.cscId))
      .slice(0, limit)
      .map((a) => ({...a}));
  }

  public async close(): Promise<void> {
    // Nothing to close for in-memory repository
  }
}
