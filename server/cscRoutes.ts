import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import express from 'express';
import {
  calculatePrintPrice,
  CscStore,
  detectLanAddresses,
  parsePageRangeCount,
  type ColorMode,
  type DuplexMode,
  type OrientationMode,
  type PaperSize,
  type PaymentStatus,
  type PrinterInfo,
  type PrintPriority,
  type PrintQuality,
  type ScaleMode,
} from './cscStore.ts';

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function getBearerToken(req: express.Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  const tok = header.slice('Bearer '.length).trim();
  return tok.length > 0 ? tok : undefined;
}

function isAllowedCorsOrigin(origin: string | undefined, req: express.Request): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname;
    const reqHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim()?.split(':')[0] || req.hostname;
    if (host === reqHost) return true;
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return true;
    if (host.startsWith('192.168.') || host.startsWith('10.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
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
      const list = extra.split(',').map((s) => s.trim()).filter(Boolean);
      if (list.includes(origin)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

function detectFileSignature(buf: Buffer): {valid: boolean; mimeType: string; ext: string} {
  if (buf.length < 4) return {valid: false, mimeType: '', ext: ''};
  // PDF: %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d) {
    return {valid: true, mimeType: 'application/pdf', ext: '.pdf'};
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {valid: true, mimeType: 'image/png', ext: '.png'};
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return {valid: true, mimeType: 'image/jpeg', ext: '.jpg'};
  }
  // WEBP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return {valid: true, mimeType: 'image/webp', ext: '.webp'};
  }
  return {valid: false, mimeType: '', ext: ''};
}

function sanitizeDisplayText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function buildSafeFilename(original: string, ext: string): string {
  const cleaned = sanitizeDisplayText(original, 120).replace(/[<>:"/\\|?*]/g, '_');
  if (!cleaned) return `document${ext}`;
  return cleaned;
}

function verifyCustomerToken(provided: string, expectedHex: string): boolean {
  if (!provided || !expectedHex) return false;
  const candidate = crypto.createHash('sha256').update(provided).digest();
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

const VALID_PAPER_SIZES = new Set<PaperSize>(['A4', 'A3', 'A5', 'Legal', 'Letter', 'Custom']);
const VALID_SCALE_MODES = new Set<ScaleMode>(['fit', 'actual']);
const VALID_PRINT_QUALITIES = new Set<PrintQuality>(['draft', 'normal', 'high']);
const VALID_COLORS = new Set<ColorMode>(['bw', 'color']);
const VALID_DUPLEX = new Set<DuplexMode>(['single', 'double']);
const VALID_ORIENT = new Set<OrientationMode>(['portrait', 'landscape']);
const VALID_PRIORITY = new Set<PrintPriority>(['normal', 'urgent']);
const VALID_PAY_STATUS = new Set<PaymentStatus>(['unpaid', 'pending_verification', 'paid', 'refunded']);

export function registerCscRoutes(app: express.Express, store: CscStore, port: number): void {
  const submitRateMap = new Map<string, {count: number; resetAt: number}>();

  // CORS + Private Network Access headers strictly for allowed origins (never wildcard with auth)
  app.use('/api/csc', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isAllowedCorsOrigin(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Customer-Token, X-Requested-With'
      );
      if (req.headers['access-control-request-private-network'] === 'true') {
        res.setHeader('Access-Control-Allow-Private-Network', 'true');
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Always noindex private/operational CSC endpoints
  app.use(['/api/csc', '/api/agent'], (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // ---- Middleware ----
  const requireOperator: express.RequestHandler = (req, res, next) => {
    const token = getBearerToken(req);
    if (!store.isValidOperatorToken(token)) {
      res.status(401).json({error: 'Operator authentication required.'});
      return;
    }
    next();
  };

  const requireAgent: express.RequestHandler = (req, res, next) => {
    const token = getBearerToken(req);
    if (!store.isValidAgentToken(token)) {
      res.status(401).json({error: 'Invalid or missing print agent token.'});
      return;
    }
    next();
  };

  // ---- Public Network & Config Endpoints ----
  app.get('/api/csc/network-info', (req, res) => {
    const interfaces = detectLanAddresses();
    const primary = interfaces[0];
    const reqProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const lanUrl = primary ? `http://${primary.address}:${port}` : `${reqProto}://${req.get('host') || `localhost:${port}`}`;
    res.json({
      reachable: true,
      service: 'dropx-csc',
      port,
      lanIp: primary?.address || '',
      lanUrl,
      interfaces,
      center: {
        centerName: store.getCenterConfig().centerName,
        address: store.getCenterConfig().address,
        contactPhone: store.getCenterConfig().contactPhone,
        upiId: store.getCenterConfig().upiId,
        upiPayeeName: store.getCenterConfig().upiPayeeName,
        autoPrintEnabled: store.getCenterConfig().autoPrintEnabled,
        maxUploadMb: store.getCenterConfig().maxUploadMb,
        retentionHours: store.getCenterConfig().retentionHours,
      },
      pricing: store.getPricing(),
      agent: (() => {
        const a = store.getAgentStatus();
        return {
          connected: a.connected,
          printers: a.printers.map((p) => ({name: p.name, isDefault: p.isDefault, status: p.status})),
          defaultPrinter: a.defaultPrinter,
          lastSeenAt: a.lastSeenAt,
        };
      })(),
      queuePaused: store.isQueuePaused(),
      timestamp: Date.now(),
    });
  });

  app.get('/api/csc/queue/summary', (_req, res) => {
    res.json(store.getPublicQueueSummary());
  });

  // Real-time Server-Sent Events stream for live token/queue updates
  app.get('/api/csc/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const write = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    write('hello', {ts: Date.now(), queue: store.getPublicQueueSummary()});
    const unsubscribe = store.subscribeEvents(write);
    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // ---- Customer Print Job Submission (base64 JSON payload for zero extra multipart deps) ----
  app.post('/api/csc/jobs', (req, res, next) => {
    const maxMb = Math.min(100, Math.max(1, store.getCenterConfig().maxUploadMb));
    const jsonLimitBytes = Math.ceil(maxMb * 1.45 * 1024 * 1024) + 64 * 1024;
    express.json({limit: jsonLimitBytes})(req, res, next);
  }, async (req, res) => {
    const ip = getClientIp(req);
    const now = Date.now();
    const rate = submitRateMap.get(ip);
    if (rate && now < rate.resetAt && rate.count >= 25) {
      res.status(429).json({error: 'Too many print submissions. Please wait a few minutes and retry.'});
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const idempotencyKey = sanitizeDisplayText(body.idempotencyKey, 96);
      if (idempotencyKey) {
        const existing = store.findByIdempotencyKey(idempotencyKey);
        if (existing) {
          res.status(200).json({
            duplicate: true,
            job: store.sanitizeJobForCustomer(existing),
          });
          return;
        }
      }

      const fileBase64 = typeof body.fileDataBase64 === 'string' ? body.fileDataBase64 : '';
      if (!fileBase64) {
        res.status(400).json({error: 'Missing uploaded document data.'});
        return;
      }

      const cleanBase64 = fileBase64.includes(',') ? fileBase64.slice(fileBase64.indexOf(',') + 1) : fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      const maxBytes = store.getCenterConfig().maxUploadMb * 1024 * 1024;
      if (buffer.length === 0) {
        res.status(400).json({error: 'Uploaded file is empty.'});
        return;
      }
      if (buffer.length > maxBytes) {
        res.status(413).json({error: `File exceeds the ${store.getCenterConfig().maxUploadMb} MB upload limit.`});
        return;
      }

      const sig = detectFileSignature(buffer);
      if (!sig.valid) {
        res.status(400).json({
          error: 'Unsupported or invalid file content. Only verified PDF, PNG, JPEG, and WebP files are accepted.',
        });
        return;
      }

      const paperSize: PaperSize = VALID_PAPER_SIZES.has(body.paperSize as PaperSize)
        ? (body.paperSize as PaperSize)
        : 'A4';
      const colorMode: ColorMode = VALID_COLORS.has(body.colorMode as ColorMode)
        ? (body.colorMode as ColorMode)
        : 'bw';
      const duplex: DuplexMode = VALID_DUPLEX.has(body.duplex as DuplexMode)
        ? (body.duplex as DuplexMode)
        : 'single';
      const orientation: OrientationMode = VALID_ORIENT.has(body.orientation as OrientationMode)
        ? (body.orientation as OrientationMode)
        : 'portrait';
      const priority: PrintPriority = VALID_PRIORITY.has(body.priority as PrintPriority)
        ? (body.priority as PrintPriority)
        : 'normal';

      const totalDocumentPages = Math.max(1, Math.min(2000, Math.floor(Number(body.totalDocumentPages) || 1)));
      const pageSelection = body.pageSelection === 'range' ? 'range' : 'all';
      let selectedPageCount = totalDocumentPages;
      let normalizedRange = '';

      if (pageSelection === 'range') {
        const parsed = parsePageRangeCount(String(body.pageRange || ''), totalDocumentPages);
        if (!parsed.valid) {
          res.status(400).json({
            error: `Invalid page range. Enter pages between 1 and ${totalDocumentPages} (example: 1-3, 5).`,
          });
          return;
        }
        selectedPageCount = parsed.count;
        normalizedRange = parsed.normalized;
      }

      const copies = Math.max(1, Math.min(200, Math.floor(Number(body.copies) || 1)));
      const pricing = calculatePrintPrice(store.getPricing(), {
        paperSize,
        colorMode,
        duplex,
        priority,
        selectedPageCount,
        copies,
      });

      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      const storedFileName = `${crypto.randomUUID()}${sig.ext}`;
      await store.saveUploadedBuffer(storedFileName, buffer);

      const customerAccessToken = crypto.randomBytes(20).toString('hex');
      const customerTokenHash = crypto.createHash('sha256').update(customerAccessToken).digest('hex');
      const sourceMode = body.sourceMode === 'local' ? 'local' : 'online';
      const agentAlive = store.getAgentStatus().connected;

      const job = await store.createJob({
        idempotencyKey: idempotencyKey || crypto.randomUUID(),
        customerTokenHash,
        customerName: sanitizeDisplayText(body.customerName, 80) || 'Walk-in Customer',
        mobileNumber: sanitizeDisplayText(body.mobileNumber, 20).replace(/[^0-9+\-\s]/g, ''),
        fileName: buildSafeFilename(String(body.fileName || ''), sig.ext),
        storedFileName,
        fileDeleted: false,
        fileSize: buffer.length,
        mimeType: sig.mimeType,
        sha256,
        totalDocumentPages,
        pageSelection,
        pageRange: normalizedRange,
        selectedPageCount,
        copies,
        paperSize,
        colorMode,
        duplex,
        orientation,
        priority,
        printerName: sanitizeDisplayText(body.printerName, 128) || store.getAgentStatus().defaultPrinter || 'Default Printer',
        instructions: sanitizeDisplayText(body.instructions, 300),
        pricePerPage: pricing.pricePerPage,
        subtotal: pricing.subtotal,
        urgentFee: pricing.urgentFee,
        totalPrice: pricing.totalPrice,
        currency: 'INR',
        paymentStatus: 'unpaid',
        paymentRef: '',
        status: 'pending',
        sourceMode,
        statusNote: agentAlive
          ? 'Queued for Windows Print Agent pickup.'
          : 'Saved in queue. Waiting for Windows Print Agent to connect.',
        errorMessage: '',
        customWidthMm:
          paperSize === 'Custom'
            ? Math.max(50, Math.min(600, Number(body.customWidthMm) || 210))
            : undefined,
        customHeightMm:
          paperSize === 'Custom'
            ? Math.max(50, Math.min(900, Number(body.customHeightMm) || 297))
            : undefined,
        scaleMode: VALID_SCALE_MODES.has(body.scaleMode as ScaleMode)
          ? (body.scaleMode as ScaleMode)
          : 'fit',
        marginMm: Number.isFinite(Number(body.marginMm))
          ? Math.max(0, Math.min(50, Math.round(Number(body.marginMm))))
          : 0,
        printQuality: VALID_PRINT_QUALITIES.has(body.printQuality as PrintQuality)
          ? (body.printQuality as PrintQuality)
          : 'normal',
      });

      submitRateMap.set(ip, {
        count: rate && now < rate.resetAt ? rate.count + 1 : 1,
        resetAt: rate && now < rate.resetAt ? rate.resetAt : now + 10 * 60_000,
      });

      res.status(201).json({
        duplicate: false,
        customerAccessToken,
        job: store.sanitizeJobForCustomer(job),
      });
    } catch (err) {
      res.status(500).json({error: err instanceof Error ? err.message : 'Failed to store print job.'});
    }
  });

  // Track by jobId (requires customerAccessToken OR operator token) or tokenNumber (anonymous status)
  app.get('/api/csc/jobs/track/:tokenNumber', (req, res) => {
    const job = store.getJobByToken(req.params.tokenNumber);
    if (!job) {
      res.status(404).json({error: 'Token number not found.'});
      return;
    }
    const customerTok = typeof req.headers['x-customer-token'] === 'string' ? req.headers['x-customer-token'] : '';
    const opTok = getBearerToken(req);
    const hasOwnerAccess =
      verifyCustomerToken(customerTok, job.customerTokenHash) ||
      store.isValidOperatorToken(opTok);

    if (hasOwnerAccess) {
      res.json({job: store.sanitizeJobForCustomer(job), fullAccess: true});
      return;
    }

    const metrics = store.getQueueMetricsForJob(job.id);
    res.json({
      fullAccess: false,
      job: {
        tokenNumber: job.tokenNumber,
        status: job.status,
        selectedPageCount: job.selectedPageCount,
        copies: job.copies,
        paperSize: job.paperSize,
        colorMode: job.colorMode,
        totalPrice: job.totalPrice,
        paymentStatus: job.paymentStatus,
        agentConfirmed: job.agentConfirmed,
        statusNote: job.statusNote,
        queuePosition: metrics.queuePosition,
        estimatedWaitMinutes: metrics.estimatedWaitMinutes,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      },
    });
  });

  app.get('/api/csc/jobs/:id', (req, res) => {
    const job = store.getJobById(req.params.id);
    if (!job) {
      res.status(404).json({error: 'Job not found.'});
      return;
    }
    const customerTok = typeof req.headers['x-customer-token'] === 'string' ? req.headers['x-customer-token'] : '';
    const opTok = getBearerToken(req);
    const isOwner = verifyCustomerToken(customerTok, job.customerTokenHash);
    if (!isOwner && !store.isValidOperatorToken(opTok)) {
      res.status(403).json({error: 'Access denied for this print job.'});
      return;
    }
    res.json({job: store.sanitizeJobForCustomer(job)});
  });

  // Customer marks UPI reference as submitted (stays pending_verification until operator verifies!)
  app.post('/api/csc/jobs/:id/payment-claim', express.json({limit: '8kb'}), async (req, res) => {
    const job = store.getJobById(req.params.id);
    if (!job) {
      res.status(404).json({error: 'Job not found.'});
      return;
    }
    const customerTok = typeof req.headers['x-customer-token'] === 'string' ? req.headers['x-customer-token'] : '';
    const isOwner = verifyCustomerToken(customerTok, job.customerTokenHash);
    if (!isOwner) {
      res.status(403).json({error: 'Invalid customer access token.'});
      return;
    }
    const ref = sanitizeDisplayText((req.body as Record<string, unknown>)?.paymentRef, 64);
    const updated = await store.updateJob(job.id, (j) => {
      if (j.paymentStatus !== 'paid') {
        j.paymentStatus = 'pending_verification';
        j.paymentRef = ref || 'UPI-CLAIM';
        j.statusNote = 'UPI payment claimed by customer — awaiting operator verification.';
      }
    });
    res.json({job: updated ? store.sanitizeJobForCustomer(updated) : null});
  });

  app.delete('/api/csc/jobs/:id/document', async (req, res) => {
    const job = store.getJobById(req.params.id);
    if (!job) {
      res.status(404).json({error: 'Job not found.'});
      return;
    }
    const customerTok = typeof req.headers['x-customer-token'] === 'string' ? req.headers['x-customer-token'] : '';
    const opTok = getBearerToken(req);
    const isOwner = verifyCustomerToken(customerTok, job.customerTokenHash);
    if (!isOwner && !store.isValidOperatorToken(opTok)) {
      res.status(403).json({error: 'Access denied.'});
      return;
    }
    const updated = await store.deleteJobDocument(job.id);
    res.json({job: updated ? store.sanitizeJobForCustomer(updated) : null});
  });

  // ---- Operator Authentication & Management ----
  app.get('/api/csc/operator/auth-status', (_req, res) => {
    res.json(store.getOperatorAuthStatus());
  });

  app.post('/api/csc/operator/setup', express.json({limit: '8kb'}), async (req, res) => {
    const password = String((req.body as Record<string, unknown>)?.password || '');
    const result = await store.setupInitialOperatorPassword(password);
    if (!result.ok) {
      res.status(400).json({error: result.error});
      return;
    }
    const login = store.verifyOperatorPassword(password, getClientIp(req));
    res.status(201).json({ok: true, token: login.token});
  });

  app.post('/api/csc/operator/login', express.json({limit: '8kb'}), (req, res) => {
    const password = String((req.body as Record<string, unknown>)?.password || '');
    const result = store.verifyOperatorPassword(password, getClientIp(req));
    if (!result.ok) {
      res.status(result.status || 401).json({error: result.error});
      return;
    }
    res.json({ok: true, token: result.token});
  });

  app.post('/api/csc/operator/logout', (req, res) => {
    store.revokeOperatorToken(getBearerToken(req));
    res.json({ok: true});
  });

  app.post('/api/csc/operator/change-password', requireOperator, express.json({limit: '8kb'}), async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const result = await store.changeOperatorPassword(
      String(body.currentPassword || ''),
      String(body.newPassword || ''),
      getClientIp(req)
    );
    if (!result.ok) {
      res.status(400).json({error: result.error});
      return;
    }
    res.json({ok: true});
  });

  app.get('/api/csc/operator/dashboard', requireOperator, (req, res) => {
    const dateParam = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : undefined;
    res.json({
      jobs: store.getAllJobs().map((j) => store.sanitizeJobForOperator(j)),
      stats: store.getDailyStats(dateParam),
      queuePaused: store.isQueuePaused(),
      pricing: store.getPricing(),
      center: store.getCenterConfig(),
      agent: store.getAgentStatus(),
      agentToken: store.getAgentTokenInfo(),
      authSource: store.getOperatorAuthStatus().source,
      interfaces: detectLanAddresses(),
    });
  });

  app.post('/api/csc/operator/agent-token', requireOperator, async (_req, res) => {
    const result = await store.rotateAgentToken();
    if (!result.ok) {
      res.status(400).json({error: result.error});
      return;
    }
    res.json(result);
  });

  app.patch('/api/csc/operator/config', requireOperator, express.json({limit: '16kb'}), async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const pricing = body.pricing ? await store.updatePricing(body.pricing as Record<string, unknown>) : store.getPricing();
    const center = body.center ? await store.updateCenterConfig(body.center as Record<string, unknown>) : store.getCenterConfig();
    res.json({pricing, center});
  });

  app.post('/api/csc/operator/queue/pause', requireOperator, express.json({limit: '4kb'}), async (req, res) => {
    const paused = Boolean((req.body as Record<string, unknown>)?.paused);
    await store.setQueuePaused(paused);
    res.json({paused});
  });

  app.post('/api/csc/operator/jobs/:id/action', requireOperator, express.json({limit: '8kb'}), async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const action = String(body.action || '');
    const job = store.getJobById(req.params.id);
    if (!job) {
      res.status(404).json({error: 'Print job not found.'});
      return;
    }

    if (action === 'cancel') {
      const updated = await store.updateJob(job.id, (j) => {
        j.status = 'cancelled';
        j.statusNote = sanitizeDisplayText(body.note, 200) || 'Cancelled by CSC operator.';
      });
      res.json({job: updated ? store.sanitizeJobForOperator(updated) : null});
      return;
    }

    if (action === 'retry') {
      if (job.fileDeleted || !job.storedFileName) {
        res.status(400).json({error: 'Cannot retry because the temporary document file has been deleted.'});
        return;
      }
      const updated = await store.updateJob(job.id, (j) => {
        j.status = 'pending';
        j.errorMessage = '';
        j.statusNote = 'Re-queued by CSC operator for printing.';
      });
      res.json({job: updated ? store.sanitizeJobForOperator(updated) : null});
      return;
    }

    if (action === 'mark_paid' || action === 'set_payment') {
      const nextStatus: PaymentStatus =
        action === 'mark_paid'
          ? 'paid'
          : VALID_PAY_STATUS.has(body.paymentStatus as PaymentStatus)
            ? (body.paymentStatus as PaymentStatus)
            : job.paymentStatus;
      const updated = await store.updateJob(job.id, (j) => {
        j.paymentStatus = nextStatus;
        if (typeof body.paymentRef === 'string' && body.paymentRef.trim()) {
          j.paymentRef = sanitizeDisplayText(body.paymentRef, 64);
        }
        j.statusNote = nextStatus === 'paid' ? 'Payment verified by operator.' : `Payment marked ${nextStatus}.`;
      });
      res.json({job: updated ? store.sanitizeJobForOperator(updated) : null});
      return;
    }

    if (action === 'manual_complete') {
      const updated = await store.updateJob(job.id, (j) => {
        j.status = 'completed';
        j.completedAt = Date.now();
        j.agentConfirmed = false;
        j.statusNote = 'Marked printed manually by operator (not confirmed by automated spooler agent).';
      });
      res.json({job: updated ? store.sanitizeJobForOperator(updated) : null});
      return;
    }

    if (action === 'delete_file') {
      const updated = await store.deleteJobDocument(job.id);
      res.json({job: updated ? store.sanitizeJobForOperator(updated) : null});
      return;
    }

    res.status(400).json({error: 'Unsupported job action.'});
  });

  app.get('/api/csc/operator/jobs/:id/file', requireOperator, async (req, res) => {
    const job = store.getJobById(req.params.id);
    if (!job || job.fileDeleted || !job.storedFileName) {
      res.status(404).json({error: 'Document file is not available.'});
      return;
    }
    const safePath = store.resolveSafeUploadPath(job.storedFileName);
    if (!safePath) {
      res.status(400).json({error: 'Invalid document reference.'});
      return;
    }
    try {
      const data = await fs.readFile(safePath);
      res.setHeader('Content-Type', job.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(job.fileName)}"`);
      res.send(data);
    } catch {
      res.status(404).json({error: 'Stored file not found on disk.'});
    }
  });

  // Operator-confirmed print submission for an edited document (never overwrites original customer file)
  app.post(
    '/api/csc/operator/jobs/:id/send-edited',
    requireOperator,
    (req, res, next) => {
      const maxMb = Math.min(100, Math.max(1, store.getCenterConfig().maxUploadMb));
      const jsonLimitBytes = Math.ceil(maxMb * 1.45 * 1024 * 1024) + 64 * 1024;
      express.json({limit: jsonLimitBytes})(req, res, next);
    },
    async (req, res) => {
      try {
        const body = req.body as Record<string, unknown>;
        if (body.operatorConfirmed !== true) {
          res.status(400).json({error: 'Explicit operator confirmation is required before sending to printer.'});
          return;
        }
        const sourceId = req.params.id;
        const originalJob = sourceId !== 'direct' ? store.getJobById(sourceId) : undefined;
        if (sourceId !== 'direct' && !originalJob) {
          res.status(404).json({error: 'Original customer job not found.'});
          return;
        }

        const fileBase64 = typeof body.fileDataBase64 === 'string' ? body.fileDataBase64 : '';
        if (!fileBase64) {
          res.status(400).json({error: 'Missing edited document data.'});
          return;
        }
        const cleanBase64 = fileBase64.includes(',') ? fileBase64.slice(fileBase64.indexOf(',') + 1) : fileBase64;
        const buffer = Buffer.from(cleanBase64, 'base64');
        const maxBytes = store.getCenterConfig().maxUploadMb * 1024 * 1024;
        if (buffer.length === 0 || buffer.length > maxBytes) {
          res.status(buffer.length === 0 ? 400 : 413).json({error: 'Invalid edited file size.'});
          return;
        }
        const sig = detectFileSignature(buffer);
        if (!sig.valid) {
          res.status(400).json({error: 'Only verified PDF, PNG, JPEG, or WebP outputs can be queued.'});
          return;
        }

        const paperSize: PaperSize = VALID_PAPER_SIZES.has(body.paperSize as PaperSize)
          ? (body.paperSize as PaperSize)
          : (originalJob?.paperSize || 'A4');
        const colorMode: ColorMode = VALID_COLORS.has(body.colorMode as ColorMode)
          ? (body.colorMode as ColorMode)
          : 'bw';
        const duplex: DuplexMode = VALID_DUPLEX.has(body.duplex as DuplexMode)
          ? (body.duplex as DuplexMode)
          : 'single';
        const orientation: OrientationMode = VALID_ORIENT.has(body.orientation as OrientationMode)
          ? (body.orientation as OrientationMode)
          : 'portrait';
        const scaleMode: ScaleMode = VALID_SCALE_MODES.has(body.scaleMode as ScaleMode)
          ? (body.scaleMode as ScaleMode)
          : 'fit';
        const printQuality: PrintQuality = VALID_PRINT_QUALITIES.has(body.printQuality as PrintQuality)
          ? (body.printQuality as PrintQuality)
          : 'normal';
        const marginMm = Number.isFinite(Number(body.marginMm))
          ? Math.max(0, Math.min(50, Math.round(Number(body.marginMm))))
          : 0;
        const totalDocumentPages = Math.max(1, Math.min(2000, Math.floor(Number(body.totalDocumentPages) || 1)));
        const pageSelection = body.pageSelection === 'range' ? 'range' : 'all';
        let selectedPageCount = totalDocumentPages;
        let normalizedRange = '';
        if (pageSelection === 'range') {
          const parsed = parsePageRangeCount(String(body.pageRange || ''), totalDocumentPages);
          if (!parsed.valid) {
            res.status(400).json({error: `Invalid page range (1-${totalDocumentPages}).`});
            return;
          }
          selectedPageCount = parsed.count;
          normalizedRange = parsed.normalized;
        }
        const copies = Math.max(1, Math.min(200, Math.floor(Number(body.copies) || 1)));
        const pricing = calculatePrintPrice(store.getPricing(), {
          paperSize,
          colorMode,
          duplex,
          priority: originalJob?.priority || 'normal',
          selectedPageCount,
          copies,
        });

        const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
        const storedFileName = `${crypto.randomUUID()}${sig.ext}`;
        await store.saveUploadedBuffer(storedFileName, buffer);

        const safeFileName = buildSafeFilename(
          String(body.fileName || (originalJob ? `edited-${originalJob.fileName}` : `csc-edited${sig.ext}`)),
          sig.ext
        );
        const agentAlive = store.getAgentStatus().connected;
        const job = await store.createJob({
          idempotencyKey: sanitizeDisplayText(body.idempotencyKey, 96) || crypto.randomUUID(),
          customerTokenHash: originalJob?.customerTokenHash || '',
          customerName: originalJob?.customerName || sanitizeDisplayText(body.customerName, 80) || 'CSC Operator Edit',
          mobileNumber: originalJob?.mobileNumber || '',
          fileName: safeFileName,
          storedFileName,
          fileDeleted: false,
          fileSize: buffer.length,
          mimeType: sig.mimeType,
          sha256,
          totalDocumentPages,
          pageSelection,
          pageRange: normalizedRange,
          selectedPageCount,
          copies,
          paperSize,
          colorMode,
          duplex,
          orientation,
          priority: originalJob?.priority || 'normal',
          printerName: sanitizeDisplayText(body.printerName, 128) || store.getAgentStatus().defaultPrinter || 'Default Printer',
          instructions: sanitizeDisplayText(body.instructions, 300),
          pricePerPage: pricing.pricePerPage,
          subtotal: pricing.subtotal,
          urgentFee: pricing.urgentFee,
          totalPrice: pricing.totalPrice,
          currency: 'INR',
          paymentStatus: originalJob?.paymentStatus || 'unpaid',
          paymentRef: originalJob?.paymentRef || '',
          status: 'pending',
          sourceMode: originalJob?.sourceMode || 'local',
          statusNote: agentAlive
            ? 'Edited copy confirmed by operator & queued for Windows Print Agent.'
            : 'Edited copy confirmed by operator. Waiting for Windows Print Agent to connect.',
          errorMessage: '',
          customWidthMm:
            paperSize === 'Custom'
              ? Math.max(50, Math.min(600, Number(body.customWidthMm) || 210))
              : undefined,
          customHeightMm:
            paperSize === 'Custom'
              ? Math.max(50, Math.min(900, Number(body.customHeightMm) || 297))
              : undefined,
          scaleMode,
          marginMm,
          printQuality,
          editedFromJobId: originalJob?.id,
          operatorConfirmedAt: Date.now(),
        });

        res.status(201).json({job: store.sanitizeJobForOperator(job)});
      } catch (err) {
        console.error('[CSC] send-edited failed:', err);
        res.status(500).json({error: 'Could not queue edited print job.'});
      }
    }
  );

  app.get('/api/csc/operator/reports/csv', requireOperator, (req, res) => {
    const dateParam = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : undefined;
    const csv = store.exportJobsCsv(dateParam);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="dropx-csc-report-${dateParam || 'all'}.csv"`);
    res.send(csv);
  });

  // ---- Authenticated Windows Print Agent API ----
  app.post('/api/agent/heartbeat', requireAgent, express.json({limit: '32kb'}), async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawPrinters = Array.isArray(body.printers) ? body.printers : [];
    const printers: PrinterInfo[] = rawPrinters.slice(0, 30).map((p) => {
      const rec = p as Record<string, unknown>;
      const status = String(rec.status || 'unknown');
      return {
        name: sanitizeDisplayText(rec.name, 128) || 'Printer',
        isDefault: Boolean(rec.isDefault),
        status: (['ready', 'offline', 'busy', 'error', 'unknown'].includes(status)
          ? status
          : 'unknown') as PrinterInfo['status'],
        paperStatus: sanitizeDisplayText(rec.paperStatus, 64),
        portName: sanitizeDisplayText(rec.portName, 64),
      };
    });
    const status = await store.recordAgentHeartbeat({
      agentName: sanitizeDisplayText(body.agentName, 64) || 'Windows Print Agent',
      platform: sanitizeDisplayText(body.platform, 64) || 'win32',
      version: sanitizeDisplayText(body.version, 32) || '1.0.0',
      printers,
      defaultPrinter: sanitizeDisplayText(body.defaultPrinter, 128),
      note: sanitizeDisplayText(body.note, 200),
    });
    res.json({
      ok: true,
      queuePaused: store.isQueuePaused(),
      autoPrintEnabled: store.getCenterConfig().autoPrintEnabled,
      agent: status,
    });
  });

  app.post('/api/agent/jobs/claim', requireAgent, async (_req, res) => {
    const next = await store.claimNextPendingJob();
    if (!next) {
      res.json({job: null, queuePaused: store.isQueuePaused()});
      return;
    }
    res.json({
      job: {
        id: next.id,
        tokenNumber: next.tokenNumber,
        fileName: next.fileName,
        mimeType: next.mimeType,
        sha256: next.sha256,
        totalDocumentPages: next.totalDocumentPages,
        pageSelection: next.pageSelection,
        pageRange: next.pageRange,
        copies: next.copies,
        paperSize: next.paperSize,
        colorMode: next.colorMode,
        duplex: next.duplex,
        orientation: next.orientation,
        printerName: next.printerName,
        instructions: next.instructions,
      },
    });
  });

  app.get('/api/agent/jobs/:id/file', requireAgent, async (req, res) => {
    const job = store.getJobById(req.params.id);
    if (!job || job.fileDeleted || !job.storedFileName) {
      res.status(404).json({error: 'Document file is unavailable.'});
      return;
    }
    const safePath = store.resolveSafeUploadPath(job.storedFileName);
    if (!safePath) {
      res.status(400).json({error: 'Invalid storage filename.'});
      return;
    }
    try {
      const data = await fs.readFile(safePath);
      res.setHeader('Content-Type', job.mimeType);
      res.setHeader('X-File-SHA256', job.sha256);
      res.send(data);
    } catch {
      res.status(404).json({error: 'Stored file missing on disk.'});
    }
  });

  app.post('/api/agent/jobs/:id/status', requireAgent, express.json({limit: '8kb'}), async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const nextStatus = String(body.status || '');
    if (!['printing', 'completed', 'failed'].includes(nextStatus)) {
      res.status(400).json({error: 'Status must be printing, completed, or failed.'});
      return;
    }
    const updated = await store.updateJob(req.params.id, (j) => {
      j.status = nextStatus as 'printing' | 'completed' | 'failed';
      j.statusNote = sanitizeDisplayText(body.note, 240);
      if (nextStatus === 'completed') {
        j.completedAt = Date.now();
        j.agentConfirmed = true;
        j.spoolerJobId = sanitizeDisplayText(body.spoolerJobId, 80);
        j.errorMessage = '';
      } else if (nextStatus === 'failed') {
        j.errorMessage = sanitizeDisplayText(body.error, 240) || 'Printer spooler reported an error.';
      }
    });
    if (!updated) {
      res.status(404).json({error: 'Job not found.'});
      return;
    }
    res.json({ok: true, jobId: updated.id, status: updated.status});
  });
}
