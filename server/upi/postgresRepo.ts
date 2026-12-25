import pg from 'pg';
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
  PaymentProviderRecord,
  PaymentTransactionRecord,
  PaymentWebhookRecord,
  RefundMode,
  RefundRecord,
  RefundStatus,
  TransactionSource,
  UpiConfigStatus,
  UpiQrMode,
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

const toIso = (val: unknown): string =>
  val instanceof Date ? val.toISOString() : String(val || '');
const toOptIso = (val: unknown): string | null =>
  val === null || val === undefined ? null : toIso(val);

function mapCentre(r: Record<string, unknown>): CscCentreRecord {
  return {
    id: String(r.id),
    cscCode: String(r.csc_code),
    centreName: String(r.centre_name),
    ownerName: String(r.owner_name),
    mobile: String(r.mobile),
    email: String(r.email),
    address: String(r.address || ''),
    state: String(r.state || ''),
    district: String(r.district || ''),
    status: r.status as CentreStatus,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

function mapUser(r: Record<string, unknown>): CscUserRecord {
  return {
    id: String(r.id),
    cscId: r.csc_id ? String(r.csc_id) : null,
    username: String(r.username),
    email: String(r.email),
    fullName: String(r.full_name),
    passwordSalt: String(r.password_salt),
    passwordHash: String(r.password_hash),
    role: r.role as 'CSC_OPERATOR' | 'SUPER_ADMIN',
    status: r.status as 'ACTIVE' | 'SUSPENDED',
    lastLoginAt: toOptIso(r.last_login_at),
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

function mapUpiConfig(r: Record<string, unknown>): CscUpiConfigRecord {
  return {
    id: String(r.id),
    cscId: String(r.csc_id),
    upiId: String(r.upi_id || ''),
    merchantDisplayName: String(r.merchant_display_name || ''),
    bankDisplayLabel: String(r.bank_display_label || ''),
    qrMode: r.qr_mode as UpiQrMode,
    paymentInstructions: String(r.payment_instructions || ''),
    isVerified: Boolean(r.is_verified),
    status: r.status as UpiConfigStatus,
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

function mapOrder(r: Record<string, unknown>): PaymentOrderRecord {
  return {
    id: String(r.id),
    cscId: String(r.csc_id),
    orderNumber: String(r.order_number),
    idempotencyKey: String(r.idempotency_key),
    printJobRef: r.print_job_ref ? String(r.print_job_ref) : null,
    serviceType: String(r.service_type),
    serviceDescription: String(r.service_description || ''),
    customerName: String(r.customer_name || ''),
    customerMobile: String(r.customer_mobile || ''),
    amountPaise: Number(r.amount_paise),
    currency: 'INR',
    status: r.status as PaymentOrderRecord['status'],
    verificationMode: r.verification_mode as VerificationMode,
    providerKey: String(r.provider_key),
    providerOrderId: r.provider_order_id ? String(r.provider_order_id) : null,
    qrPayload: String(r.qr_payload || ''),
    statusTokenHash: String(r.status_token_hash),
    failureReason: String(r.failure_reason || ''),
    expiresAt: toIso(r.expires_at),
    paidAt: toOptIso(r.paid_at),
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

function mapTransaction(r: Record<string, unknown>): PaymentTransactionRecord {
  return {
    id: String(r.id),
    cscId: String(r.csc_id),
    orderId: String(r.order_id),
    providerKey: String(r.provider_key),
    providerTransactionId: r.provider_transaction_id ? String(r.provider_transaction_id) : null,
    utrReference: r.utr_reference ? String(r.utr_reference) : null,
    amountPaise: Number(r.amount_paise),
    currency: 'INR',
    status: r.status as PaymentTransactionRecord['status'],
    source: r.source as TransactionSource,
    sanitizedPayloadJson: (r.sanitized_payload_json as Record<string, unknown>) || {},
    verifiedAt: toOptIso(r.verified_at),
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

function mapWebhook(r: Record<string, unknown>): PaymentWebhookRecord {
  return {
    id: String(r.id),
    providerKey: String(r.provider_key),
    eventId: String(r.event_id),
    orderId: r.order_id ? String(r.order_id) : null,
    signatureValid: Boolean(r.signature_valid),
    processingStatus: r.processing_status as PaymentWebhookRecord['processingStatus'],
    failureReason: String(r.failure_reason || ''),
    sanitizedPayloadJson: (r.sanitized_payload_json as Record<string, unknown>) || {},
    receivedAt: toIso(r.received_at),
    processedAt: toOptIso(r.processed_at),
  };
}

function mapManualLog(r: Record<string, unknown>): ManualVerificationLogRecord {
  return {
    id: String(r.id),
    cscId: String(r.csc_id),
    orderId: String(r.order_id),
    submittedUtr: String(r.submitted_utr || ''),
    duplicateUtrDetected: Boolean(r.duplicate_utr_detected),
    decision: r.decision as ManualDecision,
    operatorUserId: r.operator_user_id ? String(r.operator_user_id) : null,
    reason: String(r.reason || ''),
    notes: String(r.notes || ''),
    decidedAt: toOptIso(r.decided_at),
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

function mapRefund(r: Record<string, unknown>): RefundRecord {
  return {
    id: String(r.id),
    cscId: String(r.csc_id),
    orderId: String(r.order_id),
    transactionId: r.transaction_id ? String(r.transaction_id) : null,
    refundAmountPaise: Number(r.refund_amount_paise),
    reason: String(r.reason || ''),
    refundMode: r.refund_mode as RefundMode,
    status: r.status as RefundStatus,
    providerRefundRef: r.provider_refund_ref ? String(r.provider_refund_ref) : null,
    requestedByUserId: r.requested_by_user_id ? String(r.requested_by_user_id) : null,
    requestedAt: toIso(r.requested_at),
    completedAt: toOptIso(r.completed_at),
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
  };
}

/**
 * Production Neon PostgreSQL repository.
 * Uses strictly parameterized queries ($1, $2, ...), lazy pooling (no startup probes),
 * and transactional row locking (SELECT ... FOR UPDATE) for financial mutations.
 */
export class PostgresUpiRepository implements UpiRepository {
  public readonly storageMode = 'neon_postgres' as const;
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({
      connectionString,
      ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
        ? false
        : {rejectUnauthorized: true},
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  private async withTx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  public async hasSuperAdmin(): Promise<boolean> {
    const res = await this.pool.query(
      "SELECT 1 FROM csc_users WHERE role = 'SUPER_ADMIN' LIMIT 1"
    );
    return (res.rowCount || 0) > 0;
  }

  public async setupInitialSuperAdmin(input: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    ipAddress: string;
  }): Promise<CscUserRecord> {
    return this.withTx(async (client) => {
      const check = await client.query(
        "SELECT 1 FROM csc_users WHERE role = 'SUPER_ADMIN' LIMIT 1"
      );
      if ((check.rowCount || 0) > 0) {
        throw createUpiError(409, 'ADMIN_EXISTS', 'Super-admin account has already been initialized.');
      }
      const {salt, hash} = hashPassword(input.password);
      const res = await client.query(
        `INSERT INTO csc_users (csc_id, username, email, full_name, password_salt, password_hash, role, status)
         VALUES (NULL, $1, $2, $3, $4, $5, 'SUPER_ADMIN', 'ACTIVE')
         RETURNING *`,
        [input.username.toLowerCase(), input.email.toLowerCase(), input.fullName, salt, hash]
      );
      const admin = mapUser(res.rows[0]);
      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES (NULL, $1, 'SUPER_ADMIN', 'SUPER_ADMIN_INITIALIZED', 'csc_users', $1, $2::jsonb, $3)`,
        [admin.id, JSON.stringify({username: admin.username}), input.ipAddress]
      );
      return admin;
    });
  }

  public async registerCentre(input: RegisterCentreInput) {
    try {
      return await this.withTx(async (client) => {
        const cscCode = generateCscCode();
        const centreRes = await client.query(
          `INSERT INTO csc_centres (csc_code, centre_name, owner_name, mobile, email, address, state, district, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE')
           RETURNING *`,
          [
            cscCode,
            input.centreName,
            input.ownerName,
            input.mobile,
            input.email.toLowerCase(),
            input.address,
            input.state,
            input.district,
          ]
        );
        const centre = mapCentre(centreRes.rows[0]);
        const {salt, hash} = hashPassword(input.password);

        const userRes = await client.query(
          `INSERT INTO csc_users (csc_id, username, email, full_name, password_salt, password_hash, role, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'CSC_OPERATOR', 'ACTIVE')
           RETURNING *`,
          [centre.id, input.username.toLowerCase(), input.email.toLowerCase(), input.ownerName, salt, hash]
        );
        const user = mapUser(userRes.rows[0]);

        const cfgRes = await client.query(
          `INSERT INTO csc_upi_configurations (csc_id, merchant_display_name, qr_mode, status)
           VALUES ($1, $2, 'STATIC_UPI', 'DRAFT')
           RETURNING *`,
          [centre.id, input.centreName]
        );
        const upiConfig = mapUpiConfig(cfgRes.rows[0]);

        await client.query(
          `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
           VALUES ($1, $2, 'CSC_OPERATOR', 'CSC_REGISTERED', 'csc_centres', $1, $3::jsonb, $4)`,
          [
            centre.id,
            user.id,
            JSON.stringify({cscCode: centre.cscCode, state: centre.state, district: centre.district}),
            input.ipAddress,
          ]
        );

        return {centre, user, upiConfig};
      });
    } catch (err) {
      const pgErr = err as {code?: string; constraint?: string};
      if (pgErr.code === '23505') {
        if (pgErr.constraint?.includes('username')) {
          throw createUpiError(409, 'USERNAME_TAKEN', 'This username is already registered.');
        }
        if (pgErr.constraint?.includes('email')) {
          throw createUpiError(409, 'EMAIL_TAKEN', 'This email address is already registered.');
        }
        throw createUpiError(409, 'DUPLICATE_ENTRY', 'A centre or user with these details already exists.');
      }
      throw err;
    }
  }

  public async authenticateUser(
    identifier: string,
    password: string,
    expectedRole: 'CSC_OPERATOR' | 'SUPER_ADMIN'
  ) {
    const key = identifier.trim().toLowerCase();
    const res = await this.pool.query(
      `SELECT * FROM csc_users
       WHERE role = $1 AND (username = $2 OR email = $2)
       LIMIT 1`,
      [expectedRole, key]
    );
    if (res.rowCount === 0) return null;
    const user = mapUser(res.rows[0]);
    if (!verifyPassword(password, user.passwordSalt, user.passwordHash)) return null;
    if (user.status === 'SUSPENDED') {
      throw createUpiError(403, 'USER_SUSPENDED', 'Your account has been suspended by the platform admin.');
    }
    let centre: CscCentreRecord | null = null;
    if (user.cscId) {
      const cRes = await this.pool.query('SELECT * FROM csc_centres WHERE id = $1 LIMIT 1', [user.cscId]);
      centre = cRes.rowCount ? mapCentre(cRes.rows[0]) : null;
      if (centre && centre.status === 'SUSPENDED') {
        throw createUpiError(403, 'CENTRE_SUSPENDED', 'This CSC centre is currently suspended.');
      }
    }
    await this.pool.query('UPDATE csc_users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [user.id]);
    return {user, centre};
  }

  public async createSession(user: CscUserRecord, ttlHours = 12) {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlHours * 3600_000).toISOString();
    await this.pool.query(
      `INSERT INTO user_sessions (token_hash, user_id, csc_id, role, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [tokenHash, user.id, user.cscId, user.role, expiresAt]
    );
    return {rawToken, expiresAt};
  }

  public async resolveSession(rawToken: string): Promise<AuthenticatedPrincipal | null> {
    if (!rawToken) return null;
    const tokenHash = hashOpaqueToken(rawToken);
    const res = await this.pool.query(
      `SELECT s.id AS session_id, u.*, c.id AS c_id, c.csc_code, c.centre_name, c.owner_name,
              c.mobile AS c_mobile, c.email AS c_email, c.address AS c_address,
              c.state AS c_state, c.district AS c_district, c.status AS c_status,
              c.created_at AS c_created_at, c.updated_at AS c_updated_at
       FROM user_sessions s
       JOIN csc_users u ON u.id = s.user_id
       LEFT JOIN csc_centres c ON c.id = u.csc_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    if (res.rowCount === 0) return null;
    const r = res.rows[0];
    if (r.status !== 'ACTIVE') return null;
    if (r.c_id && r.c_status === 'SUSPENDED') return null;
    const user = mapUser(r);
    const centre: CscCentreRecord | null = r.c_id
      ? {
          id: String(r.c_id),
          cscCode: String(r.csc_code),
          centreName: String(r.centre_name),
          ownerName: String(r.owner_name),
          mobile: String(r.c_mobile),
          email: String(r.c_email),
          address: String(r.c_address || ''),
          state: String(r.c_state || ''),
          district: String(r.c_district || ''),
          status: r.c_status as CentreStatus,
          createdAt: toIso(r.c_created_at),
          updatedAt: toIso(r.c_updated_at),
        }
      : null;
    return {sessionId: String(r.session_id), user: toPublicUser(user), centre};
  }

  public async revokeSession(rawToken: string): Promise<void> {
    if (!rawToken) return;
    await this.pool.query(
      'UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL',
      [hashOpaqueToken(rawToken)]
    );
  }

  public async changePassword(userId: string, currentPassword: string, newPassword: string, ipAddress: string) {
    await this.withTx(async (client) => {
      const res = await client.query('SELECT * FROM csc_users WHERE id = $1 FOR UPDATE', [userId]);
      if (res.rowCount === 0) throw createUpiError(404, 'USER_NOT_FOUND', 'User not found.');
      const user = mapUser(res.rows[0]);
      if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
        throw createUpiError(401, 'INVALID_PASSWORD', 'Current password is incorrect.');
      }
      const {salt, hash} = hashPassword(newPassword);
      await client.query(
        'UPDATE csc_users SET password_salt = $1, password_hash = $2, updated_at = NOW() WHERE id = $3',
        [salt, hash, userId]
      );
      await client.query('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [
        userId,
      ]);
      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, $2, $3, 'PASSWORD_CHANGED', 'csc_users', $2, '{}'::jsonb, $4)`,
        [user.cscId, user.id, user.role, ipAddress]
      );
    });
  }

  public async getCentreById(cscId: string): Promise<CscCentreRecord | null> {
    const res = await this.pool.query('SELECT * FROM csc_centres WHERE id = $1 LIMIT 1', [cscId]);
    return res.rowCount ? mapCentre(res.rows[0]) : null;
  }

  public async getCentreByCode(cscCode: string): Promise<CscCentreRecord | null> {
    const res = await this.pool.query('SELECT * FROM csc_centres WHERE UPPER(csc_code) = UPPER($1) LIMIT 1', [
      cscCode.trim(),
    ]);
    return res.rowCount ? mapCentre(res.rows[0]) : null;
  }

  public async listPublicCentres() {
    const res = await this.pool.query(
      `SELECT c.id, c.csc_code, c.centre_name, c.state, c.district,
              COALESCE(u.upi_id, '') AS upi_id, COALESCE(u.status, 'DRAFT') AS upi_status,
              COALESCE(NULLIF(u.merchant_display_name, ''), c.centre_name) AS merchant_display_name
       FROM csc_centres c
       LEFT JOIN csc_upi_configurations u ON u.csc_id = c.id
       WHERE c.status = 'ACTIVE'
       ORDER BY c.centre_name ASC`
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      cscCode: String(r.csc_code),
      centreName: String(r.centre_name),
      state: String(r.state || ''),
      district: String(r.district || ''),
      upiConfigured: Boolean(r.upi_id && r.upi_status === 'ACTIVE'),
      merchantDisplayName: String(r.merchant_display_name),
    }));
  }

  public async updateCentreProfile(
    cscId: string,
    actorUserId: string,
    patch: Partial<Pick<CscCentreRecord, 'centreName' | 'ownerName' | 'mobile' | 'address' | 'state' | 'district'>>,
    ipAddress: string
  ): Promise<CscCentreRecord> {
    const res = await this.pool.query(
      `UPDATE csc_centres
       SET centre_name = COALESCE($2, centre_name),
           owner_name = COALESCE($3, owner_name),
           mobile = COALESCE($4, mobile),
           address = COALESCE($5, address),
           state = COALESCE($6, state),
           district = COALESCE($7, district),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        cscId,
        patch.centreName ?? null,
        patch.ownerName ?? null,
        patch.mobile ?? null,
        patch.address ?? null,
        patch.state ?? null,
        patch.district ?? null,
      ]
    );
    if (res.rowCount === 0) throw createUpiError(404, 'CENTRE_NOT_FOUND', 'CSC centre not found.');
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
    return mapCentre(res.rows[0]);
  }

  public async getUpiConfig(cscId: string): Promise<CscUpiConfigRecord | null> {
    const res = await this.pool.query('SELECT * FROM csc_upi_configurations WHERE csc_id = $1 LIMIT 1', [cscId]);
    return res.rowCount ? mapUpiConfig(res.rows[0]) : null;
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
    const res = await this.pool.query(
      `INSERT INTO csc_upi_configurations (csc_id, upi_id, merchant_display_name, bank_display_label, qr_mode, payment_instructions, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (csc_id) DO UPDATE SET
         is_verified = CASE WHEN csc_upi_configurations.upi_id <> EXCLUDED.upi_id THEN FALSE ELSE csc_upi_configurations.is_verified END,
         upi_id = EXCLUDED.upi_id,
         merchant_display_name = EXCLUDED.merchant_display_name,
         bank_display_label = EXCLUDED.bank_display_label,
         qr_mode = EXCLUDED.qr_mode,
         payment_instructions = EXCLUDED.payment_instructions,
         status = EXCLUDED.status,
         updated_at = NOW()
       RETURNING *`,
      [
        cscId,
        input.upiId,
        input.merchantDisplayName,
        input.bankDisplayLabel,
        input.qrMode,
        input.paymentInstructions,
        input.status,
      ]
    );
    const cfg = mapUpiConfig(res.rows[0]);
    await this.recordAudit({
      cscId,
      actorUserId,
      actorRole: 'CSC_OPERATOR',
      action: 'UPI_CONFIG_UPDATED',
      entityType: 'csc_upi_configurations',
      entityId: cfg.id,
      metadata: {upiId: cfg.upiId, qrMode: cfg.qrMode, status: cfg.status},
      ipAddress,
    });
    return cfg;
  }

  public async listProviders(): Promise<PaymentProviderRecord[]> {
    const res = await this.pool.query('SELECT * FROM payment_providers ORDER BY provider_key ASC');
    return res.rows.map((r) => ({
      id: String(r.id),
      providerKey: String(r.provider_key),
      displayName: String(r.display_name),
      mode: r.mode as 'TEST' | 'LIVE',
      isEnabled: Boolean(r.is_enabled),
      supportsDynamicQr: Boolean(r.supports_dynamic_qr),
      supportsRefunds: Boolean(r.supports_refunds),
      configReady: Boolean(r.config_ready),
      notes: String(r.notes || ''),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    }));
  }

  public async findOrderByIdempotencyKey(cscId: string, idempotencyKey: string): Promise<PaymentOrderRecord | null> {
    const res = await this.pool.query(
      'SELECT * FROM payment_orders WHERE csc_id = $1 AND idempotency_key = $2 LIMIT 1',
      [cscId, idempotencyKey]
    );
    return res.rowCount ? mapOrder(res.rows[0]) : null;
  }

  public async createOrder(input: CreateOrderInput) {
    const existing = await this.findOrderByIdempotencyKey(input.cscId, input.idempotencyKey);
    if (existing) {
      return {order: existing, rawStatusToken: '', duplicate: true};
    }

    const rawStatusToken = generateOpaqueToken(20);
    const orderNumber = generateOrderNumber();
    try {
      const res = await this.pool.query(
        `INSERT INTO payment_orders (
           csc_id, order_number, idempotency_key, print_job_ref, service_type,
           service_description, customer_name, customer_mobile, amount_paise,
           currency, status, verification_mode, provider_key, status_token_hash, expires_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'INR', 'CREATED', 'NONE', $10, $11, $12)
         RETURNING *`,
        [
          input.cscId,
          orderNumber,
          input.idempotencyKey,
          input.printJobRef || null,
          input.serviceType,
          input.serviceDescription,
          input.customerName,
          input.customerMobile,
          input.amountPaise,
          input.providerKey,
          hashOpaqueToken(rawStatusToken),
          input.expiresAt,
        ]
      );
      return {order: mapOrder(res.rows[0]), rawStatusToken, duplicate: false};
    } catch (err) {
      if ((err as {code?: string}).code === '23505') {
        const retry = await this.findOrderByIdempotencyKey(input.cscId, input.idempotencyKey);
        if (retry) return {order: retry, rawStatusToken: '', duplicate: true};
      }
      throw err;
    }
  }

  public async attachProviderOrder(orderId: string, providerOrderId: string, qrPayload: string): Promise<PaymentOrderRecord> {
    const res = await this.pool.query(
      `UPDATE payment_orders
       SET provider_order_id = $2,
           qr_payload = $3,
           status = CASE WHEN status = 'CREATED' THEN 'PENDING' ELSE status END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [orderId, providerOrderId, qrPayload]
    );
    if (res.rowCount === 0) throw createUpiError(404, 'ORDER_NOT_FOUND', 'Payment order not found.');
    return mapOrder(res.rows[0]);
  }

  public async getOrderById(orderId: string): Promise<PaymentOrderRecord | null> {
    const res = await this.pool.query('SELECT * FROM payment_orders WHERE id = $1 LIMIT 1', [orderId]);
    return res.rowCount ? mapOrder(res.rows[0]) : null;
  }

  public async getOrderByNumber(orderNumber: string): Promise<PaymentOrderRecord | null> {
    const res = await this.pool.query('SELECT * FROM payment_orders WHERE UPPER(order_number) = UPPER($1) LIMIT 1', [
      orderNumber.trim(),
    ]);
    return res.rowCount ? mapOrder(res.rows[0]) : null;
  }

  public async getOrderByProviderOrderId(providerKey: string, providerOrderId: string): Promise<PaymentOrderRecord | null> {
    const res = await this.pool.query(
      'SELECT * FROM payment_orders WHERE provider_key = $1 AND provider_order_id = $2 LIMIT 1',
      [providerKey, providerOrderId]
    );
    return res.rowCount ? mapOrder(res.rows[0]) : null;
  }

  public async listOrdersForCentre(cscId: string, filters?: OrderFilterOptions): Promise<PaymentOrderRecord[]> {
    const clauses: string[] = ['csc_id = $1'];
    const params: unknown[] = [cscId];
    if (filters?.status) {
      params.push(filters.status);
      clauses.push(`status = $${params.length}`);
    }
    if (filters?.fromDate) {
      params.push(filters.fromDate);
      clauses.push(`created_at::date >= $${params.length}::date`);
    }
    if (filters?.toDate) {
      params.push(filters.toDate);
      clauses.push(`created_at::date <= $${params.length}::date`);
    }
    if (filters?.search?.trim()) {
      params.push(`%${filters.search.trim()}%`);
      clauses.push(
        `(order_number ILIKE $${params.length} OR customer_name ILIKE $${params.length} OR customer_mobile ILIKE $${params.length} OR service_type ILIKE $${params.length})`
      );
    }
    const limit = Math.min(500, Math.max(1, filters?.limit || 200));
    params.push(limit);
    const res = await this.pool.query(
      `SELECT * FROM payment_orders WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    return res.rows.map(mapOrder);
  }

  public async listAllOrders(filters?: OrderFilterOptions & {cscId?: string}) {
    const clauses: string[] = ['1=1'];
    const params: unknown[] = [];
    if (filters?.cscId) {
      params.push(filters.cscId);
      clauses.push(`o.csc_id = $${params.length}`);
    }
    if (filters?.status) {
      params.push(filters.status);
      clauses.push(`o.status = $${params.length}`);
    }
    if (filters?.fromDate) {
      params.push(filters.fromDate);
      clauses.push(`o.created_at::date >= $${params.length}::date`);
    }
    if (filters?.toDate) {
      params.push(filters.toDate);
      clauses.push(`o.created_at::date <= $${params.length}::date`);
    }
    if (filters?.search?.trim()) {
      params.push(`%${filters.search.trim()}%`);
      clauses.push(
        `(o.order_number ILIKE $${params.length} OR o.customer_name ILIKE $${params.length} OR c.csc_code ILIKE $${params.length} OR c.centre_name ILIKE $${params.length})`
      );
    }
    const limit = Math.min(500, Math.max(1, filters?.limit || 200));
    params.push(limit);
    const res = await this.pool.query(
      `SELECT o.*, c.csc_code, c.centre_name
       FROM payment_orders o
       JOIN csc_centres c ON c.id = o.csc_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY o.created_at DESC
       LIMIT $${params.length}`,
      params
    );
    return res.rows.map((r) => ({
      ...mapOrder(r),
      cscCode: String(r.csc_code),
      centreName: String(r.centre_name),
    }));
  }

  public async checkDuplicateUtr(utrReference: string, excludeOrderId?: string): Promise<boolean> {
    const norm = utrReference.trim().toUpperCase();
    if (!norm) return false;
    const res = await this.pool.query(
      `SELECT 1 FROM (
         SELECT order_id FROM payment_transactions WHERE UPPER(utr_reference) = $1
         UNION ALL
         SELECT order_id FROM manual_verification_logs WHERE UPPER(submitted_utr) = $1
       ) t
       WHERE ($2::uuid IS NULL OR t.order_id <> $2::uuid)
       LIMIT 1`,
      [norm, excludeOrderId || null]
    );
    return (res.rowCount || 0) > 0;
  }

  public async submitCustomerUtr(input: {
    orderId: string;
    utrReference: string;
    notes: string;
    ipAddress: string;
  }) {
    return this.withTx(async (client) => {
      const oRes = await client.query('SELECT * FROM payment_orders WHERE id = $1 FOR UPDATE', [input.orderId]);
      if (oRes.rowCount === 0) throw createUpiError(404, 'ORDER_NOT_FOUND', 'Payment order not found.');
      const order = mapOrder(oRes.rows[0]);
      if (order.status === 'PAID' || order.status === 'REFUNDED' || order.status === 'EXPIRED') {
        throw createUpiError(409, 'ORDER_CLOSED', `Cannot submit reference for order in ${order.status} state.`);
      }

      const normUtr = input.utrReference.trim().toUpperCase();
      const dupRes = await client.query(
        `SELECT 1 FROM (
           SELECT order_id FROM payment_transactions WHERE UPPER(utr_reference) = $1
           UNION ALL
           SELECT order_id FROM manual_verification_logs WHERE UPPER(submitted_utr) = $1
         ) t WHERE t.order_id <> $2 LIMIT 1`,
        [normUtr, order.id]
      );
      const duplicateUtrDetected = (dupRes.rowCount || 0) > 0;

      let updatedOrder = order;
      if (canTransitionOrderStatus(order.status, 'MANUAL_REVIEW')) {
        const up = await client.query(
          "UPDATE payment_orders SET status = 'MANUAL_REVIEW', updated_at = NOW() WHERE id = $1 RETURNING *",
          [order.id]
        );
        updatedOrder = mapOrder(up.rows[0]);
      }

      const logRes = await client.query(
        `INSERT INTO manual_verification_logs (csc_id, order_id, submitted_utr, duplicate_utr_detected, decision, reason, notes)
         VALUES ($1, $2, $3, $4, 'SUBMITTED', 'Customer submitted UTR/reference — awaiting operator bank statement check.', $5)
         RETURNING *`,
        [order.cscId, order.id, normUtr, duplicateUtrDetected, input.notes]
      );

      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, NULL, 'CUSTOMER', 'UTR_SUBMITTED', 'payment_orders', $2, $3::jsonb, $4)`,
        [order.cscId, order.id, JSON.stringify({orderNumber: order.orderNumber, duplicateUtrDetected}), input.ipAddress]
      );

      return {order: updatedOrder, log: mapManualLog(logRes.rows[0]), duplicateUtrDetected};
    });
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
    return this.withTx(async (client) => {
      const oRes = await client.query(
        'SELECT * FROM payment_orders WHERE id = $1 AND csc_id = $2 FOR UPDATE',
        [input.orderId, input.cscId]
      );
      if (oRes.rowCount === 0) {
        throw createUpiError(404, 'ORDER_NOT_FOUND', 'Payment order not found for this CSC centre.');
      }
      const order = mapOrder(oRes.rows[0]);
      if (order.status === 'PAID' || order.status === 'REFUNDED' || order.status === 'EXPIRED') {
        throw createUpiError(409, 'INVALID_TRANSITION', `Order is already ${order.status}.`);
      }

      const prevLogRes = await client.query(
        "SELECT submitted_utr FROM manual_verification_logs WHERE order_id = $1 AND submitted_utr <> '' ORDER BY created_at DESC LIMIT 1",
        [order.id]
      );
      const effectiveUtr = (
        input.utrReference ||
        String(prevLogRes.rows[0]?.submitted_utr || '')
      )
        .trim()
        .toUpperCase();

      let duplicateUtrDetected = false;
      if (effectiveUtr) {
        const dupRes = await client.query(
          `SELECT 1 FROM (
             SELECT order_id FROM payment_transactions WHERE UPPER(utr_reference) = $1
             UNION ALL
             SELECT order_id FROM manual_verification_logs WHERE UPPER(submitted_utr) = $1
           ) t WHERE t.order_id <> $2 LIMIT 1`,
          [effectiveUtr, order.id]
        );
        duplicateUtrDetected = (dupRes.rowCount || 0) > 0;
      }

      if (input.decision === 'APPROVED' && duplicateUtrDetected && !input.confirmDuplicateOverride) {
        throw createUpiError(
          409,
          'DUPLICATE_UTR_WARNING',
          'This UTR reference already appears on another order. Confirm override only after verifying your bank statement.'
        );
      }

      const nextStatus =
        input.decision === 'APPROVED' ? 'PAID' : input.decision === 'REJECTED' ? 'FAILED' : 'PENDING';
      if (!canTransitionOrderStatus(order.status, nextStatus)) {
        throw createUpiError(409, 'INVALID_TRANSITION', `Cannot transition order from ${order.status} to ${nextStatus}.`);
      }

      const updatedRes = await client.query(
        `UPDATE payment_orders
         SET status = $2,
             verification_mode = CASE WHEN $2 = 'PAID' THEN 'MANUAL_OPERATOR' ELSE verification_mode END,
             paid_at = CASE WHEN $2 = 'PAID' THEN NOW() ELSE paid_at END,
             failure_reason = CASE WHEN $2 = 'FAILED' THEN $3 WHEN $2 = 'PAID' THEN '' ELSE failure_reason END,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [order.id, nextStatus, input.reason]
      );
      const updatedOrder = mapOrder(updatedRes.rows[0]);

      let tx: PaymentTransactionRecord | null = null;
      if (input.decision === 'APPROVED') {
        const txRes = await client.query(
          `INSERT INTO payment_transactions (csc_id, order_id, provider_key, utr_reference, amount_paise, currency, status, source, sanitized_payload_json, verified_at)
           VALUES ($1, $2, $3, $4, $5, 'INR', 'PAID', 'MANUAL_REVIEW', $6::jsonb, NOW())
           RETURNING *`,
          [
            order.cscId,
            order.id,
            order.providerKey,
            effectiveUtr || null,
            order.amountPaise,
            JSON.stringify({note: 'Manually verified against merchant statement.', operatorUserId: input.operatorUserId}),
          ]
        );
        tx = mapTransaction(txRes.rows[0]);
      }

      const logRes = await client.query(
        `INSERT INTO manual_verification_logs (csc_id, order_id, submitted_utr, duplicate_utr_detected, decision, operator_user_id, reason, notes, decided_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         RETURNING *`,
        [order.cscId, order.id, effectiveUtr, duplicateUtrDetected, input.decision, input.operatorUserId, input.reason, input.notes]
      );

      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, $2, $3, $4, 'payment_orders', $5, $6::jsonb, $7)`,
        [
          order.cscId,
          input.operatorUserId,
          input.operatorRole,
          `MANUAL_REVIEW_${input.decision}`,
          order.id,
          JSON.stringify({orderNumber: order.orderNumber, reason: input.reason, duplicateUtrDetected}),
          input.ipAddress,
        ]
      );

      return {order: updatedOrder, log: mapManualLog(logRes.rows[0]), transaction: tx};
    });
  }

  public async listManualLogsForCentre(cscId: string, orderId?: string) {
    const res = orderId
      ? await this.pool.query(
          'SELECT * FROM manual_verification_logs WHERE csc_id = $1 AND order_id = $2 ORDER BY created_at DESC',
          [cscId, orderId]
        )
      : await this.pool.query(
          'SELECT * FROM manual_verification_logs WHERE csc_id = $1 ORDER BY created_at DESC LIMIT 200',
          [cscId]
        );
    return res.rows.map(mapManualLog);
  }

  public async listManualReviewQueueAdmin() {
    const res = await this.pool.query(
      `SELECT o.*, c.csc_code, c.centre_name
       FROM payment_orders o
       JOIN csc_centres c ON c.id = o.csc_id
       WHERE o.status = 'MANUAL_REVIEW'
       ORDER BY o.updated_at DESC
       LIMIT 200`
    );
    const out = [];
    for (const r of res.rows) {
      const order = mapOrder(r);
      const lRes = await this.pool.query(
        'SELECT * FROM manual_verification_logs WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1',
        [order.id]
      );
      out.push({
        order,
        cscCode: String(r.csc_code),
        centreName: String(r.centre_name),
        latestLog: lRes.rowCount ? mapManualLog(lRes.rows[0]) : null,
      });
    }
    return out;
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
    return this.withTx(async (client) => {
      const dupCheck = await client.query(
        'SELECT * FROM payment_webhooks WHERE provider_key = $1 AND event_id = $2 LIMIT 1',
        [input.providerKey, input.eventId]
      );
      if ((dupCheck.rowCount || 0) > 0) {
        return {
          webhook: {...mapWebhook(dupCheck.rows[0]), processingStatus: 'DUPLICATE' as const},
          duplicate: true,
          order: null,
          transaction: null,
        };
      }

      const safePayload = JSON.stringify(redactSensitive(input.sanitizedPayload));

      if (!input.signatureValid) {
        const wRes = await client.query(
          `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
           VALUES ($1, $2, NULL, FALSE, 'REJECTED', $3, $4::jsonb, NOW())
           RETURNING *`,
          [input.providerKey, input.eventId, input.failureReason || 'Invalid webhook signature.', safePayload]
        );
        await client.query(
          `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
           VALUES (NULL, NULL, 'WEBHOOK', 'WEBHOOK_REJECTED_SIGNATURE', 'payment_webhooks', $1, $2::jsonb, $3)`,
          [String(wRes.rows[0].id), JSON.stringify({providerKey: input.providerKey, eventId: input.eventId}), input.ipAddress]
        );
        return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order: null, transaction: null};
      }

      let orderRow: Record<string, unknown> | undefined;
      if (input.orderId) {
        orderRow = (
          await client.query('SELECT * FROM payment_orders WHERE id = $1 FOR UPDATE', [input.orderId])
        ).rows[0];
      } else if (input.providerOrderId) {
        orderRow = (
          await client.query(
            'SELECT * FROM payment_orders WHERE provider_key = $1 AND provider_order_id = $2 FOR UPDATE',
            [input.providerKey, input.providerOrderId]
          )
        ).rows[0];
      } else if (input.orderNumber) {
        orderRow = (
          await client.query('SELECT * FROM payment_orders WHERE order_number = $1 FOR UPDATE', [input.orderNumber])
        ).rows[0];
      }

      if (!orderRow) {
        const wRes = await client.query(
          `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
           VALUES ($1, $2, NULL, TRUE, 'REJECTED', 'Matching payment order not found.', $3::jsonb, NOW())
           RETURNING *`,
          [input.providerKey, input.eventId, safePayload]
        );
        return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order: null, transaction: null};
      }

      const order = mapOrder(orderRow);

      // Verify CSC merchant code match when supplied
      if (input.cscCode) {
        const cRes = await client.query('SELECT csc_code FROM csc_centres WHERE id = $1 LIMIT 1', [order.cscId]);
        const expectedCode = String(cRes.rows[0]?.csc_code || '').toUpperCase();
        if (expectedCode !== input.cscCode.toUpperCase()) {
          const wRes = await client.query(
            `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
             VALUES ($1, $2, $3, TRUE, 'REJECTED', 'CSC merchant mismatch.', $4::jsonb, NOW())
             RETURNING *`,
            [input.providerKey, input.eventId, order.id, safePayload]
          );
          return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order, transaction: null};
        }
      }

      if (input.currency && input.currency.toUpperCase() !== order.currency) {
        const wRes = await client.query(
          `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
           VALUES ($1, $2, $3, TRUE, 'REJECTED', 'Currency mismatch.', $4::jsonb, NOW())
           RETURNING *`,
          [input.providerKey, input.eventId, order.id, safePayload]
        );
        return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order, transaction: null};
      }

      if (typeof input.amountPaise === 'number' && input.amountPaise !== order.amountPaise) {
        const wRes = await client.query(
          `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
           VALUES ($1, $2, $3, TRUE, 'REJECTED', $4, $5::jsonb, NOW())
           RETURNING *`,
          [
            input.providerKey,
            input.eventId,
            order.id,
            `Amount mismatch (${input.amountPaise} vs ${order.amountPaise} paise).`,
            safePayload,
          ]
        );
        return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order, transaction: null};
      }

      if (order.status === 'PAID' && input.status === 'PAID') {
        const wRes = await client.query(
          `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
           VALUES ($1, $2, $3, TRUE, 'DUPLICATE', '', $4::jsonb, NOW())
           RETURNING *`,
          [input.providerKey, input.eventId, order.id, safePayload]
        );
        return {webhook: mapWebhook(wRes.rows[0]), duplicate: true, order, transaction: null};
      }

      if (!canTransitionOrderStatus(order.status, input.status)) {
        const wRes = await client.query(
          `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, failure_reason, sanitized_payload_json, processed_at)
           VALUES ($1, $2, $3, TRUE, 'REJECTED', $4, $5::jsonb, NOW())
           RETURNING *`,
          [input.providerKey, input.eventId, order.id, `Illegal transition ${order.status} -> ${input.status}.`, safePayload]
        );
        return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order, transaction: null};
      }

      const upRes = await client.query(
        `UPDATE payment_orders
         SET status = $2,
             verification_mode = CASE WHEN $2 = 'PAID' THEN $3 ELSE verification_mode END,
             paid_at = CASE WHEN $2 = 'PAID' THEN NOW() ELSE paid_at END,
             failure_reason = CASE WHEN $2 = 'FAILED' THEN $4 WHEN $2 = 'PAID' THEN '' ELSE failure_reason END,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [order.id, input.status, input.verificationMode, input.failureReason || 'Payment failed at provider.']
      );
      const updatedOrder = mapOrder(upRes.rows[0]);

      const txRes = await client.query(
        `INSERT INTO payment_transactions (csc_id, order_id, provider_key, provider_transaction_id, utr_reference, amount_paise, currency, status, source, sanitized_payload_json, verified_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'INR', $7, $8, $9::jsonb, CASE WHEN $7 = 'PAID' THEN NOW() ELSE NULL END)
         RETURNING *`,
        [
          order.cscId,
          order.id,
          input.providerKey,
          input.providerTransactionId || null,
          input.utrReference || null,
          order.amountPaise,
          input.status,
          input.source,
          safePayload,
        ]
      );
      const tx = mapTransaction(txRes.rows[0]);

      const wRes = await client.query(
        `INSERT INTO payment_webhooks (provider_key, event_id, order_id, signature_valid, processing_status, sanitized_payload_json, processed_at)
         VALUES ($1, $2, $3, TRUE, 'PROCESSED', $4::jsonb, NOW())
         RETURNING *`,
        [input.providerKey, input.eventId, order.id, safePayload]
      );

      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, NULL, $2, $3, 'payment_orders', $4, $5::jsonb, $6)`,
        [
          order.cscId,
          input.source,
          `PAYMENT_${input.status}`,
          order.id,
          JSON.stringify({orderNumber: order.orderNumber, providerKey: input.providerKey, amountPaise: order.amountPaise}),
          input.ipAddress,
        ]
      );

      return {webhook: mapWebhook(wRes.rows[0]), duplicate: false, order: updatedOrder, transaction: tx};
    });
  }

  public async listTransactionsForCentre(cscId: string, orderId?: string) {
    const res = orderId
      ? await this.pool.query(
          'SELECT * FROM payment_transactions WHERE csc_id = $1 AND order_id = $2 ORDER BY created_at DESC',
          [cscId, orderId]
        )
      : await this.pool.query(
          'SELECT * FROM payment_transactions WHERE csc_id = $1 ORDER BY created_at DESC LIMIT 200',
          [cscId]
        );
    return res.rows.map(mapTransaction);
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
    return this.withTx(async (client) => {
      const oRes = await client.query(
        'SELECT * FROM payment_orders WHERE id = $1 AND csc_id = $2 FOR UPDATE',
        [input.orderId, input.cscId]
      );
      if (oRes.rowCount === 0) throw createUpiError(404, 'ORDER_NOT_FOUND', 'Order not found for this CSC centre.');
      const order = mapOrder(oRes.rows[0]);
      if (order.status !== 'PAID') {
        throw createUpiError(409, 'ORDER_NOT_PAID', 'Refunds can only be requested for PAID orders.');
      }

      const sumRes = await client.query(
        `SELECT COALESCE(SUM(refund_amount_paise), 0)::bigint AS total
         FROM refunds WHERE order_id = $1 AND status NOT IN ('FAILED', 'CANCELLED')`,
        [order.id]
      );
      if (Number(sumRes.rows[0].total) + input.refundAmountPaise > order.amountPaise) {
        throw createUpiError(409, 'REFUND_EXCEEDS_AMOUNT', 'Total refund exceeds original paid order amount.');
      }

      const txRes = await client.query(
        "SELECT id FROM payment_transactions WHERE order_id = $1 AND status = 'PAID' LIMIT 1",
        [order.id]
      );
      const rRes = await client.query(
        `INSERT INTO refunds (csc_id, order_id, transaction_id, refund_amount_paise, reason, refund_mode, status, requested_by_user_id)
         VALUES ($1, $2, $3, $4, $5, $6, 'REQUESTED', $7)
         RETURNING *`,
        [
          order.cscId,
          order.id,
          txRes.rows[0]?.id || null,
          input.refundAmountPaise,
          input.reason,
          input.refundMode,
          input.requestedByUserId,
        ]
      );
      const refund = mapRefund(rRes.rows[0]);
      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, $2, $3, 'REFUND_REQUESTED', 'refunds', $4, $5::jsonb, $6)`,
        [
          order.cscId,
          input.requestedByUserId,
          input.actorRole,
          refund.id,
          JSON.stringify({orderNumber: order.orderNumber, amountPaise: input.refundAmountPaise}),
          input.ipAddress,
        ]
      );
      return refund;
    });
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
    return this.withTx(async (client) => {
      const rRes =
        input.cscId === null
          ? await client.query('SELECT * FROM refunds WHERE id = $1 FOR UPDATE', [input.refundId])
          : await client.query('SELECT * FROM refunds WHERE id = $1 AND csc_id = $2 FOR UPDATE', [
              input.refundId,
              input.cscId,
            ]);
      if (rRes.rowCount === 0) throw createUpiError(404, 'REFUND_NOT_FOUND', 'Refund record not found.');
      const up = await client.query(
        `UPDATE refunds
         SET status = $2,
             provider_refund_ref = COALESCE($3, provider_refund_ref),
             completed_at = CASE WHEN $2 = 'COMPLETED' THEN NOW() ELSE completed_at END,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [input.refundId, input.status, input.providerRefundRef || null]
      );
      const refund = mapRefund(up.rows[0]);

      if (input.status === 'COMPLETED') {
        const totals = await client.query(
          `SELECT o.amount_paise, o.status, COALESCE((SELECT SUM(r.refund_amount_paise) FROM refunds r WHERE r.order_id = o.id AND r.status = 'COMPLETED'), 0)::bigint AS refunded
           FROM payment_orders o WHERE o.id = $1 FOR UPDATE`,
          [refund.orderId]
        );
        if (
          totals.rowCount &&
          Number(totals.rows[0].refunded) >= Number(totals.rows[0].amount_paise) &&
          canTransitionOrderStatus(totals.rows[0].status, 'REFUNDED')
        ) {
          await client.query("UPDATE payment_orders SET status = 'REFUNDED', updated_at = NOW() WHERE id = $1", [
            refund.orderId,
          ]);
        }
      }

      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, $2, $3, $4, 'refunds', $5, $6::jsonb, $7)`,
        [
          refund.cscId,
          input.actorUserId,
          input.actorRole,
          `REFUND_${input.status}`,
          refund.id,
          JSON.stringify({providerRefundRef: refund.providerRefundRef}),
          input.ipAddress,
        ]
      );
      return refund;
    });
  }

  public async listRefundsForCentre(cscId: string) {
    const res = await this.pool.query('SELECT * FROM refunds WHERE csc_id = $1 ORDER BY created_at DESC LIMIT 200', [
      cscId,
    ]);
    return res.rows.map(mapRefund);
  }

  public async listAllRefunds() {
    const res = await this.pool.query(
      `SELECT r.*, o.order_number, c.csc_code, c.centre_name
       FROM refunds r
       JOIN payment_orders o ON o.id = r.order_id
       JOIN csc_centres c ON c.id = r.csc_id
       ORDER BY r.created_at DESC
       LIMIT 200`
    );
    return res.rows.map((r) => ({
      ...mapRefund(r),
      orderNumber: String(r.order_number),
      cscCode: String(r.csc_code),
      centreName: String(r.centre_name),
    }));
  }

  public async getCentreMetrics(cscId: string): Promise<DashboardMetrics> {
    const res = await this.pool.query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::int AS today_transactions,
         COALESCE(SUM(amount_paise) FILTER (WHERE status = 'PAID'), 0)::bigint AS total_collections_paise,
         COALESCE(SUM(amount_paise) FILTER (WHERE status = 'PAID' AND paid_at::date = CURRENT_DATE), 0)::bigint AS today_collections_paise,
         COUNT(*) FILTER (WHERE status IN ('CREATED', 'PENDING'))::int AS pending_count,
         COUNT(*) FILTER (WHERE status = 'PROCESSING')::int AS processing_count,
         COUNT(*) FILTER (WHERE status = 'PAID')::int AS paid_count,
         COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_count,
         COUNT(*) FILTER (WHERE status = 'EXPIRED')::int AS expired_count,
         COUNT(*) FILTER (WHERE status = 'MANUAL_REVIEW')::int AS manual_review_count,
         COUNT(*) FILTER (WHERE status = 'REFUNDED')::int AS refunded_count
       FROM payment_orders WHERE csc_id = $1`,
      [cscId]
    );
    const rfRes = await this.pool.query(
      "SELECT COALESCE(SUM(refund_amount_paise), 0)::bigint AS refunded_amount_paise FROM refunds WHERE csc_id = $1 AND status = 'COMPLETED'",
      [cscId]
    );
    const r = res.rows[0];
    return {
      totalOrders: Number(r.total_orders),
      todayTransactions: Number(r.today_transactions),
      totalCollectionsPaise: Number(r.total_collections_paise),
      todayCollectionsPaise: Number(r.today_collections_paise),
      pendingCount: Number(r.pending_count),
      processingCount: Number(r.processing_count),
      paidCount: Number(r.paid_count),
      failedCount: Number(r.failed_count),
      expiredCount: Number(r.expired_count),
      manualReviewCount: Number(r.manual_review_count),
      refundedCount: Number(r.refunded_count),
      refundedAmountPaise: Number(rfRes.rows[0].refunded_amount_paise),
    };
  }

  public async getAdminOverview(): Promise<AdminOverviewMetrics> {
    const oRes = await this.pool.query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::int AS today_transactions,
         COALESCE(SUM(amount_paise) FILTER (WHERE status = 'PAID'), 0)::bigint AS total_collections_paise,
         COALESCE(SUM(amount_paise) FILTER (WHERE status = 'PAID' AND paid_at::date = CURRENT_DATE), 0)::bigint AS today_collections_paise,
         COUNT(*) FILTER (WHERE status IN ('CREATED', 'PENDING'))::int AS pending_count,
         COUNT(*) FILTER (WHERE status = 'PROCESSING')::int AS processing_count,
         COUNT(*) FILTER (WHERE status = 'PAID')::int AS paid_count,
         COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_count,
         COUNT(*) FILTER (WHERE status = 'EXPIRED')::int AS expired_count,
         COUNT(*) FILTER (WHERE status = 'MANUAL_REVIEW')::int AS manual_review_count,
         COUNT(*) FILTER (WHERE status = 'REFUNDED')::int AS refunded_count
       FROM payment_orders`
    );
    const cRes = await this.pool.query(
      `SELECT
         COUNT(*)::int AS total_centres,
         COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_centres,
         COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending_centres,
         COUNT(*) FILTER (WHERE status = 'SUSPENDED')::int AS suspended_centres
       FROM csc_centres`
    );
    const rfRes = await this.pool.query(
      "SELECT COALESCE(SUM(refund_amount_paise), 0)::bigint AS refunded_amount_paise FROM refunds WHERE status = 'COMPLETED'"
    );
    const r = oRes.rows[0];
    const c = cRes.rows[0];
    return {
      totalOrders: Number(r.total_orders),
      todayTransactions: Number(r.today_transactions),
      totalCollectionsPaise: Number(r.total_collections_paise),
      todayCollectionsPaise: Number(r.today_collections_paise),
      pendingCount: Number(r.pending_count),
      processingCount: Number(r.processing_count),
      paidCount: Number(r.paid_count),
      failedCount: Number(r.failed_count),
      expiredCount: Number(r.expired_count),
      manualReviewCount: Number(r.manual_review_count),
      refundedCount: Number(r.refunded_count),
      refundedAmountPaise: Number(rfRes.rows[0].refunded_amount_paise),
      totalCentres: Number(c.total_centres),
      activeCentres: Number(c.active_centres),
      pendingCentres: Number(c.pending_centres),
      suspendedCentres: Number(c.suspended_centres),
    };
  }

  public async listAllCentres() {
    const res = await this.pool.query(
      `SELECT c.*,
              COALESCE(u.upi_id, '') AS upi_id,
              COALESCE(u.status, 'DRAFT') AS upi_status,
              COUNT(o.id)::int AS order_count,
              COALESCE(SUM(o.amount_paise) FILTER (WHERE o.status = 'PAID'), 0)::bigint AS paid_paise
       FROM csc_centres c
       LEFT JOIN csc_upi_configurations u ON u.csc_id = c.id
       LEFT JOIN payment_orders o ON o.csc_id = c.id
       GROUP BY c.id, u.upi_id, u.status
       ORDER BY c.created_at DESC`
    );
    return res.rows.map((r) => ({
      ...mapCentre(r),
      upiId: String(r.upi_id || ''),
      upiStatus: String(r.upi_status || 'DRAFT'),
      orderCount: Number(r.order_count),
      paidPaise: Number(r.paid_paise),
    }));
  }

  public async updateCentreStatusAdmin(input: {
    cscId: string;
    status: CentreStatus;
    reason: string;
    adminUserId: string;
    ipAddress: string;
  }) {
    return this.withTx(async (client) => {
      const prevRes = await client.query('SELECT status FROM csc_centres WHERE id = $1 FOR UPDATE', [input.cscId]);
      if (prevRes.rowCount === 0) throw createUpiError(404, 'CENTRE_NOT_FOUND', 'CSC centre not found.');
      const previousStatus = String(prevRes.rows[0].status);

      const res = await client.query(
        'UPDATE csc_centres SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING *',
        [input.cscId, input.status]
      );
      if (input.status === 'SUSPENDED') {
        await client.query(
          'UPDATE user_sessions SET revoked_at = NOW() WHERE csc_id = $1 AND revoked_at IS NULL',
          [input.cscId]
        );
      }
      await client.query(
        `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
         VALUES ($1, $2, 'SUPER_ADMIN', $3, 'csc_centres', $1, $4::jsonb, $5)`,
        [
          input.cscId,
          input.adminUserId,
          `CENTRE_STATUS_${input.status}`,
          JSON.stringify({previousStatus, newStatus: input.status, reason: input.reason}),
          input.ipAddress,
        ]
      );
      return mapCentre(res.rows[0]);
    });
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
    await this.pool.query(
      `INSERT INTO audit_logs (csc_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata_json, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
      [
        entry.cscId,
        entry.actorUserId,
        entry.actorRole,
        entry.action,
        entry.entityType,
        entry.entityId,
        JSON.stringify(redactSensitive(entry.metadata || {})),
        entry.ipAddress,
      ]
    );
  }

  public async listAuditLogs(filters?: {cscId?: string | null; limit?: number}): Promise<AuditLogRecord[]> {
    const limit = Math.min(200, Math.max(1, filters?.limit || 100));
    const res =
      filters?.cscId === undefined
        ? await this.pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1', [limit])
        : filters.cscId === null
          ? await this.pool.query('SELECT * FROM audit_logs WHERE csc_id IS NULL ORDER BY created_at DESC LIMIT $1', [
              limit,
            ])
          : await this.pool.query(
              'SELECT * FROM audit_logs WHERE csc_id = $1 ORDER BY created_at DESC LIMIT $2',
              [filters.cscId, limit]
            );
    return res.rows.map((r) => ({
      id: String(r.id),
      cscId: r.csc_id ? String(r.csc_id) : null,
      actorUserId: r.actor_user_id ? String(r.actor_user_id) : null,
      actorRole: String(r.actor_role),
      action: String(r.action),
      entityType: String(r.entity_type),
      entityId: String(r.entity_id || ''),
      metadataJson: (r.metadata_json as Record<string, unknown>) || {},
      ipAddress: String(r.ip_address || ''),
      createdAt: toIso(r.created_at),
    }));
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}
