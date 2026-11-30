import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import {SignalingManager} from './server/signaling.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');

  const httpServer = http.createServer(app);
  const signaling = new SignalingManager(httpServer);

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
      // Local network mode prioritizes host/LAN ICE candidates without external STUN/TURN relays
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

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, {index: false}));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
