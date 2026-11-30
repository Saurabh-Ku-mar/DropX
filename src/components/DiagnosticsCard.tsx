import React, {useState} from 'react';
import {Activity, CheckCircle2, RefreshCw, AlertTriangle, Server} from 'lucide-react';
import {isWebCryptoAvailable} from '../lib/crypto';
import {formatBytes} from '../lib/format';
import {checkWebRtcSupport, fetchIceConfig, getSignalingWebSocketUrl} from '../lib/transferEngine';

interface DiagnosticReport {
  webrtcSupported: boolean;
  webCryptoSupported: boolean;
  opfsSupported: boolean;
  storageAvailableBytes?: number;
  signalingLatencyMs?: number;
  signalingError?: string;
  stunConfigured: boolean;
  turnConfigured: boolean;
  gatheredCandidates: {host: number; srflx: number; relay: number};
}

export const DiagnosticsCard: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<DiagnosticReport | null>(null);

  const runDiagnostics = async () => {
    setRunning(true);
    const webrtc = checkWebRtcSupport();
    const webCrypto = isWebCryptoAvailable();
    const opfs = Boolean(navigator.storage?.getDirectory);

    let storageAvailableBytes: number | undefined;
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        if (typeof est.quota === 'number' && typeof est.usage === 'number') {
          storageAvailableBytes = Math.max(0, est.quota - est.usage);
        }
      }
    } catch {
      // Ignore
    }

    // Measure signaling WebSocket RTT
    let signalingLatencyMs: number | undefined;
    let signalingError: string | undefined;
    try {
      signalingLatencyMs = await new Promise<number>((resolve, reject) => {
        const ws = new WebSocket(getSignalingWebSocketUrl());
        const timeout = setTimeout(() => {
          ws.close();
          reject(new Error('Signaling timeout'));
        }, 5000);
        ws.onopen = () => {
          const t0 = performance.now();
          ws.send(JSON.stringify({type: 'ping'}));
          ws.onmessage = () => {
            clearTimeout(timeout);
            const rtt = Math.round(performance.now() - t0);
            ws.close();
            resolve(rtt);
          };
        };
        ws.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('WebSocket failed'));
        };
      });
    } catch (err) {
      signalingError = err instanceof Error ? err.message : 'Unavailable';
    }

    const iceConfig = await fetchIceConfig('long-distance');
    const gatheredCandidates = {host: 0, srflx: 0, relay: 0};

    if (webrtc.supported) {
      await new Promise<void>((resolve) => {
        const pc = new RTCPeerConnection({iceServers: iceConfig.iceServers});
        pc.createDataChannel('diag');
        const timeout = setTimeout(() => {
          pc.close();
          resolve();
        }, 3000);

        pc.onicecandidate = (evt) => {
          if (!evt.candidate) {
            clearTimeout(timeout);
            pc.close();
            resolve();
            return;
          }
          const cand = evt.candidate.candidate;
          if (cand.includes(' typ host ')) gatheredCandidates.host += 1;
          else if (cand.includes(' typ srflx ')) gatheredCandidates.srflx += 1;
          else if (cand.includes(' typ relay ')) gatheredCandidates.relay += 1;
        };

        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .catch(() => {
            clearTimeout(timeout);
            pc.close();
            resolve();
          });
      });
    }

    setReport({
      webrtcSupported: webrtc.supported,
      webCryptoSupported: webCrypto,
      opfsSupported: opfs,
      storageAvailableBytes,
      signalingLatencyMs,
      signalingError,
      stunConfigured: iceConfig.stunConfigured,
      turnConfigured: iceConfig.turnConfigured,
      gatheredCandidates,
    });
    setRunning(false);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              Live Network & WebRTC Diagnostics
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Test real signaling latency, ICE candidate gathering, STUN/TURN availability, and OPFS disk streaming.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void runDiagnostics()}
          disabled={running}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
          <span>{running ? 'Running Probe...' : 'Run Network Check'}</span>
        </button>
      </div>

      {report && (
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Browser Capabilities</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {report.webrtcSupported && report.webCryptoSupported ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              )}
              <span>WebRTC {report.webrtcSupported ? 'Ready' : 'Unsupported'}</span>
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              AES-GCM: {report.webCryptoSupported ? 'Yes' : 'No'} · OPFS: {report.opfsSupported ? 'Yes' : 'Fallback'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Signaling Server</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {typeof report.signalingLatencyMs === 'number'
                ? `${report.signalingLatencyMs} ms RTT`
                : report.signalingError || 'Error'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              WebSocket /ws handshake
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">ICE Candidates Gathered</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              Host: {report.gatheredCandidates.host} · STUN: {report.gatheredCandidates.srflx} · TURN: {report.gatheredCandidates.relay}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              <Server className="h-3 w-3" />
              <span>TURN {report.turnConfigured ? 'Configured' : 'Not configured (STUN only)'}</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Available Browser Storage</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {typeof report.storageAvailableBytes === 'number'
                ? formatBytes(report.storageAvailableBytes)
                : 'Unknown'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              Used for streaming reception
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
