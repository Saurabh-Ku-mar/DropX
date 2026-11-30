import React from 'react';
import {
  Activity,
  Check,
  Pause,
  Play,
  ShieldCheck,
  UserCheck,
  UserX,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import {useTransfer} from '../context/TransferContext';
import {formatBytes, formatDuration, formatSpeed} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {ConnectionPathType} from '../lib/transferEngine';

function formatConnectionLabel(path: ConnectionPathType, localType?: string, remoteType?: string): string {
  switch (path) {
    case 'direct-local':
      return 'Direct Local Network (Host)';
    case 'direct-p2p':
      return `Direct P2P (${localType || 'STUN'} → ${remoteType || 'STUN'})`;
    case 'relayed-turn':
      return 'Relayed via TURN Server';
    case 'detecting':
      return 'Negotiating ICE Path...';
    default:
      return 'Peer Path Unknown';
  }
}

export const TransferMonitor: React.FC = () => {
  const {t} = useI18n();
  const {
    senderSession,
    senderPeers,
    approveReceiver,
    rejectReceiver,
    disconnectReceiver,
    pauseSenderPeer,
    resumeSenderPeer,
    cancelSenderPeer,
    receiverState,
    pauseReceive,
    resumeReceive,
    cancelReceive,
  } = useTransfer();

  const hasActivity = Boolean(senderSession) || senderPeers.length > 0 || Boolean(receiverState);

  if (!hasActivity) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800/90 dark:bg-[#101A2B]">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-[#0B1220] dark:text-[#94A3B8]">
          <Activity className="h-5 w-5" />
        </div>
        <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
          {t.telemetry.idleTitle}
        </h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-[#94A3B8]">
          {t.telemetry.idleDesc}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* SENDING TRANSFER CARD(S) */}
      {(senderSession || senderPeers.length > 0) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Outgoing Transfer Session {senderSession ? `· ${senderSession.sessionId}` : ''}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Separate WebRTC DataChannel per receiver · Real-time metrics
              </p>
            </div>
            <span className="font-mono text-xs text-cyan-600 dark:text-[#06B6D4]">
              {senderPeers.length} connected peer(s)
            </span>
          </div>

          {senderPeers.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
              {t.send.waitingReceivers}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {senderPeers.map((peer) => {
                const pct =
                  peer.totalBytes > 0
                    ? Math.min(100, Math.round((peer.bytesTransferred / peer.totalBytes) * 100))
                    : peer.status === 'completed'
                      ? 100
                      : 0;
                const remaining = Math.max(0, peer.totalBytes - peer.bytesTransferred);

                return (
                  <div
                    key={peer.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1220]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          {peer.deviceName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
                          {formatConnectionLabel(peer.connectionPath, peer.localCandidateType, peer.remoteCandidateType)}
                          {typeof peer.rttMs === 'number' ? ` · RTT ${peer.rttMs} ms` : ''}
                        </p>
                      </div>

                      {peer.status === 'pending-approval' ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => approveReceiver(peer.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 dark:bg-[#22C55E] dark:text-[#070B14] cursor-pointer"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>{t.send.approve}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectReceiver(peer.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/20 dark:text-red-400 cursor-pointer"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            <span>{t.send.reject}</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {peer.status === 'transferring' && (
                            <button
                              type="button"
                              onClick={() => pauseSenderPeer(peer.id)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
                            >
                              <Pause className="h-3.5 w-3.5" />
                              <span>{t.telemetry.pause}</span>
                            </button>
                          )}
                          {peer.status === 'paused' && (
                            <button
                              type="button"
                              onClick={() => resumeSenderPeer(peer.id)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>{t.telemetry.resume}</span>
                            </button>
                          )}
                          {(peer.status === 'transferring' || peer.status === 'paused' || peer.status === 'connecting') && (
                            <button
                              type="button"
                              onClick={() => cancelSenderPeer(peer.id)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 text-xs font-medium text-red-600 hover:bg-red-500/20 dark:text-red-400 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{t.telemetry.cancel}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => disconnectReceiver(peer.id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 hover:text-red-500 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>{t.send.disconnect}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {peer.status === 'completed'
                            ? 'Transfer completed & verified'
                            : peer.currentFileName || 'Preparing stream...'}
                        </span>
                        <span className="font-mono font-semibold text-cyan-600 dark:text-[#06B6D4] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full transition-all duration-200 ${
                            peer.status === 'completed'
                              ? 'bg-emerald-500'
                              : peer.status === 'error' || peer.status === 'cancelled'
                                ? 'bg-red-500'
                                : 'bg-gradient-to-r from-cyan-500 to-blue-600'
                          }`}
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    </div>

                    {/* Real Metrics Grid */}
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3 sm:grid-cols-5 dark:border-slate-800/80">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.status}</p>
                        <p className="mt-0.5 text-xs font-semibold capitalize text-slate-900 dark:text-[#F8FAFC]">
                          {peer.status.replace('-', ' ')}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.speed}</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {formatSpeed(peer.speedBps)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.transferred}</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {formatBytes(peer.bytesTransferred)} / {formatBytes(peer.totalBytes)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.remaining}</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {formatBytes(remaining)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.eta}</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {peer.status === 'transferring' ? formatDuration(peer.etaSeconds) : '--'}
                        </p>
                      </div>
                    </div>

                    {peer.error && (
                      <p className="mt-3 text-xs text-red-600 dark:text-red-400">{peer.error}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* RECEIVING TRANSFER CARD */}
      {receiverState && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                Incoming Transfer · From {receiverState.senderDeviceName}
              </h3>
              <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                <Wifi className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
                <span>
                  {formatConnectionLabel(
                    receiverState.connectionPath,
                    receiverState.localCandidateType,
                    receiverState.remoteCandidateType
                  )}
                  {typeof receiverState.rttMs === 'number' ? ` · RTT ${receiverState.rttMs} ms` : ''}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              {receiverState.status === 'transferring' && (
                <button
                  type="button"
                  onClick={pauseReceive}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>{t.telemetry.pause}</span>
                </button>
              )}
              {receiverState.status === 'paused' && (
                <button
                  type="button"
                  onClick={resumeReceive}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{t.telemetry.resume}</span>
                </button>
              )}
              {(receiverState.status === 'transferring' ||
                receiverState.status === 'paused' ||
                receiverState.status === 'connecting') && (
                <button
                  type="button"
                  onClick={cancelReceive}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 text-xs font-medium text-red-600 hover:bg-red-500/20 dark:text-red-400 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>{t.telemetry.cancel}</span>
                </button>
              )}
            </div>
          </div>

          {(() => {
            const pct =
              receiverState.totalBytes > 0
                ? Math.min(100, Math.round((receiverState.bytesTransferred / receiverState.totalBytes) * 100))
                : receiverState.status === 'completed'
                  ? 100
                  : 0;
            const remaining = Math.max(0, receiverState.totalBytes - receiverState.bytesTransferred);

            return (
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {receiverState.status === 'completed' ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-[#22C55E]">
                        <Check className="h-4 w-4" />
                        All files received & verified
                      </span>
                    ) : (
                      receiverState.currentFileName || 'Waiting for stream...'
                    )}
                  </span>
                  <span className="font-mono font-semibold text-cyan-600 dark:text-[#06B6D4] tabular-nums">
                    {pct}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full transition-all duration-200 ${
                      receiverState.status === 'completed'
                        ? 'bg-emerald-500'
                        : receiverState.status === 'error' || receiverState.status === 'cancelled'
                          ? 'bg-red-500'
                          : 'bg-gradient-to-r from-cyan-500 to-blue-600'
                    }`}
                    style={{width: `${pct}%`}}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-5 dark:border-slate-800">
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.status}</p>
                    <p className="mt-0.5 text-xs font-semibold capitalize text-slate-900 dark:text-[#F8FAFC]">
                      {receiverState.status.replace('-', ' ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Download Speed</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatSpeed(receiverState.speedBps)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.transferred}</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatBytes(receiverState.bytesTransferred)} / {formatBytes(receiverState.totalBytes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.remaining}</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatBytes(remaining)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{t.telemetry.eta}</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {receiverState.status === 'transferring'
                        ? formatDuration(receiverState.etaSeconds)
                        : '--'}
                    </p>
                  </div>
                </div>

                {receiverState.e2eeEnabled && (
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-[#22C55E]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>End-to-End AES-256-GCM + DTLS encryption verified for this session</span>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
};
