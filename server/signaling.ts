import crypto from 'node:crypto';
import type {IncomingMessage} from 'node:http';
import type {Server as HttpServer} from 'node:http';
import {WebSocketServer, WebSocket} from 'ws';

export type TransferMode = 'local' | 'long-distance';

export interface FileMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  relativePath?: string;
}

interface ReceiverEntry {
  id: string;
  ws: WebSocket;
  deviceName: string;
  status: 'pending' | 'approved' | 'completed';
  joinedAt: number;
}

interface SessionRecord {
  id: string;
  hostToken: string;
  senderWs: WebSocket;
  senderDeviceName: string;
  mode: TransferMode;
  files: FileMeta[];
  e2eeEnabled: boolean;
  requireApproval: boolean;
  oneTimeAccess: boolean;
  oneTimeUsed: boolean;
  maxReceivers: number;
  passwordSalt?: string;
  passwordHash?: Buffer;
  createdAt: number;
  expiresAt: number;
  receivers: Map<string, ReceiverEntry>;
  failedPasswordAttempts: Map<string, {count: number; resetAt: number}>;
}

interface SocketMeta {
  ip: string;
  role?: 'sender' | 'receiver';
  sessionId?: string;
  receiverId?: string;
  msgCount: number;
  msgWindowStart: number;
}

const SESSION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_CONNECTIONS_PER_IP = 25;
const MAX_MESSAGES_PER_WINDOW = 150;
const RATE_WINDOW_MS = 10_000;

function generateSessionId(length = 8): string {
  let id = '';
  for (let i = 0; i < length; i++) {
    id += SESSION_ALPHABET[crypto.randomInt(0, SESSION_ALPHABET.length)];
  }
  return id;
}

function sanitizeText(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, maxLen) : fallback;
}

function sanitizeFiles(input: unknown): FileMeta[] {
  if (!Array.isArray(input)) return [];
  const result: FileMeta[] = [];
  for (const item of input.slice(0, 500)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const size = typeof rec.size === 'number' && Number.isFinite(rec.size) && rec.size >= 0 ? rec.size : 0;
    result.push({
      id: sanitizeText(rec.id, 64, crypto.randomUUID()),
      name: sanitizeText(rec.name, 255, 'unnamed-file'),
      size,
      type: sanitizeText(rec.type, 128, 'application/octet-stream'),
      relativePath:
        typeof rec.relativePath === 'string'
          ? sanitizeText(rec.relativePath, 512, '')
          : undefined,
    });
  }
  return result;
}

function hashPassword(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 32);
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

export class SignalingManager {
  private sessions = new Map<string, SessionRecord>();
  private sockets = new Map<WebSocket, SocketMeta>();
  private ipConnections = new Map<string, number>();
  private wss: WebSocketServer;
  private cleanupTimer: NodeJS.Timeout;

  constructor(httpServer: HttpServer) {
    this.wss = new WebSocketServer({
      server: httpServer,
      path: '/ws',
      maxPayload: MAX_PAYLOAD_BYTES,
    });

    this.wss.on('connection', (ws, req) => this.handleConnection(ws, req));

    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [id, session] of this.sessions.entries()) {
        if (now >= session.expiresAt) {
          this.expireSession(id, 'Session expired');
        }
      }
    }, 30_000);
    this.cleanupTimer.unref();
  }

  public getStats() {
    return {
      activeSessions: this.sessions.size,
      connectedSockets: this.sockets.size,
    };
  }

  private expireSession(sessionId: string, reason: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    sendJson(session.senderWs, {type: 'session_expired', sessionId, reason});
    for (const receiver of session.receivers.values()) {
      sendJson(receiver.ws, {type: 'session_expired', sessionId, reason});
    }
    this.sessions.delete(sessionId);
  }

  private handleConnection(ws: WebSocket, req: IncomingMessage): void {
    const ip = getClientIp(req);
    const currentCount = this.ipConnections.get(ip) ?? 0;
    if (currentCount >= MAX_CONNECTIONS_PER_IP) {
      sendJson(ws, {type: 'error', code: 'RATE_LIMITED', message: 'Too many concurrent connections from your network.'});
      ws.close(1008, 'Rate limit exceeded');
      return;
    }

    this.ipConnections.set(ip, currentCount + 1);
    this.sockets.set(ws, {
      ip,
      msgCount: 0,
      msgWindowStart: Date.now(),
    });

    ws.on('message', (raw) => {
      const meta = this.sockets.get(ws);
      if (!meta) return;

      const now = Date.now();
      if (now - meta.msgWindowStart > RATE_WINDOW_MS) {
        meta.msgWindowStart = now;
        meta.msgCount = 0;
      }
      meta.msgCount += 1;
      if (meta.msgCount > MAX_MESSAGES_PER_WINDOW) {
        sendJson(ws, {
          type: 'error',
          code: 'RATE_LIMITED',
          message: 'Signaling rate limit exceeded. Please wait a moment and retry.',
        });
        return;
      }

      let data: Record<string, unknown>;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON payload');
        }
        data = parsed as Record<string, unknown>;
      } catch {
        sendJson(ws, {type: 'error', code: 'INVALID_PAYLOAD', message: 'Malformed signaling message.'});
        return;
      }

      this.routeMessage(ws, meta, data);
    });

    ws.on('close', () => {
      this.handleDisconnect(ws);
    });

    ws.on('error', () => {
      this.handleDisconnect(ws);
    });
  }

  private handleDisconnect(ws: WebSocket): void {
    const meta = this.sockets.get(ws);
    if (!meta) return;

    const ipCount = this.ipConnections.get(meta.ip) ?? 1;
    if (ipCount <= 1) {
      this.ipConnections.delete(meta.ip);
    } else {
      this.ipConnections.set(meta.ip, ipCount - 1);
    }

    if (meta.sessionId) {
      const session = this.sessions.get(meta.sessionId);
      if (session) {
        if (meta.role === 'sender' && session.senderWs === ws) {
          for (const receiver of session.receivers.values()) {
            sendJson(receiver.ws, {
              type: 'sender_disconnected',
              sessionId: session.id,
              reason: 'The sender closed their session or lost connection.',
            });
          }
          this.sessions.delete(session.id);
        } else if (meta.role === 'receiver' && meta.receiverId) {
          const receiver = session.receivers.get(meta.receiverId);
          if (receiver) {
            session.receivers.delete(meta.receiverId);
            sendJson(session.senderWs, {
              type: 'receiver_left',
              sessionId: session.id,
              receiverId: meta.receiverId,
            });
          }
        }
      }
    }

    this.sockets.delete(ws);
  }

  private routeMessage(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    const type = typeof msg.type === 'string' ? msg.type : '';

    switch (type) {
      case 'ping':
        sendJson(ws, {type: 'pong', ts: Date.now()});
        break;
      case 'create_session':
        this.onCreateSession(ws, meta, msg);
        break;
      case 'update_session':
        this.onUpdateSession(ws, meta, msg);
        break;
      case 'regenerate_session':
        this.onRegenerateSession(ws, meta, msg);
        break;
      case 'revoke_session':
        this.onRevokeSession(ws, meta, msg);
        break;
      case 'join_session':
        this.onJoinSession(ws, meta, msg);
        break;
      case 'approve_receiver':
        this.onApproveReceiver(ws, meta, msg, true);
        break;
      case 'reject_receiver':
        this.onApproveReceiver(ws, meta, msg, false);
        break;
      case 'disconnect_receiver':
        this.onDisconnectReceiver(ws, meta, msg);
        break;
      case 'signal':
        this.onSignal(ws, meta, msg);
        break;
      case 'transfer_completed':
        this.onTransferCompleted(meta);
        break;
      case 'leave_session':
        this.onLeaveSession(ws, meta);
        break;
      default:
        sendJson(ws, {type: 'error', code: 'UNKNOWN_EVENT', message: `Unsupported signaling event: ${type}`});
    }
  }

  private onCreateSession(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    // Clean up any prior session owned by this socket
    if (meta.role === 'sender' && meta.sessionId) {
      this.expireSession(meta.sessionId, 'Sender started a new session');
    }

    let sessionId = generateSessionId(8);
    while (this.sessions.has(sessionId)) {
      sessionId = generateSessionId(8);
    }

    const ttlMinutesRaw = typeof msg.ttlMinutes === 'number' ? msg.ttlMinutes : 60;
    const ttlMinutes = Math.min(24 * 60, Math.max(5, ttlMinutesRaw));
    const maxReceiversRaw = typeof msg.maxReceivers === 'number' ? Math.floor(msg.maxReceivers) : 3;
    const maxReceivers = Math.min(8, Math.max(1, maxReceiversRaw));
    const mode: TransferMode = msg.mode === 'local' ? 'local' : 'long-distance';

    let passwordSalt: string | undefined;
    let passwordHash: Buffer | undefined;
    if (typeof msg.password === 'string' && msg.password.length > 0) {
      if (msg.password.length > 128) {
        sendJson(ws, {type: 'error', code: 'INVALID_PASSWORD', message: 'Password must be 128 characters or fewer.'});
        return;
      }
      passwordSalt = crypto.randomBytes(16).toString('hex');
      passwordHash = hashPassword(msg.password, passwordSalt);
    }

    const hostToken = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    const expiresAt = now + ttlMinutes * 60_000;

    const session: SessionRecord = {
      id: sessionId,
      hostToken,
      senderWs: ws,
      senderDeviceName: sanitizeText(msg.deviceName, 48, 'Sender Device'),
      mode,
      files: sanitizeFiles(msg.files),
      e2eeEnabled: Boolean(msg.e2eeEnabled),
      requireApproval: msg.requireApproval !== false,
      oneTimeAccess: Boolean(msg.oneTimeAccess),
      oneTimeUsed: false,
      maxReceivers,
      passwordSalt,
      passwordHash,
      createdAt: now,
      expiresAt,
      receivers: new Map(),
      failedPasswordAttempts: new Map(),
    };

    this.sessions.set(sessionId, session);
    meta.role = 'sender';
    meta.sessionId = sessionId;
    meta.receiverId = undefined;

    sendJson(ws, {
      type: 'session_created',
      sessionId,
      hostToken,
      expiresAt,
      mode,
      hasPassword: Boolean(passwordHash),
    });
  }

  private getAuthorizedSession(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): SessionRecord | null {
    const sessionId = typeof msg.sessionId === 'string' ? msg.sessionId.toUpperCase().trim() : meta.sessionId;
    const hostToken = typeof msg.hostToken === 'string' ? msg.hostToken : '';
    if (!sessionId) {
      sendJson(ws, {type: 'error', code: 'SESSION_NOT_FOUND', message: 'Session not found.'});
      return null;
    }
    const session = this.sessions.get(sessionId);
    if (!session) {
      sendJson(ws, {type: 'error', code: 'SESSION_NOT_FOUND', message: 'Session does not exist or has expired.'});
      return null;
    }
    if (session.senderWs !== ws || !hostToken || hostToken !== session.hostToken) {
      sendJson(ws, {type: 'error', code: 'UNAUTHORIZED', message: 'Unauthorized session control request.'});
      return null;
    }
    return session;
  }

  private onUpdateSession(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    const session = this.getAuthorizedSession(ws, meta, msg);
    if (!session) return;

    if (msg.files !== undefined) {
      session.files = sanitizeFiles(msg.files);
    }
    if (typeof msg.requireApproval === 'boolean') {
      session.requireApproval = msg.requireApproval;
    }
    if (typeof msg.oneTimeAccess === 'boolean') {
      session.oneTimeAccess = msg.oneTimeAccess;
    }
    if (typeof msg.maxReceivers === 'number') {
      session.maxReceivers = Math.min(8, Math.max(1, Math.floor(msg.maxReceivers)));
    }
    if (msg.mode === 'local' || msg.mode === 'long-distance') {
      session.mode = msg.mode;
    }
    if (typeof msg.deviceName === 'string') {
      session.senderDeviceName = sanitizeText(msg.deviceName, 48, session.senderDeviceName);
    }

    for (const receiver of session.receivers.values()) {
      sendJson(receiver.ws, {
        type: 'session_updated',
        sessionId: session.id,
        files: session.files,
        mode: session.mode,
        senderDeviceName: session.senderDeviceName,
      });
    }
    sendJson(ws, {type: 'session_updated', sessionId: session.id});
  }

  private onRegenerateSession(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    const oldSession = this.getAuthorizedSession(ws, meta, msg);
    if (!oldSession) return;

    let newId = generateSessionId(8);
    while (this.sessions.has(newId)) {
      newId = generateSessionId(8);
    }

    for (const receiver of oldSession.receivers.values()) {
      sendJson(receiver.ws, {
        type: 'session_revoked',
        sessionId: oldSession.id,
        reason: 'The sender regenerated the sharing code.',
      });
    }

    this.sessions.delete(oldSession.id);
    oldSession.id = newId;
    oldSession.receivers = new Map();
    oldSession.oneTimeUsed = false;
    this.sessions.set(newId, oldSession);
    meta.sessionId = newId;

    sendJson(ws, {
      type: 'session_regenerated',
      sessionId: newId,
      expiresAt: oldSession.expiresAt,
    });
  }

  private onRevokeSession(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    const session = this.getAuthorizedSession(ws, meta, msg);
    if (!session) return;

    for (const receiver of session.receivers.values()) {
      sendJson(receiver.ws, {
        type: 'session_revoked',
        sessionId: session.id,
        reason: 'The sender revoked this sharing link.',
      });
    }

    this.sessions.delete(session.id);
    meta.sessionId = undefined;
    meta.role = undefined;
    sendJson(ws, {type: 'session_revoked', sessionId: session.id});
  }

  private onJoinSession(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    const rawId = typeof msg.sessionId === 'string' ? msg.sessionId.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    if (!rawId) {
      sendJson(ws, {type: 'join_error', code: 'INVALID_LINK', message: 'Invalid sharing code or link.'});
      return;
    }

    const session = this.sessions.get(rawId);
    if (!session) {
      sendJson(ws, {
        type: 'join_error',
        code: 'SESSION_NOT_FOUND',
        message: 'Session not found. The link may have expired, been revoked, or the sender closed their tab.',
      });
      return;
    }

    if (Date.now() >= session.expiresAt) {
      this.expireSession(session.id, 'Session expired');
      sendJson(ws, {
        type: 'join_error',
        code: 'SESSION_EXPIRED',
        message: 'This sharing session has expired.',
      });
      return;
    }

    if (session.oneTimeAccess && (session.oneTimeUsed || session.receivers.size >= 1)) {
      sendJson(ws, {
        type: 'join_error',
        code: 'ONE_TIME_USED',
        message: 'This one-time sharing link has already been claimed.',
      });
      return;
    }

    if (session.receivers.size >= session.maxReceivers) {
      sendJson(ws, {
        type: 'join_error',
        code: 'SESSION_FULL',
        message: `Maximum receiver limit (${session.maxReceivers}) reached for this session.`,
      });
      return;
    }

    if (session.passwordHash && session.passwordSalt) {
      const attemptInfo = session.failedPasswordAttempts.get(meta.ip);
      const now = Date.now();
      if (attemptInfo && now < attemptInfo.resetAt && attemptInfo.count >= 8) {
        sendJson(ws, {
          type: 'join_error',
          code: 'PASSWORD_LOCKED',
          message: 'Too many incorrect password attempts. Please wait a minute before trying again.',
        });
        return;
      }

      const provided = typeof msg.password === 'string' ? msg.password : '';
      if (!provided) {
        sendJson(ws, {
          type: 'join_error',
          code: 'PASSWORD_REQUIRED',
          message: 'This session is password-protected.',
        });
        return;
      }

      const candidateHash = hashPassword(provided, session.passwordSalt);
      if (!crypto.timingSafeEqual(candidateHash, session.passwordHash)) {
        const current = attemptInfo && now < attemptInfo.resetAt ? attemptInfo.count + 1 : 1;
        session.failedPasswordAttempts.set(meta.ip, {count: current, resetAt: now + 60_000});
        sendJson(ws, {
          type: 'join_error',
          code: 'INVALID_PASSWORD',
          message: 'Incorrect session password.',
        });
        return;
      }
      session.failedPasswordAttempts.delete(meta.ip);
    }

    const receiverId = crypto.randomUUID();
    const deviceName = sanitizeText(msg.deviceName, 48, 'Receiver Device');
    const approvedImmediately = !session.requireApproval;

    const entry: ReceiverEntry = {
      id: receiverId,
      ws,
      deviceName,
      status: approvedImmediately ? 'approved' : 'pending',
      joinedAt: Date.now(),
    };

    session.receivers.set(receiverId, entry);
    if (session.oneTimeAccess && approvedImmediately) {
      session.oneTimeUsed = true;
    }

    meta.role = 'receiver';
    meta.sessionId = session.id;
    meta.receiverId = receiverId;

    sendJson(ws, {
      type: 'session_joined',
      sessionId: session.id,
      receiverId,
      senderDeviceName: session.senderDeviceName,
      mode: session.mode,
      files: session.files,
      e2eeEnabled: session.e2eeEnabled,
      status: entry.status,
      expiresAt: session.expiresAt,
    });

    sendJson(session.senderWs, {
      type: 'receiver_joined',
      sessionId: session.id,
      receiver: {
        id: receiverId,
        deviceName,
        status: entry.status,
        joinedAt: entry.joinedAt,
      },
    });
  }

  private onApproveReceiver(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>, approve: boolean): void {
    const session = this.getAuthorizedSession(ws, meta, msg);
    if (!session) return;

    const receiverId = typeof msg.receiverId === 'string' ? msg.receiverId : '';
    const receiver = session.receivers.get(receiverId);
    if (!receiver) {
      sendJson(ws, {type: 'error', code: 'RECEIVER_NOT_FOUND', message: 'Receiver is no longer connected.'});
      return;
    }

    if (approve) {
      receiver.status = 'approved';
      if (session.oneTimeAccess) {
        session.oneTimeUsed = true;
      }
      sendJson(receiver.ws, {
        type: 'receiver_approved',
        sessionId: session.id,
        receiverId,
      });
      sendJson(ws, {
        type: 'receiver_status_updated',
        sessionId: session.id,
        receiverId,
        status: 'approved',
      });
    } else {
      session.receivers.delete(receiverId);
      sendJson(receiver.ws, {
        type: 'receiver_rejected',
        sessionId: session.id,
        message: 'The sender declined your connection request.',
      });
      sendJson(ws, {
        type: 'receiver_left',
        sessionId: session.id,
        receiverId,
      });
    }
  }

  private onDisconnectReceiver(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    const session = this.getAuthorizedSession(ws, meta, msg);
    if (!session) return;

    const receiverId = typeof msg.receiverId === 'string' ? msg.receiverId : '';
    const receiver = session.receivers.get(receiverId);
    if (!receiver) return;

    session.receivers.delete(receiverId);
    sendJson(receiver.ws, {
      type: 'receiver_disconnected',
      sessionId: session.id,
      message: 'Disconnected by sender.',
    });
    sendJson(ws, {
      type: 'receiver_left',
      sessionId: session.id,
      receiverId,
    });
  }

  private onSignal(ws: WebSocket, meta: SocketMeta, msg: Record<string, unknown>): void {
    if (!meta.sessionId) {
      sendJson(ws, {type: 'error', code: 'NO_SESSION', message: 'Not attached to an active session.'});
      return;
    }

    const session = this.sessions.get(meta.sessionId);
    if (!session) {
      sendJson(ws, {type: 'error', code: 'SESSION_NOT_FOUND', message: 'Session not found or expired.'});
      return;
    }

    const signalType = msg.signalType;
    if (signalType !== 'offer' && signalType !== 'answer' && signalType !== 'ice') {
      sendJson(ws, {type: 'error', code: 'INVALID_SIGNAL', message: 'Invalid WebRTC signal type.'});
      return;
    }

    if (meta.role === 'sender' && session.senderWs === ws) {
      const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
      const receiver = session.receivers.get(targetId);
      if (!receiver || receiver.status === 'pending') {
        sendJson(ws, {type: 'error', code: 'RECEIVER_NOT_APPROVED', message: 'Target receiver is not approved.'});
        return;
      }
      sendJson(receiver.ws, {
        type: 'signal',
        fromId: 'sender',
        signalType,
        data: msg.data,
      });
    } else if (meta.role === 'receiver' && meta.receiverId) {
      const receiver = session.receivers.get(meta.receiverId);
      if (!receiver || receiver.status === 'pending') {
        sendJson(ws, {type: 'error', code: 'NOT_APPROVED', message: 'Waiting for sender approval.'});
        return;
      }
      sendJson(session.senderWs, {
        type: 'signal',
        fromId: meta.receiverId,
        signalType,
        data: msg.data,
      });
    }
  }

  private onTransferCompleted(meta: SocketMeta): void {
    if (!meta.sessionId || !meta.receiverId) return;
    const session = this.sessions.get(meta.sessionId);
    if (!session) return;
    const receiver = session.receivers.get(meta.receiverId);
    if (receiver) {
      receiver.status = 'completed';
    }
    if (session.oneTimeAccess) {
      session.oneTimeUsed = true;
    }
  }

  private onLeaveSession(ws: WebSocket, meta: SocketMeta): void {
    if (!meta.sessionId) return;
    const session = this.sessions.get(meta.sessionId);
    if (session && meta.role === 'receiver' && meta.receiverId) {
      session.receivers.delete(meta.receiverId);
      sendJson(session.senderWs, {
        type: 'receiver_left',
        sessionId: session.id,
        receiverId: meta.receiverId,
      });
    }
    meta.sessionId = undefined;
    meta.receiverId = undefined;
    meta.role = undefined;
    sendJson(ws, {type: 'left_session'});
  }
}
