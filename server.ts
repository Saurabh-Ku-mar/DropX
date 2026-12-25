import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import {registerCscRoutes} from './server/cscRoutes.ts';
import {CscStore} from './server/cscStore.ts';
import {createUpiModule, registerUpiRoutes} from './server/upi/index.ts';
import {
  generateRobotsTxt,
  generateSitemapXml,
  getSiteOrigin,
  injectSeoIntoHtml,
  resolveSeoForPath,
} from './server/seo.ts';
import {SignalingManager} from './server/signaling.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// In-memory contact rate limiter & store (never stores transfer files/passwords)
const contactRateMap = new Map<string, {count: number; resetAt: number}>();
const contactSubmissions: Array<{id: string; name: string; email: string; subject: string; receivedAt: number}> = [];

function getIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const httpServer = http.createServer(app);
  const signaling = new SignalingManager(httpServer);
  const cscStore = new CscStore();
  const upiModule = createUpiModule();

  // Enforce noindex headers on API and private session/history/dashboard endpoints
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/session') ||
      req.path.startsWith('/hi/session') ||
      req.path.startsWith('/history') ||
      req.path.startsWith('/hi/history') ||
      req.path.startsWith('/operator') ||
      req.path.startsWith('/hi/operator') ||
      req.path.startsWith('/customer') ||
      req.path.startsWith('/hi/customer') ||
      req.path.startsWith('/upi/dashboard') ||
      req.path.startsWith('/hi/upi/dashboard') ||
      req.path.startsWith('/upi/admin') ||
      req.path.startsWith('/hi/upi/admin')
    ) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });

  registerCscRoutes(app, cscStore, PORT);
  registerUpiRoutes(app, upiModule.repo, upiModule.registry);

  // 301 Redirect trailing slashes on non-root GET page routes to prevent duplicate URLs
  app.use((req, res, next) => {
    if (
      req.method === 'GET' &&
      req.path.length > 1 &&
      req.path.endsWith('/') &&
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/src/') &&
      !req.path.startsWith('/assets/')
    ) {
      const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      res.redirect(301, `${req.path.slice(0, -1)}${query}`);
      return;
    }
    next();
  });

  // Dynamic robots.txt & sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const origin = getSiteOrigin(req);
    res.type('text/plain; charset=utf-8').send(generateRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = getSiteOrigin(req);
    res.type('application/xml; charset=utf-8').send(generateSitemapXml(origin));
  });

  // Optional IndexNow key verification endpoint
  const indexNowKey = process.env.INDEXNOW_KEY?.trim();
  if (indexNowKey && /^[a-zA-Z0-9-]{8,128}$/.test(indexNowKey)) {
    app.get(`/${indexNowKey}.txt`, (_req, res) => {
      res.type('text/plain; charset=utf-8').send(indexNowKey);
    });
  }

  app.get('/api/health', (_req, res) => {
    const stats = signaling.getStats();
    res.json({
      status: 'ok',
      activeSessions: stats.activeSessions,
      connectedPeers: stats.connectedSockets,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: Date.now(),
    });
  });

  app.get('/api/ice-config', (req, res) => {
    const mode = req.query.mode === 'local' ? 'local' : 'long-distance';

    if (mode === 'local') {
      res.json({
        mode: 'local',
        iceServers: [],
        stunConfigured: false,
        turnConfigured: false,
      });
      return;
    }

    const rawStun =
      process.env.VITE_STUN_URL ||
      'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302';
    const stunUrls = rawStun
      .split(',')
      .map((u) => u.trim())
      .filter((u) => u.startsWith('stun:') || u.startsWith('stuns:'));

    const iceServers: Array<{urls: string | string[]; username?: string; credential?: string}> = [];
    if (stunUrls.length > 0) {
      iceServers.push({urls: stunUrls});
    }

    const rawTurn = process.env.VITE_TURN_URL || '';
    const turnSecret = process.env.TURN_SECRET || '';
    const turnUrls = rawTurn
      .split(',')
      .map((u) => u.trim())
      .filter((u) => u.startsWith('turn:') || u.startsWith('turns:'));

    let turnConfigured = false;
    if (turnUrls.length > 0 && turnSecret) {
      const ttl = Math.min(86400, Math.max(60, Number(process.env.TURN_TTL_SECONDS || 3600)));
      const expiry = Math.floor(Date.now() / 1000) + ttl;
      const username = `${expiry}:${crypto.randomBytes(6).toString('hex')}`;
      const credential = crypto.createHmac('sha1', turnSecret).update(username).digest('base64');
      iceServers.push({
        urls: turnUrls,
        username,
        credential,
      });
      turnConfigured = true;
    }

    res.json({
      mode: 'long-distance',
      iceServers,
      stunConfigured: stunUrls.length > 0,
      turnConfigured,
    });
  });

  // Spam-protected Contact API
  app.post('/api/contact', express.json({limit: '16kb'}), (req, res) => {
    const ip = getIp(req);
    const now = Date.now();
    const rate = contactRateMap.get(ip);
    if (rate && now < rate.resetAt && rate.count >= 5) {
      res.status(429).json({error: 'Too many messages sent. Please wait 15 minutes and try again.'});
      return;
    }

    const body = req.body as Record<string, unknown>;
    const honeypot = typeof body.website === 'string' ? body.website.trim() : '';
    if (honeypot.length > 0) {
      // Silently reject automated bot fill
      res.status(200).json({status: 'received'});
      return;
    }

    const formLoadedAt = typeof body.formLoadedAt === 'number' ? body.formLoadedAt : 0;
    if (formLoadedAt > 0 && now - formLoadedAt < 1200) {
      res.status(400).json({error: 'Please wait a moment before submitting the form.'});
      return;
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({error: 'Please enter a valid name (2–80 characters).'});
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }
    if (subject.length < 3 || subject.length > 120) {
      res.status(400).json({error: 'Please enter a clear subject (3–120 characters).'});
      return;
    }
    if (message.length < 10 || message.length > 2500) {
      res.status(400).json({error: 'Message must be between 10 and 2500 characters.'});
      return;
    }

    contactRateMap.set(ip, {
      count: rate && now < rate.resetAt ? rate.count + 1 : 1,
      resetAt: rate && now < rate.resetAt ? rate.resetAt : now + 15 * 60_000,
    });

    const ticketId = `DX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    contactSubmissions.push({id: ticketId, name, email, subject, receivedAt: now});
    if (contactSubmissions.length > 100) contactSubmissions.shift();

    res.status(200).json({
      status: 'received',
      ticketId,
      message: 'Your inquiry has been received by the DROPX team.',
    });
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const origin = getSiteOrigin(req);
        const seo = resolveSeoForPath(req.originalUrl, origin);
        const templatePath = path.resolve(__dirname, 'index.html');
        let html = await fs.readFile(templatePath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        html = injectSeoIntoHtml(html, seo);
        res.status(seo.statusCode).set({'Content-Type': 'text/html; charset=utf-8'}).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const templateHtml = await fs.readFile(path.join(distDir, 'index.html'), 'utf-8');
    app.use(express.static(distDir, {index: false, maxAge: '7d'}));

    app.get('*', (req, res) => {
      const origin = getSiteOrigin(req);
      const seo = resolveSeoForPath(req.originalUrl, origin);
      const html = injectSeoIntoHtml(templateHtml, seo);
      res.status(seo.statusCode).set({'Content-Type': 'text/html; charset=utf-8'}).send(html);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DROPX signaling and web server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start DROPX server:', err);
  process.exit(1);
});
