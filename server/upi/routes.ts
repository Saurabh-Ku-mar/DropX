import crypto from 'node:crypto';
import express from 'express';
import {
  buildStaticUpiUri,
  createUpiError,
  sanitizeCsvCell,
  sanitizeOrderForCustomer,
  toPublicUser,
  verifyOpaqueToken,
  type AuthenticatedPrincipal,
  type PaymentOrderStatus,
  type UpiRepositoryError,
} from './types.ts';
import type {UpiRepository} from './repository.ts';
import {getTestWebhookSecret, ProviderRegistry} from './providers.ts';
import {
  adminCentreStatusSchema,
  adminSetupSchema,
  calculateAuthoritativeAmountPaise,
  changePasswordSchema,
  createOrderSchema,
  createRefundSchema,
  CSC_SERVICE_CATALOG,
  loginSchema,
  manualDecisionSchema,
  registerCentreSchema,
  submitUtrSchema,
  testSimulateSchema,
  updateProfileSchema,
  updateRefundStatusSchema,
  upiConfigSchema,
} from './validators.ts';

declare global {
  namespace Express {
    interface Request {
      upiPrincipal?: AuthenticatedPrincipal;
    }
  }
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function getBearerToken(req: express.Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

function isAllowedCorsOrigin(origin: string | undefined, req: express.Request): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname;
    const reqHost =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim()?.split(':')[0] ||
      req.hostname;
    if (host === reqHost) return true;
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return true;
    if (
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return true;
    }
    if (host === 'dropx-six.vercel.app') return true;
    const appUrl = process.env.APP_URL || process.env.VITE_APP_URL;
    if (appUrl) {
      try {
        if (new URL(appUrl).origin === origin) return true;
      } catch {
        // Ignore invalid env URL
      }
    }
    const extra = process.env.CSC_ALLOWED_ORIGINS || '';
    if (extra) {
      const list = extra
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.includes(origin)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

class SlidingRateLimiter {
  private buckets = new Map<string, {count: number; resetAt: number}>();
  constructor(private maxRequests: number, private windowMs: number) {}

  public check(key: string): boolean {
    const now = Date.now();
    const cur = this.buckets.get(key);
    if (!cur || now >= cur.resetAt) {
      this.buckets.set(key, {count: 1, resetAt: now + this.windowMs});
      return true;
    }
    if (cur.count >= this.maxRequests) return false;
    cur.count += 1;
    return true;
  }
}

function sendRouteError(res: express.Response, err: unknown): void {
  const typed = err as Partial<UpiRepositoryError>;
  if (
    typed &&
    typeof typed.statusCode === 'number' &&
    ((typed.statusCode >= 400 && typed.statusCode < 500) || typed.statusCode === 503)
  ) {
    res.status(typed.statusCode).json({
      error: typed.message || 'Request failed.',
      code: typed.code || 'REQUEST_ERROR',
    });
    return;
  }
  console.error('[DropX UPI] Internal error:', err instanceof Error ? err.message : err);
  res.status(500).json({error: 'An unexpected server error occurred. Please try again.'});
}

function parseZodError(res: express.Response, err: {issues?: Array<{path: PropertyKey[]; message: string}>}): void {
  const first = err.issues?.[0];
  res.status(400).json({
    error: first ? first.message : 'Invalid request payload.',
    field: first?.path?.map(String).join('.') || undefined,
  });
}

const VALID_ORDER_STATUSES = new Set<PaymentOrderStatus>([
  'CREATED',
  'PENDING',
  'PROCESSING',
  'PAID',
  'FAILED',
  'EXPIRED',
  'MANUAL_REVIEW',
  'REFUNDED',
]);

export function registerUpiRoutes(
  app: express.Express,
  repo: UpiRepository,
  registry: ProviderRegistry
): void {
  const authLimiter = new SlidingRateLimiter(20, 15 * 60_000);
  const orderLimiter = new SlidingRateLimiter(40, 10 * 60_000);
  const webhookLimiter = new SlidingRateLimiter(120, 60_000);

  // Scoped CORS & security headers strictly for /api/upi
  app.use('/api/upi', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    if (origin && isAllowedCorsOrigin(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Order-Status-Token, X-Requested-With, Idempotency-Key'
      );
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Separate Role-Based Auth Guards
  const requireCscOperator: express.RequestHandler = async (req, res, next) => {
    try {
      const token = getBearerToken(req);
      const principal = await repo.resolveSession(token);
      if (!principal || principal.user.role !== 'CSC_OPERATOR' || !principal.user.cscId) {
        res.status(401).json({error: 'CSC operator authentication required.'});
        return;
      }
      req.upiPrincipal = principal;
      next();
    } catch (err) {
      sendRouteError(res, err);
    }
  };

  const requireSuperAdmin: express.RequestHandler = async (req, res, next) => {
    try {
      const token = getBearerToken(req);
      const principal = await repo.resolveSession(token);
      if (!principal || principal.user.role !== 'SUPER_ADMIN') {
        res.status(401).json({error: 'Super-admin authentication required.'});
        return;
      }
      req.upiPrincipal = principal;
      next();
    } catch (err) {
      sendRouteError(res, err);
    }
  };

  // ---- 1. Public Status, Catalog & Centre Directory ----
  app.get('/api/upi/status', async (_req, res) => {
    try {
      const active = registry.getActiveAdapter();
      res.json({
        service: 'dropx-upi',
        storageMode: repo.storageMode,
        paymentMode: active.mode,
        testMode: active.mode === 'TEST',
        activeProvider: active.providerKey,
        providers: registry.listProviderStatuses(),
        serviceCatalog: Object.entries(CSC_SERVICE_CATALOG).map(([key, val]) => ({
          key,
          label: val.labelEn,
          ...val,
          baseInr: val.basePaise / 100,
        })),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/upi/centres/public', async (_req, res) => {
    try {
      const centres = await repo.listPublicCentres();
      res.json({centres});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // ---- 2. CSC Multi-Tenant Registration & Auth ----
  app.post('/api/upi/auth/register', express.json({limit: '16kb'}), async (req, res) => {
    const ip = getClientIp(req);
    if (!authLimiter.check(`reg:${ip}`)) {
      res.status(429).json({error: 'Too many registration attempts. Please try again later.'});
      return;
    }
    const parsed = registerCentreSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const {centre, user, upiConfig: initialConfig} = await repo.registerCentre({
        ...parsed.data,
        ipAddress: ip,
      });
      let upiConfig = initialConfig;
      if (parsed.data.upiId && parsed.data.upiId.trim()) {
        upiConfig = await repo.upsertUpiConfig(
          centre.id,
          user.id,
          {
            upiId: parsed.data.upiId.trim(),
            merchantDisplayName: centre.centreName,
            bankDisplayLabel: '',
            qrMode: 'STATIC_UPI',
            paymentInstructions: '',
            status: 'ACTIVE',
          },
          ip
        );
      }
      const session = await repo.createSession(user);
      res.status(201).json({
        token: session.rawToken,
        expiresAt: session.expiresAt,
        user: toPublicUser(user),
        centre,
        upiConfig,
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/upi/auth/login', express.json({limit: '8kb'}), async (req, res) => {
    const ip = getClientIp(req);
    if (!authLimiter.check(`login:${ip}`)) {
      res.status(429).json({error: 'Too many login attempts. Please wait 15 minutes.'});
      return;
    }
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const result = await repo.authenticateUser(
        parsed.data.identifier,
        parsed.data.password,
        'CSC_OPERATOR'
      );
      if (!result) {
        res.status(401).json({error: 'Invalid username/email or password.'});
        return;
      }
      const session = await repo.createSession(result.user);
      res.json({
        token: session.rawToken,
        expiresAt: session.expiresAt,
        user: toPublicUser(result.user),
        centre: result.centre,
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/upi/auth/logout', async (req, res) => {
    try {
      await repo.revokeSession(getBearerToken(req));
      res.json({ok: true});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/upi/auth/me', requireCscOperator, async (req, res) => {
    try {
      const p = req.upiPrincipal!;
      const upiConfig = await repo.getUpiConfig(p.user.cscId!);
      res.json({user: p.user, centre: p.centre, upiConfig});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.patch('/api/upi/profile', requireCscOperator, express.json({limit: '12kb'}), async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const p = req.upiPrincipal!;
      const updated = await repo.updateCentreProfile(
        p.user.cscId!,
        p.user.id,
        parsed.data,
        getClientIp(req)
      );
      res.json({centre: updated});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/upi/auth/change-password', requireCscOperator, express.json({limit: '8kb'}), async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const p = req.upiPrincipal!;
      await repo.changePassword(
        p.user.id,
        parsed.data.currentPassword,
        parsed.data.newPassword,
        getClientIp(req)
      );
      res.json({ok: true});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // ---- 3. Individual Tenant UPI Configuration ----
  app.get('/api/upi/config', requireCscOperator, async (req, res) => {
    try {
      const cfg = await repo.getUpiConfig(req.upiPrincipal!.user.cscId!);
      res.json({upiConfig: cfg});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.put('/api/upi/config', requireCscOperator, express.json({limit: '12kb'}), async (req, res) => {
    const parsed = upiConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const p = req.upiPrincipal!;
      const updated = await repo.upsertUpiConfig(
        p.user.cscId!,
        p.user.id,
        parsed.data,
        getClientIp(req)
      );
      res.json({upiConfig: updated});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // ---- 4. Customer Payment Orders & QR Session Creation ----
  app.post('/api/upi/orders', express.json({limit: '16kb'}), async (req, res) => {
    const ip = getClientIp(req);
    if (!orderLimiter.check(`ord:${ip}`)) {
      res.status(429).json({error: 'Too many payment orders created. Please wait a few minutes.'});
      return;
    }
    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const idempotencyFromHeader =
      typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : '';
    const parsed = createOrderSchema.safeParse({
      ...bodyObj,
      idempotencyKey: bodyObj.idempotencyKey || idempotencyFromHeader,
    });
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }

    try {
      const centre = await repo.getCentreByCode(parsed.data.cscCode);
      if (!centre || centre.status !== 'ACTIVE') {
        throw createUpiError(404, 'CENTRE_NOT_FOUND', 'Active CSC centre not found for this code.');
      }

      const upiConfig = await repo.getUpiConfig(centre.id);
      const activeAdapter = registry.getActiveAdapter();

      if (activeAdapter.mode === 'LIVE' && !activeAdapter.isConfigured()) {
        throw createUpiError(
          503,
          'PROVIDER_NOT_CONFIGURED',
          `${activeAdapter.displayName} is not configured on this server yet. Switch to TEST MODE or configure merchant credentials.`
        );
      }

      if (activeAdapter.mode === 'LIVE' && (!upiConfig || !upiConfig.upiId || upiConfig.status !== 'ACTIVE')) {
        throw createUpiError(409, 'UPI_NOT_CONFIGURED', 'This CSC centre has not activated its UPI configuration yet.');
      }

      const amountPaise = calculateAuthoritativeAmountPaise({
        serviceType: parsed.data.serviceType,
        quantity: parsed.data.quantity,
        amountInr: parsed.data.amountInr,
      });

      const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
      const {order, rawStatusToken, duplicate} = await repo.createOrder({
        cscId: centre.id,
        idempotencyKey: parsed.data.idempotencyKey,
        printJobRef: parsed.data.printJobRef || null,
        serviceType: parsed.data.serviceType,
        serviceDescription: parsed.data.serviceDescription,
        customerName: parsed.data.customerName,
        customerMobile: parsed.data.customerMobile,
        amountPaise,
        providerKey: activeAdapter.providerKey,
        expiresAt,
      });

      if (duplicate) {
        res.status(200).json({
          duplicate: true,
          testMode: activeAdapter.mode === 'TEST',
          order: sanitizeOrderForCustomer(order),
          centre: {
            cscCode: centre.cscCode,
            centreName: centre.centreName,
            upiId: upiConfig?.upiId || '',
            merchantDisplayName: upiConfig?.merchantDisplayName || centre.centreName,
            paymentInstructions: upiConfig?.paymentInstructions || '',
            upiVerified: Boolean(upiConfig?.isVerified),
          },
        });
        return;
      }

      // Generate QR via active adapter (provider dynamic QR or static UPI fallback)
      let attached = order;
      if (upiConfig?.qrMode === 'STATIC_UPI' && upiConfig.upiId && activeAdapter.mode === 'TEST') {
        const staticUri = buildStaticUpiUri({
          upiId: upiConfig.upiId,
          merchantDisplayName: upiConfig.merchantDisplayName || centre.centreName,
          amountPaise: order.amountPaise,
          orderNumber: order.orderNumber,
        });
        attached = await repo.attachProviderOrder(order.id, `static_${order.orderNumber}`, staticUri);
      } else {
        const provOrder = await activeAdapter.createOrder({
          order,
          upiId: upiConfig?.upiId || '',
          merchantDisplayName: upiConfig?.merchantDisplayName || centre.centreName,
        });
        attached = await repo.attachProviderOrder(order.id, provOrder.providerOrderId, provOrder.qrPayload);
      }

      await repo.recordAudit({
        cscId: centre.id,
        actorUserId: null,
        actorRole: 'CUSTOMER',
        action: 'ORDER_CREATED',
        entityType: 'payment_orders',
        entityId: attached.id,
        metadata: {
          orderNumber: attached.orderNumber,
          amountPaise: attached.amountPaise,
          providerKey: attached.providerKey,
          serviceType: attached.serviceType,
        },
        ipAddress: ip,
      });

      res.status(201).json({
        duplicate: false,
        testMode: activeAdapter.mode === 'TEST',
        statusToken: rawStatusToken,
        order: sanitizeOrderForCustomer(attached),
        centre: {
          cscCode: centre.cscCode,
          centreName: centre.centreName,
          upiId: upiConfig?.upiId || '',
          merchantDisplayName: upiConfig?.merchantDisplayName || centre.centreName,
          bankDisplayLabel: upiConfig?.bankDisplayLabel || '',
          paymentInstructions: upiConfig?.paymentInstructions || '',
          upiVerified: Boolean(upiConfig?.isVerified),
          qrMode: upiConfig?.qrMode || 'STATIC_UPI',
        },
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Public/token-verified order status check
  app.get('/api/upi/orders/:orderNumber/status', async (req, res) => {
    try {
      const order = await repo.getOrderByNumber(req.params.orderNumber);
      if (!order) {
        res.status(404).json({error: 'Order not found.'});
        return;
      }
      const statusToken =
        typeof req.headers['x-order-status-token'] === 'string'
          ? req.headers['x-order-status-token']
          : '';
      const bearerPrincipal = await repo.resolveSession(getBearerToken(req));
      const isAuthorizedOwner =
        verifyOpaqueToken(statusToken, order.statusTokenHash) ||
        bearerPrincipal?.user.role === 'SUPER_ADMIN' ||
        (bearerPrincipal?.user.role === 'CSC_OPERATOR' &&
          bearerPrincipal.user.cscId === order.cscId);

      const centre = await repo.getCentreById(order.cscId);
      const upiConfig = await repo.getUpiConfig(order.cscId);

      if (!isAuthorizedOwner) {
        // Minimal safe non-PII status response
        res.json({
          fullAccess: false,
          testMode: order.providerKey === 'test_mode',
          order: {
            orderNumber: order.orderNumber,
            amountInr: Number((order.amountPaise / 100).toFixed(2)),
            currency: order.currency,
            status: order.status,
            verificationMode: order.verificationMode,
            paidAt: order.paidAt,
            updatedAt: order.updatedAt,
          },
          centreName: centre?.centreName || '',
        });
        return;
      }

      const logs = await repo.listManualLogsForCentre(order.cscId, order.id);
      res.json({
        fullAccess: true,
        testMode: order.providerKey === 'test_mode',
        order: sanitizeOrderForCustomer(order),
        centre: {
          cscCode: centre?.cscCode || '',
          centreName: centre?.centreName || '',
          upiId: upiConfig?.upiId || '',
          merchantDisplayName: upiConfig?.merchantDisplayName || centre?.centreName || '',
          paymentInstructions: upiConfig?.paymentInstructions || '',
          upiVerified: Boolean(upiConfig?.isVerified),
        },
        manualLogs: logs.map((l) => ({
          id: l.id,
          submittedUtr: l.submittedUtr,
          decision: l.decision,
          reason: l.reason,
          duplicateUtrDetected: l.duplicateUtrDetected,
          decidedAt: l.decidedAt,
          createdAt: l.createdAt,
        })),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Customer submits UTR/reference -> moves order to MANUAL_REVIEW (never auto-paid!)
  app.post('/api/upi/orders/:orderNumber/utr', express.json({limit: '8kb'}), async (req, res) => {
    const parsed = submitUtrSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const order = await repo.getOrderByNumber(req.params.orderNumber);
      if (!order) {
        res.status(404).json({error: 'Order not found.'});
        return;
      }
      const statusToken =
        typeof req.headers['x-order-status-token'] === 'string'
          ? req.headers['x-order-status-token']
          : '';
      if (!verifyOpaqueToken(statusToken, order.statusTokenHash)) {
        res.status(403).json({error: 'Valid order status token is required to submit a reference.'});
        return;
      }
      const result = await repo.submitCustomerUtr({
        orderId: order.id,
        utrReference: parsed.data.utrReference,
        notes: parsed.data.notes,
        ipAddress: getClientIp(req),
      });
      res.status(200).json({
        order: sanitizeOrderForCustomer(result.order),
        duplicateUtrDetected: result.duplicateUtrDetected,
        message: 'Reference submitted for manual operator verification against bank statement.',
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Explicit TEST MODE payment simulation (strictly disabled when live provider is active)
  app.post('/api/upi/orders/:orderNumber/test-simulate', express.json({limit: '8kb'}), async (req, res) => {
    if (!registry.isTestModeActive()) {
      res.status(403).json({error: 'Test simulation endpoint is disabled in live payment mode.'});
      return;
    }
    const parsed = testSimulateSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const order = await repo.getOrderByNumber(req.params.orderNumber);
      if (!order || order.providerKey !== 'test_mode') {
        res.status(404).json({error: 'TEST MODE order not found.'});
        return;
      }
      const statusToken =
        typeof req.headers['x-order-status-token'] === 'string'
          ? req.headers['x-order-status-token']
          : '';
      if (!verifyOpaqueToken(statusToken, order.statusTokenHash)) {
        res.status(403).json({error: 'Valid order status token required.'});
        return;
      }

      const eventPayload = {
        eventId: `test_evt_${crypto.randomUUID()}`,
        orderNumber: order.orderNumber,
        providerOrderId: order.providerOrderId || undefined,
        providerTransactionId: `test_tx_${crypto.randomBytes(4).toString('hex')}`,
        utrReference: parsed.data.utrReference || `TESTUTR${crypto.randomInt(10000000, 99999999)}`,
        amountPaise: order.amountPaise,
        currency: 'INR',
        status: parsed.data.outcome,
      };
      const rawBody = Buffer.from(JSON.stringify(eventPayload), 'utf-8');
      const sig = crypto.createHmac('sha256', getTestWebhookSecret()).update(rawBody).digest('hex');
      const testAdapter = registry.get('test_mode')!;
      const verified = testAdapter.verifyWebhookSignature(rawBody, {'x-dropx-webhook-signature': sig});

      const outcome = await repo.processWebhookEvent({
        providerKey: 'test_mode',
        eventId: eventPayload.eventId,
        signatureValid: verified,
        orderId: order.id,
        providerOrderId: eventPayload.providerOrderId,
        orderNumber: eventPayload.orderNumber,
        providerTransactionId: eventPayload.providerTransactionId,
        utrReference: eventPayload.utrReference,
        amountPaise: eventPayload.amountPaise,
        currency: 'INR',
        status: parsed.data.outcome,
        verificationMode: 'TEST_SIMULATED',
        source: 'TEST_MODE',
        sanitizedPayload: {...eventPayload, note: 'Explicit TEST MODE simulation — no real money moved.'},
        failureReason: parsed.data.outcome === 'FAILED' ? 'Simulated failure in TEST MODE.' : '',
        ipAddress: getClientIp(req),
      });

      res.json({
        testMode: true,
        duplicate: outcome.duplicate,
        order: outcome.order ? sanitizeOrderForCustomer(outcome.order) : null,
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // ---- 5. Raw-Body Signature-Verified Webhook Endpoint ----
  app.post(
    '/api/upi/webhooks/:providerKey',
    express.raw({type: 'application/json', limit: '256kb'}),
    async (req, res) => {
      const ip = getClientIp(req);
      if (!webhookLimiter.check(`wh:${ip}`)) {
        res.status(429).json({error: 'Webhook rate limit exceeded.'});
        return;
      }
      const providerKey = String(req.params.providerKey || '').toLowerCase();
      const adapter = registry.get(providerKey);
      if (!adapter) {
        res.status(404).json({error: 'Unknown payment provider.'});
        return;
      }

      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));

      const signatureValid = adapter.verifyWebhookSignature(rawBody, req.headers);
      if (!signatureValid) {
        await repo.processWebhookEvent({
          providerKey,
          eventId: `rejected_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 24)}`,
          signatureValid: false,
          orderId: null,
          status: 'FAILED',
          verificationMode: 'NONE',
          source: 'WEBHOOK',
          sanitizedPayload: {reason: 'Signature verification failed'},
          failureReason: 'Invalid webhook signature.',
          ipAddress: ip,
        });
        res.status(401).json({error: 'Invalid webhook signature.'});
        return;
      }

      try {
        const event = adapter.parseWebhookPayload(rawBody);
        if (!event.eventId) {
          res.status(400).json({error: 'Webhook eventId is required.'});
          return;
        }
        const outcome = await repo.processWebhookEvent({
          providerKey,
          eventId: event.eventId,
          signatureValid: true,
          orderId: null,
          providerOrderId: event.providerOrderId,
          orderNumber: event.orderNumber,
          providerTransactionId: event.providerTransactionId,
          utrReference: event.utrReference,
          cscCode: event.cscCode,
          amountPaise: event.amountPaise,
          currency: event.currency,
          status: event.status,
          verificationMode: adapter.mode === 'TEST' ? 'TEST_SIMULATED' : 'AUTO_PROVIDER',
          source: adapter.mode === 'TEST' ? 'TEST_MODE' : 'WEBHOOK',
          sanitizedPayload: event.sanitizedPayload,
          ipAddress: ip,
        });

        const statusCode =
          outcome.webhook.processingStatus === 'REJECTED' ? 400 : 200;
        res.status(statusCode).json({
          status: outcome.webhook.processingStatus,
          duplicate: outcome.duplicate,
          reason: outcome.webhook.failureReason || undefined,
          orderNumber: outcome.order?.orderNumber,
          orderStatus: outcome.order?.status,
        });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // ---- 6. Tenant-Scoped CSC Operator Dashboard, Manual Review, Reports & Refunds ----
  app.get('/api/upi/dashboard/overview', requireCscOperator, async (req, res) => {
    try {
      const cscId = req.upiPrincipal!.user.cscId!;
      const [metrics, centre, upiConfig, orders, transactions, manualLogs, refunds] =
        await Promise.all([
          repo.getCentreMetrics(cscId),
          repo.getCentreById(cscId),
          repo.getUpiConfig(cscId),
          repo.listOrdersForCentre(cscId, {limit: 100}),
          repo.listTransactionsForCentre(cscId),
          repo.listManualLogsForCentre(cscId),
          repo.listRefundsForCentre(cscId),
        ]);
      res.json({
        storageMode: repo.storageMode,
        testMode: registry.isTestModeActive(),
        metrics,
        centre,
        upiConfig,
        orders: orders.map(sanitizeOrderForCustomer),
        transactions,
        manualLogs,
        refunds,
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/upi/dashboard/orders', requireCscOperator, async (req, res) => {
    try {
      const cscId = req.upiPrincipal!.user.cscId!;
      const rawStatus = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
      const status = VALID_ORDER_STATUSES.has(rawStatus as PaymentOrderStatus)
        ? (rawStatus as PaymentOrderStatus)
        : undefined;
      const orders = await repo.listOrdersForCentre(cscId, {
        status,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        fromDate:
          typeof req.query.fromDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.fromDate)
            ? req.query.fromDate
            : undefined,
        toDate:
          typeof req.query.toDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.toDate)
            ? req.query.toDate
            : undefined,
      });
      res.json({orders: orders.map(sanitizeOrderForCustomer)});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post(
    '/api/upi/dashboard/orders/:orderId/manual-decision',
    requireCscOperator,
    express.json({limit: '12kb'}),
    async (req, res) => {
      const parsed = manualDecisionSchema.safeParse(req.body);
      if (!parsed.success) {
        parseZodError(res, parsed.error);
        return;
      }
      try {
        const p = req.upiPrincipal!;
        const result = await repo.decideManualReview({
          cscId: p.user.cscId!,
          orderId: req.params.orderId,
          operatorUserId: p.user.id,
          operatorRole: 'CSC_OPERATOR',
          decision: parsed.data.decision,
          reason: parsed.data.reason,
          notes: parsed.data.notes,
          utrReference: parsed.data.utrReference,
          confirmDuplicateOverride: parsed.data.confirmDuplicateOverride,
          ipAddress: getClientIp(req),
        });
        res.json({
          order: sanitizeOrderForCustomer(result.order),
          log: result.log,
          transaction: result.transaction,
        });
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  app.get('/api/upi/dashboard/reports/csv', requireCscOperator, async (req, res) => {
    try {
      const cscId = req.upiPrincipal!.user.cscId!;
      const fromDate =
        typeof req.query.fromDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.fromDate)
          ? req.query.fromDate
          : undefined;
      const toDate =
        typeof req.query.toDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.toDate)
          ? req.query.toDate
          : undefined;
      const orders = await repo.listOrdersForCentre(cscId, {fromDate, toDate, limit: 500});
      const txs = await repo.listTransactionsForCentre(cscId);
      const txByOrder = new Map(txs.map((t) => [t.orderId, t]));
      const header = [
        'Order Number',
        'Created At',
        'Service',
        'Customer',
        'Amount (INR)',
        'Status',
        'Verification Mode',
        'Provider',
        'UTR Reference',
        'Paid At',
      ].map(sanitizeCsvCell);
      const lines = [header.join(',')];
      for (const o of orders) {
        const tx = txByOrder.get(o.id);
        lines.push(
          [
            o.orderNumber,
            o.createdAt,
            o.serviceType,
            o.customerName,
            (o.amountPaise / 100).toFixed(2),
            o.status,
            o.verificationMode,
            o.providerKey,
            tx?.utrReference || '',
            o.paidAt || '',
          ]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="dropx-upi-report.csv"');
      res.send(lines.join('\r\n'));
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/upi/dashboard/refunds', requireCscOperator, express.json({limit: '12kb'}), async (req, res) => {
    const parsed = createRefundSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const p = req.upiPrincipal!;
      const refund = await repo.createRefundRequest({
        cscId: p.user.cscId!,
        orderId: parsed.data.orderId,
        refundAmountPaise: Math.round(parsed.data.refundAmountInr * 100),
        reason: parsed.data.reason,
        refundMode: parsed.data.refundMode,
        requestedByUserId: p.user.id,
        actorRole: 'CSC_OPERATOR',
        ipAddress: getClientIp(req),
      });
      res.status(201).json({refund});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.patch(
    '/api/upi/dashboard/refunds/:refundId',
    requireCscOperator,
    express.json({limit: '8kb'}),
    async (req, res) => {
      const parsed = updateRefundStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        parseZodError(res, parsed.error);
        return;
      }
      try {
        const p = req.upiPrincipal!;
        const refund = await repo.updateRefundStatus({
          refundId: req.params.refundId,
          cscId: p.user.cscId!,
          status: parsed.data.status,
          providerRefundRef: parsed.data.providerRefundRef,
          actorUserId: p.user.id,
          actorRole: 'CSC_OPERATOR',
          ipAddress: getClientIp(req),
        });
        res.json({refund});
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );

  // ---- 7. Separate Super-Admin Authentication & Console API ----
  app.get('/api/upi/admin/auth-status', async (_req, res) => {
    try {
      const envSet = Boolean(process.env.UPI_ADMIN_PASSCODE?.trim());
      const hasAdmin = await repo.hasSuperAdmin();
      res.json({
        configured: envSet || hasAdmin,
        needsSetup: !envSet && !hasAdmin,
        source: envSet ? 'env' : hasAdmin ? 'database' : 'none',
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/upi/admin/setup', express.json({limit: '8kb'}), async (req, res) => {
    if (process.env.UPI_ADMIN_PASSCODE?.trim()) {
      res.status(400).json({error: 'Super-admin passcode is managed by UPI_ADMIN_PASSCODE env var.'});
      return;
    }
    const parsed = adminSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      const admin = await repo.setupInitialSuperAdmin({
        ...parsed.data,
        ipAddress: getClientIp(req),
      });
      const session = await repo.createSession(admin);
      res.status(201).json({
        token: session.rawToken,
        expiresAt: session.expiresAt,
        user: toPublicUser(admin),
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/upi/admin/login', express.json({limit: '8kb'}), async (req, res) => {
    const ip = getClientIp(req);
    if (!authLimiter.check(`admin-login:${ip}`)) {
      res.status(429).json({error: 'Too many admin login attempts. Wait 15 minutes.'});
      return;
    }
    const envPass = process.env.UPI_ADMIN_PASSCODE?.trim();
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      parseZodError(res, parsed.error);
      return;
    }
    try {
      // Optional env passcode override (creates/uses a dedicated env-backed superadmin record only when matched)
      if (envPass) {
        const a = crypto.createHash('sha256').update(parsed.data.password).digest();
        const b = crypto.createHash('sha256').update(envPass).digest();
        if (crypto.timingSafeEqual(a, b)) {
          let admin = (await repo.authenticateUser('superadmin', parsed.data.password, 'SUPER_ADMIN'))?.user;
          if (!admin && !(await repo.hasSuperAdmin())) {
            admin = await repo.setupInitialSuperAdmin({
              username: 'superadmin',
              email: 'admin@dropx.local',
              fullName: 'DropX Super Admin',
              password: envPass,
              ipAddress: ip,
            });
          }
          if (admin) {
            const session = await repo.createSession(admin);
            res.json({token: session.rawToken, expiresAt: session.expiresAt, user: toPublicUser(admin)});
            return;
          }
        }
      }

      const result = await repo.authenticateUser(
        parsed.data.identifier,
        parsed.data.password,
        'SUPER_ADMIN'
      );
      if (!result) {
        res.status(401).json({error: 'Invalid super-admin credentials.'});
        return;
      }
      const session = await repo.createSession(result.user);
      res.json({token: session.rawToken, expiresAt: session.expiresAt, user: toPublicUser(result.user)});
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.get('/api/upi/admin/overview', requireSuperAdmin, async (_req, res) => {
    try {
      const [metrics, centres, orders, reviewQueue, refunds, auditLogs] = await Promise.all([
        repo.getAdminOverview(),
        repo.listAllCentres(),
        repo.listAllOrders({limit: 100}),
        repo.listManualReviewQueueAdmin(),
        repo.listAllRefunds(),
        repo.listAuditLogs({limit: 100}),
      ]);
      res.json({
        storageMode: repo.storageMode,
        testMode: registry.isTestModeActive(),
        metrics,
        providers: registry.listProviderStatuses(),
        centres,
        orders: orders.map((o) => ({
          ...sanitizeOrderForCustomer(o),
          cscCode: o.cscCode,
          centreName: o.centreName,
        })),
        reviewQueue: reviewQueue.map((item) => ({
          order: sanitizeOrderForCustomer(item.order),
          cscCode: item.cscCode,
          centreName: item.centreName,
          latestLog: item.latestLog,
        })),
        refunds,
        auditLogs,
      });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.patch(
    '/api/upi/admin/centres/:cscId/status',
    requireSuperAdmin,
    express.json({limit: '8kb'}),
    async (req, res) => {
      const parsed = adminCentreStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        parseZodError(res, parsed.error);
        return;
      }
      try {
        const updated = await repo.updateCentreStatusAdmin({
          cscId: req.params.cscId,
          status: parsed.data.status,
          reason: parsed.data.reason,
          adminUserId: req.upiPrincipal!.user.id,
          ipAddress: getClientIp(req),
        });
        res.json({centre: updated});
      } catch (err) {
        sendRouteError(res, err);
      }
    }
  );
}
