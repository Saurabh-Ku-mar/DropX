import {
  decryptChunk,
  deriveAesGcmKey,
  encryptChunk,
  exportPublicKeyJwk,
  generateEcdhKeyPair,
  isWebCryptoAvailable,
} from './crypto';
import {addTransferHistoryRecord} from './history';
import {IncrementalSHA256} from './sha256';

export type TransferMode = 'local' | 'long-distance';

export type ConnectionPathType =
  | 'detecting'
  | 'direct-local'
  | 'direct-p2p'
  | 'relayed-turn'
  | 'unknown';

export type PeerTransferStatus =
  | 'pending-approval'
  | 'connecting'
  | 'key-exchange'
  | 'transferring'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'disconnected'
  | 'error';

export interface SelectedFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  relativePath?: string;
}

export interface RemoteFileMeta {
  id: string;
  name: string;
  size: number;
  type: string;
  relativePath?: string;
}

export interface ReceiverPeerState {
  id: string;
  deviceName: string;
  status: PeerTransferStatus;
  connectionPath: ConnectionPathType;
  localCandidateType?: string;
  remoteCandidateType?: string;
  rttMs?: number;
  bytesTransferred: number;
  totalBytes: number;
  speedBps: number;
  etaSeconds: number;
  currentFileIndex: number;
  currentFileName: string;
  error?: string;
  startedAt?: number;
}

export interface ReceivedFileResult {
  id: string;
  name: string;
  size: number;
  type: string;
  relativePath?: string;
  sha256Expected: string;
  sha256Actual: string;
  verified: boolean;
  downloadUrl?: string;
  opfsFileName?: string;
  receivedAt: number;
}

export interface IceServerConfigResponse {
  mode: TransferMode;
  iceServers: RTCIceServer[];
  stunConfigured: boolean;
  turnConfigured: boolean;
}

export interface SenderSessionOptions {
  mode: TransferMode;
  deviceName: string;
  e2eeEnabled: boolean;
  requireApproval: boolean;
  oneTimeAccess: boolean;
  maxReceivers: number;
  ttlMinutes: number;
  password?: string;
}

export function checkWebRtcSupport(): {supported: boolean; reason?: string} {
  if (typeof window === 'undefined') {
    return {supported: false, reason: 'Not running in a browser environment.'};
  }
  if (!window.RTCPeerConnection) {
    return {
      supported: false,
      reason: 'Your browser does not support WebRTC DataChannels. Please update to a modern Chrome, Firefox, Safari, or Edge browser.',
    };
  }
  if (!window.WebSocket) {
    return {
      supported: false,
      reason: 'Your browser does not support WebSockets required for peer signaling.',
    };
  }
  return {supported: true};
}

export function getSignalingWebSocketUrl(mode: TransferMode = 'long-distance'): string {
  // Local mode must use the CSC computer's LAN-hosted signaling server.
  // Long-distance mode keeps the existing Render WebSocket endpoint.
  if (mode === 'local') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
  const configured = import.meta.env.VITE_SIGNALING_URL as string | undefined;
  if (configured && configured.trim()) return configured.trim();
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export async function fetchIceConfig(mode: TransferMode): Promise<IceServerConfigResponse> {
  try {
    const res = await fetch(`/api/ice-config?mode=${encodeURIComponent(mode)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as IceServerConfigResponse;
  } catch {
    if (mode === 'local') {
      return {mode: 'local', iceServers: [], stunConfigured: false, turnConfigured: false};
    }
    const rawStun =
      (import.meta.env.VITE_STUN_URL as string | undefined) ||
      'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302';
    const urls = rawStun
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      mode: 'long-distance',
      iceServers: urls.length > 0 ? [{urls}] : [],
      stunConfigured: urls.length > 0,
      turnConfigured: false,
    };
  }
}

export async function inspectConnectionPath(pc: RTCPeerConnection): Promise<{
  path: ConnectionPathType;
  localType?: string;
  remoteType?: string;
  rttMs?: number;
}> {
  try {
    const stats = await pc.getStats();
    interface CandidatePairReport {
      state?: string;
      nominated?: boolean;
      localCandidateId?: string;
      remoteCandidateId?: string;
      currentRoundTripTime?: number;
    }
    let activePair: CandidatePairReport | null = null;

    const candidates = new Map<string, {candidateType?: string; protocol?: string}>();

    stats.forEach((report) => {
      if (report.type === 'local-candidate' || report.type === 'remote-candidate') {
        const rec = report as unknown as {id: string; candidateType?: string; protocol?: string};
        candidates.set(rec.id, {candidateType: rec.candidateType, protocol: rec.protocol});
      }
      if (report.type === 'candidate-pair') {
        const pair = report as unknown as CandidatePairReport;
        if (pair.state === 'succeeded' && (pair.nominated || !activePair)) {
          activePair = pair;
        }
      }
    });

    if (!activePair) {
      return {path: 'detecting'};
    }

    const pair = activePair as CandidatePairReport;
    const local = pair.localCandidateId ? candidates.get(pair.localCandidateId) : undefined;
    const remote = pair.remoteCandidateId ? candidates.get(pair.remoteCandidateId) : undefined;
    const localType = local?.candidateType;
    const remoteType = remote?.candidateType;
    const rttMs =
      typeof pair.currentRoundTripTime === 'number'
        ? Math.round(pair.currentRoundTripTime * 1000)
        : undefined;

    if (localType === 'relay' || remoteType === 'relay') {
      return {path: 'relayed-turn', localType, remoteType, rttMs};
    }
    if (localType === 'host' && remoteType === 'host') {
      return {path: 'direct-local', localType, remoteType, rttMs};
    }
    if (localType || remoteType) {
      return {path: 'direct-p2p', localType, remoteType, rttMs};
    }
    return {path: 'unknown', localType, remoteType, rttMs};
  } catch {
    return {path: 'unknown'};
  }
}

function buildBinaryFrame(fileIndex: number, chunkSeq: number, payload: Uint8Array): ArrayBuffer {
  const frame = new ArrayBuffer(8 + payload.byteLength);
  const view = new DataView(frame);
  view.setUint32(0, fileIndex, false);
  view.setUint32(4, chunkSeq, false);
  new Uint8Array(frame, 8).set(payload);
  return frame;
}

function parseBinaryFrame(buffer: ArrayBuffer): {
  fileIndex: number;
  chunkSeq: number;
  payload: Uint8Array;
} {
  const view = new DataView(buffer);
  const fileIndex = view.getUint32(0, false);
  const chunkSeq = view.getUint32(4, false);
  const payload = new Uint8Array(buffer, 8);
  return {fileIndex, chunkSeq, payload};
}

function waitForBufferedAmountLow(dc: RTCDataChannel, threshold: number, isAborted: () => boolean): Promise<void> {
  if (dc.bufferedAmount <= threshold || dc.readyState !== 'open' || isAborted()) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      dc.removeEventListener('bufferedamountlow', onLow);
      dc.removeEventListener('close', finish);
      clearInterval(checkTimer);
      resolve();
    };
    const onLow = () => {
      if (dc.bufferedAmount <= threshold) finish();
    };
    dc.bufferedAmountLowThreshold = threshold;
    dc.addEventListener('bufferedamountlow', onLow);
    dc.addEventListener('close', finish);
    const checkTimer = setInterval(() => {
      if (dc.bufferedAmount <= threshold || dc.readyState !== 'open' || isAborted()) {
        finish();
      }
    }, 50);
  });
}

// ============================================================================
// SENDER ENGINE
// ============================================================================

interface InternalSenderPeer {
  id: string;
  deviceName: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel;
  aesKey?: CryptoKey;
  ecdhKeyPair?: CryptoKeyPair;
  paused: boolean;
  cancelled: boolean;
  statsTimer?: ReturnType<typeof setInterval>;
  lastSampleTime: number;
  lastSampleBytes: number;
  state: ReceiverPeerState;
  resumeResolver?: () => void;
  keyReadyResolver?: () => void;
}

export interface SenderCallbacks {
  onSessionCreated: (info: {sessionId: string; expiresAt: number}) => void;
  onSessionRegenerated: (info: {sessionId: string; expiresAt: number}) => void;
  onSessionEnded: (reason: string) => void;
  onPeersUpdated: (peers: ReceiverPeerState[]) => void;
  onError: (message: string) => void;
}

export class SenderTransferEngine {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private sessionId = '';
  private hostToken = '';
  private files: SelectedFileItem[] = [];
  private options: SenderSessionOptions;
  private callbacks: SenderCallbacks;
  private peers = new Map<string, InternalSenderPeer>();
  private closed = false;

  constructor(files: SelectedFileItem[], options: SenderSessionOptions, callbacks: SenderCallbacks) {
    this.files = files;
    this.options = options;
    this.callbacks = callbacks;
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public start(): void {
    const support = checkWebRtcSupport();
    if (!support.supported) {
      this.callbacks.onError(support.reason || 'WebRTC is unsupported.');
      return;
    }

    const wsUrl = getSignalingWebSocketUrl(this.options.mode);
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.closed) return;
      ws.send(
        JSON.stringify({
          type: 'create_session',
          mode: this.options.mode,
          deviceName: this.options.deviceName,
          files: this.files.map((f) => ({
            id: f.id,
            name: f.name,
            size: f.size,
            type: f.type,
            relativePath: f.relativePath,
          })),
          e2eeEnabled: this.options.e2eeEnabled && isWebCryptoAvailable(),
          requireApproval: this.options.requireApproval,
          oneTimeAccess: this.options.oneTimeAccess,
          maxReceivers: this.options.maxReceivers,
          ttlMinutes: this.options.ttlMinutes,
          password: this.options.password || undefined,
        })
      );

      this.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({type: 'ping'}));
        }
      }, 25_000);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        this.handleSignalingMessage(msg);
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onerror = () => {
      if (!this.closed) {
        this.callbacks.onError('Could not connect to the DROPX signaling server. Check your network connection.');
      }
    };

    ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      if (!this.closed && this.sessionId) {
        this.callbacks.onSessionEnded('Signaling connection closed.');
      }
    };
  }

  private handleSignalingMessage(msg: Record<string, unknown>): void {
    switch (msg.type) {
      case 'session_created':
        this.sessionId = String(msg.sessionId);
        this.hostToken = String(msg.hostToken);
        this.callbacks.onSessionCreated({
          sessionId: this.sessionId,
          expiresAt: Number(msg.expiresAt),
        });
        break;

      case 'session_regenerated':
        this.sessionId = String(msg.sessionId);
        this.cleanupAllPeers();
        this.callbacks.onSessionRegenerated({
          sessionId: this.sessionId,
          expiresAt: Number(msg.expiresAt),
        });
        break;

      case 'session_expired':
      case 'session_revoked':
        this.cleanupAllPeers();
        this.callbacks.onSessionEnded(String(msg.reason || 'Session ended.'));
        break;

      case 'receiver_joined': {
        const r = msg.receiver as {id: string; deviceName: string; status: string};
        if (!r) break;
        const totalBytes = this.files.reduce((sum, f) => sum + f.size, 0);
        const placeholderState: ReceiverPeerState = {
          id: r.id,
          deviceName: r.deviceName,
          status: r.status === 'approved' ? 'connecting' : 'pending-approval',
          connectionPath: 'detecting',
          bytesTransferred: 0,
          totalBytes,
          speedBps: 0,
          etaSeconds: 0,
          currentFileIndex: 0,
          currentFileName: this.files[0]?.name || '',
        };
        if (r.status === 'approved') {
          void this.initiatePeerConnection(r.id, r.deviceName);
        } else {
          const fakePeer = {
            id: r.id,
            deviceName: r.deviceName,
            state: placeholderState,
          } as InternalSenderPeer;
          this.peers.set(r.id, fakePeer);
          this.emitPeers();
        }
        break;
      }

      case 'receiver_status_updated': {
        if (msg.status === 'approved') {
          const receiverId = String(msg.receiverId);
          const existing = this.peers.get(receiverId);
          const deviceName = existing?.deviceName || 'Receiver Device';
          void this.initiatePeerConnection(receiverId, deviceName);
        }
        break;
      }

      case 'receiver_left': {
        const receiverId = String(msg.receiverId);
        this.removePeer(receiverId, 'Receiver disconnected');
        break;
      }

      case 'signal': {
        const fromId = String(msg.fromId || '');
        const peer = this.peers.get(fromId);
        if (!peer || !peer.pc) break;
        const signalType = String(msg.signalType);
        const data = msg.data;
        if (signalType === 'answer' && data) {
          void peer.pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
        } else if (signalType === 'ice' && data) {
          void peer.pc.addIceCandidate(new RTCIceCandidate(data as RTCIceCandidateInit)).catch(() => {});
        }
        break;
      }

      case 'error':
        this.callbacks.onError(String(msg.message || 'Signaling error occurred.'));
        break;
    }
  }

  public approveReceiver(receiverId: string): void {
    this.sendSignalControl({type: 'approve_receiver', sessionId: this.sessionId, hostToken: this.hostToken, receiverId});
  }

  public rejectReceiver(receiverId: string): void {
    this.sendSignalControl({type: 'reject_receiver', sessionId: this.sessionId, hostToken: this.hostToken, receiverId});
    this.peers.delete(receiverId);
    this.emitPeers();
  }

  public disconnectReceiver(receiverId: string): void {
    this.sendSignalControl({
      type: 'disconnect_receiver',
      sessionId: this.sessionId,
      hostToken: this.hostToken,
      receiverId,
    });
    this.removePeer(receiverId, 'Disconnected by sender');
  }

  public pauseReceiver(receiverId: string): void {
    const peer = this.peers.get(receiverId);
    if (!peer || !peer.dc) return;
    peer.paused = true;
    peer.state.status = 'paused';
    peer.state.speedBps = 0;
    if (peer.dc.readyState === 'open') {
      peer.dc.send(JSON.stringify({type: 'pause'}));
    }
    this.emitPeers();
  }

  public resumeReceiver(receiverId: string): void {
    const peer = this.peers.get(receiverId);
    if (!peer || !peer.dc) return;
    peer.paused = false;
    peer.state.status = 'transferring';
    peer.lastSampleTime = performance.now();
    peer.lastSampleBytes = peer.state.bytesTransferred;
    if (peer.dc.readyState === 'open') {
      peer.dc.send(JSON.stringify({type: 'resume'}));
    }
    if (peer.resumeResolver) {
      const r = peer.resumeResolver;
      peer.resumeResolver = undefined;
      r();
    }
    this.emitPeers();
  }

  public cancelReceiver(receiverId: string): void {
    const peer = this.peers.get(receiverId);
    if (!peer) return;
    peer.cancelled = true;
    peer.paused = false;
    if (peer.resumeResolver) peer.resumeResolver();
    if (peer.dc?.readyState === 'open') {
      peer.dc.send(JSON.stringify({type: 'cancel'}));
    }
    peer.state.status = 'cancelled';
    peer.state.speedBps = 0;
    this.recordHistory(peer, 'cancelled');
    this.emitPeers();
  }

  public regenerateCode(): void {
    this.sendSignalControl({
      type: 'regenerate_session',
      sessionId: this.sessionId,
      hostToken: this.hostToken,
    });
  }

  public revokeSession(): void {
    this.sendSignalControl({
      type: 'revoke_session',
      sessionId: this.sessionId,
      hostToken: this.hostToken,
    });
    this.destroy();
  }

  public destroy(): void {
    this.closed = true;
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.cleanupAllPeers();
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) {
      this.ws.close();
    }
  }

  private sendSignalControl(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private async initiatePeerConnection(receiverId: string, deviceName: string): Promise<void> {
    const iceConfig = await fetchIceConfig(this.options.mode);
    const pc = new RTCPeerConnection({
      iceServers: iceConfig.iceServers,
      iceCandidatePoolSize: 2,
    });

    const dc = pc.createDataChannel('dropx-transfer', {ordered: true});
    dc.binaryType = 'arraybuffer';

    const totalBytes = this.files.reduce((sum, f) => sum + f.size, 0);
    const peer: InternalSenderPeer = {
      id: receiverId,
      deviceName,
      pc,
      dc,
      paused: false,
      cancelled: false,
      lastSampleTime: performance.now(),
      lastSampleBytes: 0,
      state: {
        id: receiverId,
        deviceName,
        status: 'connecting',
        connectionPath: 'detecting',
        bytesTransferred: 0,
        totalBytes,
        speedBps: 0,
        etaSeconds: 0,
        currentFileIndex: 0,
        currentFileName: this.files[0]?.name || '',
      },
    };
    this.peers.set(receiverId, peer);
    this.emitPeers();

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.sendSignalControl({
          type: 'signal',
          targetId: receiverId,
          signalType: 'ice',
          data: evt.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        if (peer.state.status !== 'completed' && peer.state.status !== 'cancelled') {
          peer.cancelled = true;
          peer.state.status = 'error';
          peer.state.error =
            this.options.mode === 'local'
              ? 'Direct local peer connection failed. Ensure both devices are on the same Wi-Fi/hotspot without client isolation, or try Long-Distance mode.'
              : 'WebRTC connection failed. A strict NAT or firewall may require a TURN relay server.';
          peer.state.speedBps = 0;
          this.recordHistory(peer, 'failed');
          this.emitPeers();
        }
      } else if (pc.connectionState === 'disconnected') {
        if (peer.state.status === 'transferring') {
          peer.state.status = 'disconnected';
          peer.state.speedBps = 0;
          this.emitPeers();
        }
      }
    };

    dc.onopen = () => {
      void this.runSenderTransfer(peer);
    };

    dc.onmessage = (evt) => {
      if (typeof evt.data !== 'string') return;
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'e2ee_ack' && msg.publicKeyJwk && peer.ecdhKeyPair) {
          void deriveAesGcmKey(peer.ecdhKeyPair.privateKey, msg.publicKeyJwk, this.sessionId).then((key) => {
            peer.aesKey = key;
            if (peer.keyReadyResolver) {
              peer.keyReadyResolver();
              peer.keyReadyResolver = undefined;
            }
          });
        } else if (msg.type === 'pause') {
          peer.paused = true;
          peer.state.status = 'paused';
          peer.state.speedBps = 0;
          this.emitPeers();
        } else if (msg.type === 'resume') {
          peer.paused = false;
          peer.state.status = 'transferring';
          peer.lastSampleTime = performance.now();
          peer.lastSampleBytes = peer.state.bytesTransferred;
          if (peer.resumeResolver) {
            peer.resumeResolver();
            peer.resumeResolver = undefined;
          }
          this.emitPeers();
        } else if (msg.type === 'cancel') {
          peer.cancelled = true;
          peer.state.status = 'cancelled';
          peer.state.error = 'Receiver cancelled the transfer.';
          peer.state.speedBps = 0;
          if (peer.resumeResolver) peer.resumeResolver();
          this.recordHistory(peer, 'cancelled');
          this.emitPeers();
        }
      } catch {
        // Ignore
      }
    };

    peer.statsTimer = setInterval(async () => {
      if (!this.peers.has(receiverId) || pc.connectionState === 'closed') return;
      const diag = await inspectConnectionPath(pc);
      peer.state.connectionPath = diag.path;
      peer.state.localCandidateType = diag.localType;
      peer.state.remoteCandidateType = diag.remoteType;
      peer.state.rttMs = diag.rttMs;

      if (peer.state.status === 'transferring') {
        const now = performance.now();
        const dt = (now - peer.lastSampleTime) / 1000;
        if (dt >= 0.4) {
          const deltaBytes = peer.state.bytesTransferred - peer.lastSampleBytes;
          const speed = Math.max(0, deltaBytes / dt);
          peer.state.speedBps = speed;
          const rem = Math.max(0, peer.state.totalBytes - peer.state.bytesTransferred);
          peer.state.etaSeconds = speed > 0 ? rem / speed : 0;
          peer.lastSampleTime = now;
          peer.lastSampleBytes = peer.state.bytesTransferred;
        }
      }
      this.emitPeers();
    }, 800);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.sendSignalControl({
        type: 'signal',
        targetId: receiverId,
        signalType: 'offer',
        data: pc.localDescription,
      });
    } catch (err) {
      peer.state.status = 'error';
      peer.state.error = err instanceof Error ? err.message : 'Failed to create WebRTC offer.';
      this.emitPeers();
    }
  }

  private async runSenderTransfer(peer: InternalSenderPeer): Promise<void> {
    const dc = peer.dc;
    const useE2ee = this.options.e2eeEnabled && isWebCryptoAvailable();

    if (useE2ee) {
      peer.state.status = 'key-exchange';
      this.emitPeers();
      peer.ecdhKeyPair = await generateEcdhKeyPair();
      const pubJwk = await exportPublicKeyJwk(peer.ecdhKeyPair.publicKey);
      await new Promise<void>((resolve) => {
        peer.keyReadyResolver = resolve;
        dc.send(JSON.stringify({type: 'e2ee_init', publicKeyJwk: pubJwk}));
      });
    }

    if (peer.cancelled || dc.readyState !== 'open') return;

    peer.state.status = 'transferring';
    peer.state.startedAt = Date.now();
    peer.lastSampleTime = performance.now();
    peer.lastSampleBytes = 0;
    this.emitPeers();

    dc.send(
      JSON.stringify({
        type: 'transfer_manifest',
        e2ee: useE2ee,
        totalBytes: peer.state.totalBytes,
        files: this.files.map((f) => ({
          id: f.id,
          name: f.name,
          size: f.size,
          type: f.type,
          relativePath: f.relativePath,
        })),
      })
    );

    const HIGH_WATER = 1024 * 1024;
    const LOW_WATER = 256 * 1024;
    let chunkSize = 64 * 1024;

    try {
      for (let fileIndex = 0; fileIndex < this.files.length; fileIndex++) {
        if (peer.cancelled || dc.readyState !== 'open') break;

        const item = this.files[fileIndex];
        peer.state.currentFileIndex = fileIndex;
        peer.state.currentFileName = item.name;
        this.emitPeers();

        dc.send(
          JSON.stringify({
            type: 'file_start',
            fileIndex,
            id: item.id,
            name: item.name,
            size: item.size,
            mimeType: item.type,
            relativePath: item.relativePath,
          })
        );

        const hasher = new IncrementalSHA256();
        let offset = 0;
        let chunkSeq = 0;

        while (offset < item.size) {
          if (peer.cancelled || dc.readyState !== 'open') break;

          if (peer.paused) {
            await new Promise<void>((resolve) => {
              peer.resumeResolver = resolve;
            });
            continue;
          }

          if (dc.bufferedAmount > HIGH_WATER) {
            await waitForBufferedAmountLow(dc, LOW_WATER, () => peer.cancelled || this.closed);
            if (peer.cancelled || dc.readyState !== 'open') break;
          }

          const end = Math.min(offset + chunkSize, item.size);
          let buf: ArrayBuffer;
          try {
            buf = await item.file.slice(offset, end).arrayBuffer();
          } catch {
            throw new Error(`Could not read file "${item.name}". File access may have been revoked.`);
          }

          const rawBytes = new Uint8Array(buf);
          hasher.update(rawBytes);

          const payload = peer.aesKey ? await encryptChunk(peer.aesKey, buf) : rawBytes;
          const frame = buildBinaryFrame(fileIndex, chunkSeq, payload);
          dc.send(frame);

          offset = end;
          chunkSeq += 1;
          peer.state.bytesTransferred += rawBytes.byteLength;

          // Adapt chunk size based on DataChannel buffer pressure
          if (dc.bufferedAmount < 64 * 1024 && chunkSize < 128 * 1024) {
            chunkSize = 128 * 1024;
          } else if (dc.bufferedAmount > 512 * 1024 && chunkSize > 32 * 1024) {
            chunkSize = 32 * 1024;
          }
        }

        if (peer.cancelled || dc.readyState !== 'open') break;

        const sha256 = hasher.digestHex();
        dc.send(JSON.stringify({type: 'file_end', fileIndex, sha256}));
      }

      if (!peer.cancelled && dc.readyState === 'open') {
        // Wait for remaining buffered data to flush before marking complete
        await waitForBufferedAmountLow(dc, 0, () => peer.cancelled || this.closed);
        dc.send(
          JSON.stringify({
            type: 'transfer_complete',
            totalFiles: this.files.length,
            totalBytes: peer.state.totalBytes,
          })
        );
        peer.state.status = 'completed';
        peer.state.speedBps = 0;
        peer.state.etaSeconds = 0;
        this.recordHistory(peer, 'completed');
        this.emitPeers();
      }
    } catch (err) {
      peer.state.status = 'error';
      peer.state.error = err instanceof Error ? err.message : 'Transfer error occurred.';
      peer.state.speedBps = 0;
      this.recordHistory(peer, 'failed');
      this.emitPeers();
    }
  }

  private recordHistory(peer: InternalSenderPeer, status: 'completed' | 'cancelled' | 'failed'): void {
    const durationMs = peer.state.startedAt ? Date.now() - peer.state.startedAt : 0;
    const label =
      this.files.length === 1
        ? this.files[0].name
        : `${this.files[0]?.name || 'Files'} (+${this.files.length - 1} more)`;
    addTransferHistoryRecord({
      id: `${this.sessionId}-${peer.id}-${Date.now()}`,
      fileName: label,
      fileSize: peer.state.totalBytes,
      fileCount: this.files.length,
      direction: 'sent',
      status,
      durationMs,
      timestamp: Date.now(),
      peerName: peer.deviceName,
      mode: this.options.mode,
      connectionType: peer.state.connectionPath,
      verified: status === 'completed',
    });
  }

  private removePeer(receiverId: string, reason: string): void {
    const peer = this.peers.get(receiverId);
    if (!peer) return;
    peer.cancelled = true;
    if (peer.resumeResolver) peer.resumeResolver();
    if (peer.statsTimer) clearInterval(peer.statsTimer);
    try {
      peer.dc?.close();
      peer.pc?.close();
    } catch {
      // Ignore
    }
    if (peer.state.status !== 'completed') {
      peer.state.status = 'disconnected';
      peer.state.error = reason;
      peer.state.speedBps = 0;
    }
    this.emitPeers();
  }

  private cleanupAllPeers(): void {
    for (const peer of this.peers.values()) {
      peer.cancelled = true;
      if (peer.resumeResolver) peer.resumeResolver();
      if (peer.statsTimer) clearInterval(peer.statsTimer);
      try {
        peer.dc?.close();
        peer.pc?.close();
      } catch {
        // Ignore
      }
    }
    this.peers.clear();
    this.emitPeers();
  }

  private emitPeers(): void {
    this.callbacks.onPeersUpdated(Array.from(this.peers.values()).map((p) => ({...p.state})));
  }
}

// ============================================================================
// RECEIVER ENGINE
// ============================================================================

export interface ReceiverProgressState {
  status: PeerTransferStatus | 'joining' | 'password-required';
  sessionId: string;
  senderDeviceName: string;
  mode: TransferMode;
  e2eeEnabled: boolean;
  connectionPath: ConnectionPathType;
  localCandidateType?: string;
  remoteCandidateType?: string;
  rttMs?: number;
  files: RemoteFileMeta[];
  bytesTransferred: number;
  totalBytes: number;
  speedBps: number;
  etaSeconds: number;
  currentFileIndex: number;
  currentFileName: string;
  receivedFiles: ReceivedFileResult[];
  storageWarning?: string;
  error?: string;
  errorCode?: string;
}

interface ActiveFileWriter {
  fileIndex: number;
  meta: {id: string; name: string; size: number; mimeType: string; relativePath?: string};
  hasher: IncrementalSHA256;
  opfsWritable?: FileSystemWritableFileStream;
  opfsFileHandle?: FileSystemFileHandle;
  opfsTempName?: string;
  memoryChunks?: Uint8Array[];
}

export class ReceiverTransferEngine {
  private ws: WebSocket | null = null;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private aesKey?: CryptoKey;
  private closed = false;
  private startedAt?: number;
  private lastSampleTime = performance.now();
  private lastSampleBytes = 0;
  private activeWriter: ActiveFileWriter | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private createdObjectUrls: string[] = [];
  private opfsFiles: string[] = [];

  private state: ReceiverProgressState;
  private onStateChange: (state: ReceiverProgressState) => void;
  private deviceName: string;
  private mode: TransferMode;

  constructor(
    sessionId: string,
    deviceName: string,
    onStateChange: (state: ReceiverProgressState) => void,
    mode: TransferMode = 'long-distance'
  ) {
    this.deviceName = deviceName;
    this.onStateChange = onStateChange;
    this.mode = mode;
    this.state = {
      status: 'joining',
      sessionId,
      senderDeviceName: 'Sender Device',
      mode,
      e2eeEnabled: false,
      connectionPath: 'detecting',
      files: [],
      bytesTransferred: 0,
      totalBytes: 0,
      speedBps: 0,
      etaSeconds: 0,
      currentFileIndex: 0,
      currentFileName: '',
      receivedFiles: [],
    };
  }

  public connect(password?: string): void {
    const support = checkWebRtcSupport();
    if (!support.supported) {
      this.updateState({status: 'error', error: support.reason, errorCode: 'UNSUPPORTED_BROWSER'});
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'join_session',
          sessionId: this.state.sessionId,
          deviceName: this.deviceName,
          password,
        })
      );
      return;
    }

    const ws = new WebSocket(getSignalingWebSocketUrl(this.mode));
    this.ws = ws;

    ws.onopen = () => {
      if (this.closed) return;
      ws.send(
        JSON.stringify({
          type: 'join_session',
          sessionId: this.state.sessionId,
          deviceName: this.deviceName,
          password,
        })
      );

      this.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({type: 'ping'}));
        }
      }, 25_000);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        void this.handleSignalingMessage(msg);
      } catch {
        // Ignore
      }
    };

    ws.onerror = () => {
      if (!this.closed) {
        this.updateState({
          status: 'error',
          errorCode: 'SIGNALING_FAILED',
          error: 'Could not reach the DROPX signaling server.',
        });
      }
    };

    ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
    };
  }

  private async handleSignalingMessage(msg: Record<string, unknown>): Promise<void> {
    switch (msg.type) {
      case 'join_error': {
        const code = String(msg.code || 'JOIN_ERROR');
        if (code === 'PASSWORD_REQUIRED' || code === 'INVALID_PASSWORD') {
          this.updateState({
            status: 'password-required',
            errorCode: code,
            error: code === 'INVALID_PASSWORD' ? String(msg.message) : undefined,
          });
        } else {
          this.updateState({
            status: 'error',
            errorCode: code,
            error: String(msg.message || 'Could not join session.'),
          });
        }
        break;
      }

      case 'session_joined': {
        const files = (msg.files as RemoteFileMeta[]) || [];
        const totalBytes = files.reduce((s, f) => s + f.size, 0);
        const mode: TransferMode = msg.mode === 'local' ? 'local' : 'long-distance';
        const status = msg.status === 'pending' ? 'pending-approval' : 'connecting';

        // Check device storage capacity if supported
        let storageWarning: string | undefined;
        try {
          if (navigator.storage?.estimate) {
            const est = await navigator.storage.estimate();
            if (typeof est.quota === 'number' && typeof est.usage === 'number') {
              const available = est.quota - est.usage;
              if (totalBytes > 0 && available < totalBytes) {
                storageWarning = `Warning: Browser storage quota reports ${Math.round(available / (1024 * 1024))} MB available, which may be insufficient for this ${Math.round(totalBytes / (1024 * 1024))} MB transfer.`;
              }
            }
          }
        } catch {
          // Ignore estimate failures
        }

        this.updateState({
          status,
          senderDeviceName: String(msg.senderDeviceName || 'Sender Device'),
          mode,
          e2eeEnabled: Boolean(msg.e2eeEnabled),
          files,
          totalBytes,
          storageWarning,
          error: undefined,
          errorCode: undefined,
        });

        if (status === 'connecting') {
          await this.setupPeerConnection(mode);
        }
        break;
      }

      case 'receiver_approved':
        this.updateState({status: 'connecting'});
        await this.setupPeerConnection(this.state.mode);
        break;

      case 'receiver_rejected':
        this.updateState({
          status: 'error',
          errorCode: 'REJECTED',
          error: String(msg.message || 'The sender declined your connection request.'),
        });
        break;

      case 'receiver_disconnected':
      case 'sender_disconnected':
      case 'session_revoked':
      case 'session_expired':
        if (this.state.status !== 'completed') {
          this.updateState({
            status: 'disconnected',
            speedBps: 0,
            errorCode: String(msg.type).toUpperCase(),
            error: String(msg.reason || msg.message || 'The session was closed.'),
          });
        }
        break;

      case 'signal': {
        if (!this.pc) {
          await this.setupPeerConnection(this.state.mode);
        }
        if (!this.pc) break;
        const signalType = String(msg.signalType);
        const data = msg.data;
        if (signalType === 'offer' && data) {
          await this.pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
          const answer = await this.pc.createAnswer();
          await this.pc.setLocalDescription(answer);
          this.ws?.send(
            JSON.stringify({
              type: 'signal',
              signalType: 'answer',
              data: this.pc.localDescription,
            })
          );
        } else if (signalType === 'ice' && data) {
          await this.pc.addIceCandidate(new RTCIceCandidate(data as RTCIceCandidateInit)).catch(() => {});
        }
        break;
      }
    }
  }

  private async setupPeerConnection(mode: TransferMode): Promise<void> {
    if (this.pc) return;
    const iceConfig = await fetchIceConfig(mode);
    const pc = new RTCPeerConnection({
      iceServers: iceConfig.iceServers,
      iceCandidatePoolSize: 2,
    });
    this.pc = pc;

    pc.onicecandidate = (evt) => {
      if (evt.candidate && this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({
            type: 'signal',
            signalType: 'ice',
            data: evt.candidate.toJSON(),
          })
        );
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (this.state.status !== 'completed' && this.state.status !== 'cancelled') {
          this.updateState({
            status: 'error',
            speedBps: 0,
            errorCode: 'CONNECTION_FAILED',
            error:
              mode === 'local'
                ? 'Could not establish a local peer connection. Verify both devices share the same Wi-Fi/hotspot without client isolation.'
                : 'Peer connection failed due to NAT or firewall restrictions. Configuring a TURN relay can resolve strict network blocks.',
          });
        }
      } else if (pc.connectionState === 'disconnected' && this.state.status === 'transferring') {
        this.updateState({
          status: 'disconnected',
          speedBps: 0,
          errorCode: 'NETWORK_DISCONNECTED',
          error: 'Peer connection interrupted. Check your network connection.',
        });
      }
    };

    pc.ondatachannel = (evt) => {
      const dc = evt.channel;
      dc.binaryType = 'arraybuffer';
      this.dc = dc;

      dc.onmessage = (msgEvt) => {
        this.writeQueue = this.writeQueue.then(() => this.handleDataMessage(msgEvt.data)).catch((err) => {
          this.updateState({
            status: 'error',
            speedBps: 0,
            errorCode: 'WRITE_ERROR',
            error: err instanceof Error ? err.message : 'Failed while writing received file data.',
          });
        });
      };
    };

    this.statsTimer = setInterval(async () => {
      if (!this.pc || this.pc.connectionState === 'closed') return;
      const diag = await inspectConnectionPath(this.pc);
      let speedBps = this.state.speedBps;
      let etaSeconds = this.state.etaSeconds;
      if (this.state.status === 'transferring') {
        const now = performance.now();
        const dt = (now - this.lastSampleTime) / 1000;
        if (dt >= 0.4) {
          const delta = this.state.bytesTransferred - this.lastSampleBytes;
          speedBps = Math.max(0, delta / dt);
          const rem = Math.max(0, this.state.totalBytes - this.state.bytesTransferred);
          etaSeconds = speedBps > 0 ? rem / speedBps : 0;
          this.lastSampleTime = now;
          this.lastSampleBytes = this.state.bytesTransferred;
        }
      }
      this.updateState({
        connectionPath: diag.path,
        localCandidateType: diag.localType,
        remoteCandidateType: diag.remoteType,
        rttMs: diag.rttMs,
        speedBps,
        etaSeconds,
      });
    }, 800);
  }

  private async handleDataMessage(data: unknown): Promise<void> {
    if (typeof data === 'string') {
      const msg = JSON.parse(data) as Record<string, unknown>;
      switch (msg.type) {
        case 'e2ee_init': {
          this.updateState({status: 'key-exchange'});
          const pair = await generateEcdhKeyPair();
          const pubJwk = await exportPublicKeyJwk(pair.publicKey);
          this.aesKey = await deriveAesGcmKey(
            pair.privateKey,
            msg.publicKeyJwk as JsonWebKey,
            this.state.sessionId
          );
          this.dc?.send(JSON.stringify({type: 'e2ee_ack', publicKeyJwk: pubJwk}));
          break;
        }

        case 'transfer_manifest':
          this.startedAt = Date.now();
          this.lastSampleTime = performance.now();
          this.lastSampleBytes = 0;
          this.updateState({
            status: 'transferring',
            totalBytes: Number(msg.totalBytes || this.state.totalBytes),
          });
          break;

        case 'file_start': {
          const fileIndex = Number(msg.fileIndex);
          const meta = {
            id: String(msg.id),
            name: String(msg.name),
            size: Number(msg.size),
            mimeType: String(msg.mimeType || 'application/octet-stream'),
            relativePath: msg.relativePath ? String(msg.relativePath) : undefined,
          };
          this.updateState({
            currentFileIndex: fileIndex,
            currentFileName: meta.name,
          });
          await this.openFileWriter(fileIndex, meta);
          break;
        }

        case 'file_end': {
          const expectedSha = String(msg.sha256 || '');
          await this.finalizeCurrentFile(expectedSha);
          break;
        }

        case 'transfer_complete': {
          this.updateState({
            status: 'completed',
            speedBps: 0,
            etaSeconds: 0,
          });
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({type: 'transfer_completed'}));
          }
          this.recordHistory('completed');
          this.notifyCompletion();
          break;
        }

        case 'pause':
          this.updateState({status: 'paused', speedBps: 0});
          break;

        case 'resume':
          this.lastSampleTime = performance.now();
          this.lastSampleBytes = this.state.bytesTransferred;
          this.updateState({status: 'transferring'});
          break;

        case 'cancel':
          await this.abortWriter();
          this.updateState({
            status: 'cancelled',
            speedBps: 0,
            errorCode: 'SENDER_CANCELLED',
            error: 'Sender cancelled the transfer.',
          });
          this.recordHistory('cancelled');
          break;
      }
      return;
    }

    if (data instanceof ArrayBuffer) {
      const {payload} = parseBinaryFrame(data);
      const plainBytes = this.aesKey ? await decryptChunk(this.aesKey, payload) : payload;
      if (this.activeWriter) {
        this.activeWriter.hasher.update(plainBytes);
        if (this.activeWriter.opfsWritable) {
          const copy = new Uint8Array(plainBytes.byteLength);
          copy.set(plainBytes);
          await this.activeWriter.opfsWritable.write(copy);
        } else if (this.activeWriter.memoryChunks) {
          this.activeWriter.memoryChunks.push(new Uint8Array(plainBytes));
        }
      }
      this.updateState({
        bytesTransferred: this.state.bytesTransferred + plainBytes.byteLength,
      });
    }
  }

  private async openFileWriter(
    fileIndex: number,
    meta: ActiveFileWriter['meta']
  ): Promise<void> {
    const hasher = new IncrementalSHA256();
    try {
      if (navigator.storage?.getDirectory) {
        const root = await navigator.storage.getDirectory();
        const tempName = `dropx_${this.state.sessionId}_${fileIndex}_${Date.now()}`;
        const handle = await root.getFileHandle(tempName, {create: true});
        const writable = await handle.createWritable();
        this.opfsFiles.push(tempName);
        this.activeWriter = {
          fileIndex,
          meta,
          hasher,
          opfsWritable: writable,
          opfsFileHandle: handle,
          opfsTempName: tempName,
        };
        return;
      }
    } catch {
      // Fallback to in-memory chunk buffer when OPFS is restricted (e.g. private mode)
    }

    this.activeWriter = {
      fileIndex,
      meta,
      hasher,
      memoryChunks: [],
    };
  }

  private async finalizeCurrentFile(expectedSha256: string): Promise<void> {
    const writer = this.activeWriter;
    this.activeWriter = null;
    if (!writer) return;

    const actualSha = writer.hasher.digestHex();
    const verified = actualSha === expectedSha256;

    let downloadUrl: string | undefined;
    if (writer.opfsWritable && writer.opfsFileHandle) {
      await writer.opfsWritable.close();
      const diskFile = await writer.opfsFileHandle.getFile();
      downloadUrl = URL.createObjectURL(diskFile);
    } else if (writer.memoryChunks) {
      const parts = writer.memoryChunks.map((u8) => u8.buffer as ArrayBuffer);
      const blob = new Blob(parts, {type: writer.meta.mimeType || 'application/octet-stream'});
      downloadUrl = URL.createObjectURL(blob);
    }

    if (downloadUrl) {
      this.createdObjectUrls.push(downloadUrl);
    }

    const result: ReceivedFileResult = {
      id: writer.meta.id,
      name: writer.meta.name,
      size: writer.meta.size,
      type: writer.meta.mimeType,
      relativePath: writer.meta.relativePath,
      sha256Expected: expectedSha256,
      sha256Actual: actualSha,
      verified,
      downloadUrl,
      opfsFileName: writer.opfsTempName,
      receivedAt: Date.now(),
    };

    const updatedFiles = [...this.state.receivedFiles, result];
    this.updateState({
      receivedFiles: updatedFiles,
      error: !verified
        ? `Integrity verification failed for "${writer.meta.name}". File checksum did not match sender hash.`
        : this.state.error,
      errorCode: !verified ? 'INTEGRITY_FAILED' : this.state.errorCode,
    });

    if (verified && downloadUrl) {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = writer.meta.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }

  private async abortWriter(): Promise<void> {
    if (!this.activeWriter) return;
    try {
      await this.activeWriter.opfsWritable?.abort();
    } catch {
      // Ignore
    }
    this.activeWriter = null;
  }

  public pause(): void {
    if (this.dc?.readyState === 'open') {
      this.dc.send(JSON.stringify({type: 'pause'}));
    }
    this.updateState({status: 'paused', speedBps: 0});
  }

  public resume(): void {
    this.lastSampleTime = performance.now();
    this.lastSampleBytes = this.state.bytesTransferred;
    if (this.dc?.readyState === 'open') {
      this.dc.send(JSON.stringify({type: 'resume'}));
    }
    this.updateState({status: 'transferring'});
  }

  public cancel(): void {
    if (this.dc?.readyState === 'open') {
      this.dc.send(JSON.stringify({type: 'cancel'}));
    }
    void this.abortWriter();
    this.updateState({status: 'cancelled', speedBps: 0});
    this.recordHistory('cancelled');
  }

  private recordHistory(status: 'completed' | 'cancelled' | 'failed'): void {
    const durationMs = this.startedAt ? Date.now() - this.startedAt : 0;
    const files = this.state.files;
    const label =
      files.length === 1
        ? files[0].name
        : `${files[0]?.name || 'Received Files'} (+${Math.max(0, files.length - 1)} more)`;
    addTransferHistoryRecord({
      id: `${this.state.sessionId}-rx-${Date.now()}`,
      fileName: label,
      fileSize: this.state.totalBytes,
      fileCount: files.length,
      direction: 'received',
      status,
      durationMs,
      timestamp: Date.now(),
      peerName: this.state.senderDeviceName,
      mode: this.state.mode,
      connectionType: this.state.connectionPath,
      verified:
        status === 'completed' &&
        this.state.receivedFiles.length > 0 &&
        this.state.receivedFiles.every((f) => f.verified),
    });
  }

  private notifyCompletion(): void {
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      document.visibilityState === 'hidden'
    ) {
      new Notification('DROPX Transfer Complete', {
        body: `Received ${this.state.receivedFiles.length} file(s) from ${this.state.senderDeviceName}`,
      });
    }
  }

  public destroy(): void {
    this.closed = true;
    if (this.statsTimer) clearInterval(this.statsTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    void this.abortWriter();
    try {
      this.dc?.close();
      this.pc?.close();
    } catch {
      // Ignore
    }
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) {
      this.ws.send(JSON.stringify({type: 'leave_session'}));
      this.ws.close();
    }
    for (const url of this.createdObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.createdObjectUrls = [];
    void this.cleanupOpfs();
  }

  private async cleanupOpfs(): Promise<void> {
    if (this.opfsFiles.length === 0 || !navigator.storage?.getDirectory) return;
    try {
      const root = await navigator.storage.getDirectory();
      for (const name of this.opfsFiles) {
        await root.removeEntry(name).catch(() => {});
      }
    } catch {
      // Ignore
    }
    this.opfsFiles = [];
  }

  private updateState(partial: Partial<ReceiverProgressState>): void {
    this.state = {...this.state, ...partial};
    this.onStateChange(this.state);
  }
}
