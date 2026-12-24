import {useEffect, useRef} from 'react';
import {useCsc} from '../context/CscContext';
import {usePwa} from '../context/PwaContext';
import {useTransfer} from '../context/TransferContext';
import {useI18n} from '../lib/i18n';

const ACTIVE_PEER_STATUSES = new Set([
  'pending-approval',
  'connecting',
  'key-exchange',
  'transferring',
  'paused',
]);

const ACTIVE_RECV_STATUSES = new Set([
  'joining',
  'password-required',
  'pending-approval',
  'connecting',
  'key-exchange',
  'transferring',
  'paused',
]);

export const PwaEventBridge: React.FC = () => {
  const {senderPeers, senderError, receiverState} = useTransfer();
  const {queueSummary} = useCsc();
  const {pushToast, setHasActiveTransfer} = usePwa();
  const {t} = useI18n();

  const prevPeerStatusRef = useRef<Map<string, string>>(new Map());
  const prevRecvStatusRef = useRef<string | null>(null);
  const prevSenderErrRef = useRef<string | null>(null);
  const prevPendingCountRef = useRef<number | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  // Keep SW update deferral synchronized with genuine active WebRTC transfers
  useEffect(() => {
    const anyActiveSender = senderPeers.some((peer) => ACTIVE_PEER_STATUSES.has(peer.status));
    const anyActiveReceiver = Boolean(
      receiverState && ACTIVE_RECV_STATUSES.has(receiverState.status)
    );
    setHasActiveTransfer(anyActiveSender || anyActiveReceiver);
  }, [senderPeers, receiverState, setHasActiveTransfer]);

  // Real receiver status alerts
  useEffect(() => {
    const status = receiverState?.status ?? null;
    const prev = prevRecvStatusRef.current;
    prevRecvStatusRef.current = status;

    if (!status || status === prev) return;

    if (status === 'completed' && receiverState) {
      const files = receiverState.receivedFiles;
      const count = files.length;
      const allVerified = count > 0 && files.every((f) => f.verified);
      const label = count === 1 ? files[0].name : `${count} file(s)`;
      pushToast(
        {
          title: tRef.current.pwa.toastRecvDoneTitle,
          body: `${label} ${
            allVerified
              ? tRef.current.pwa.toastRecvDoneVerified
              : tRef.current.pwa.toastRecvDoneUnverified
          }`,
          tone: allVerified ? 'success' : 'warning',
        },
        {native: true}
      );
    } else if (status === 'error' && receiverState?.error) {
      pushToast(
        {
          title: tRef.current.pwa.toastRecvErrTitle,
          body: receiverState.error,
          tone: 'error',
        },
        {native: true}
      );
    }
  }, [receiverState, pushToast]);

  // Real sender peer status alerts
  useEffect(() => {
    const prevMap = prevPeerStatusRef.current;
    const nextMap = new Map<string, string>();

    for (const peer of senderPeers) {
      nextMap.set(peer.id, peer.status);
      const prevStatus = prevMap.get(peer.id);
      if (prevStatus === peer.status) continue;

      if (peer.status === 'completed' && prevStatus) {
        pushToast(
          {
            title: tRef.current.pwa.toastSendDoneTitle,
            body: `${peer.deviceName} ${tRef.current.pwa.toastSendDoneBody}`,
            tone: 'success',
          },
          {native: true}
        );
      } else if (peer.status === 'error' && peer.error) {
        pushToast(
          {
            title: tRef.current.pwa.toastSendErrTitle,
            body: peer.error,
            tone: 'error',
          },
          {native: true}
        );
      }
    }

    prevPeerStatusRef.current = nextMap;
  }, [senderPeers, pushToast]);

  // Real sender session error alert
  useEffect(() => {
    if (senderError && senderError !== prevSenderErrRef.current) {
      pushToast({
        title: tRef.current.pwa.toastSendErrTitle,
        body: senderError,
        tone: 'error',
      });
    }
    prevSenderErrRef.current = senderError;
  }, [senderError, pushToast]);

  // Real CSC queue pending count delta alert (skip initial mount)
  useEffect(() => {
    const count = queueSummary.pendingCount;
    const prev = prevPendingCountRef.current;
    prevPendingCountRef.current = count;
    if (prev === null || count <= prev) return;

    pushToast(
      {
        title: tRef.current.pwa.toastPrintJobTitle,
        body: `${count} ${tRef.current.pwa.toastPrintJobBody}`,
        tone: 'info',
      },
      {native: true}
    );
  }, [queueSummary.pendingCount, pushToast]);

  return null;
};
