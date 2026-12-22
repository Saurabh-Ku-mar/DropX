import React, {createContext, useContext, useEffect, useRef, useState, useCallback} from 'react';
import {getDefaultDeviceName, saveDeviceName} from '../lib/format';
import {
  ReceiverPeerState,
  ReceiverProgressState,
  ReceiverTransferEngine,
  SelectedFileItem,
  SenderSessionOptions,
  SenderTransferEngine,
  TransferMode,
} from '../lib/transferEngine';

export interface ActiveSenderSession {
  sessionId: string;
  expiresAt: number;
  mode: TransferMode;
  e2eeEnabled: boolean;
  hasPassword: boolean;
  shareUrl: string;
}

interface TransferContextValue {
  mode: TransferMode;
  setMode: (mode: TransferMode) => void;
  deviceName: string;
  setDeviceName: (name: string) => void;

  // Sender state
  selectedFiles: SelectedFileItem[];
  addFiles: (files: FileList | File[]) => void;
  removeFile: (id: string) => void;
  clearFiles: () => void;
  senderSession: ActiveSenderSession | null;
  senderPeers: ReceiverPeerState[];
  senderError: string | null;
  isCreatingSession: boolean;
  startSendingSession: (opts: Omit<SenderSessionOptions, 'mode' | 'deviceName'>) => void;
  approveReceiver: (receiverId: string) => void;
  rejectReceiver: (receiverId: string) => void;
  disconnectReceiver: (receiverId: string) => void;
  pauseSenderPeer: (receiverId: string) => void;
  resumeSenderPeer: (receiverId: string) => void;
  cancelSenderPeer: (receiverId: string) => void;
  regenerateSessionCode: () => void;
  revokeSession: () => void;

  // Receiver state
  receiverState: ReceiverProgressState | null;
  joinSession: (sessionId: string, password?: string, preferredMode?: TransferMode) => void;
  submitReceiverPassword: (password: string) => void;
  pauseReceive: () => void;
  resumeReceive: () => void;
  cancelReceive: () => void;
  resetReceive: () => void;
}

const TransferContext = createContext<TransferContextValue | null>(null);

function buildShareUrl(sessionId: string, mode: TransferMode): string {
  // LAN QR codes must point to the CSC computer's local origin, never the public Vercel URL.
  const configured = import.meta.env.VITE_APP_URL as string | undefined;
  const origin =
    mode === 'local' || typeof window === 'undefined'
      ? (typeof window !== 'undefined' ? window.location.origin : '')
      : configured && configured.trim()
        ? configured.trim().replace(/\/+$/, '')
        : window.location.origin;
  const query = mode === 'local' ? '?mode=local' : '';
  return `${origin}/session/${sessionId}${query}`;
}

export const TransferProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [mode, setMode] = useState<TransferMode>('long-distance');
  const [deviceName, setDeviceNameState] = useState<string>(() => getDefaultDeviceName());

  const [selectedFiles, setSelectedFiles] = useState<SelectedFileItem[]>([]);
  const [senderSession, setSenderSession] = useState<ActiveSenderSession | null>(null);
  const [senderPeers, setSenderPeers] = useState<ReceiverPeerState[]>([]);
  const [senderError, setSenderError] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  const [receiverState, setReceiverState] = useState<ReceiverProgressState | null>(null);

  const senderEngineRef = useRef<SenderTransferEngine | null>(null);
  const receiverEngineRef = useRef<ReceiverTransferEngine | null>(null);

  const setDeviceName = useCallback((name: string) => {
    const saved = saveDeviceName(name);
    setDeviceNameState(saved);
  }, []);

  const addFiles = useCallback((fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    setSelectedFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}-${f.relativePath || ''}`));
      const additions: SelectedFileItem[] = [];
      for (const file of incoming) {
        const rel = (file as File & {webkitRelativePath?: string}).webkitRelativePath || undefined;
        const key = `${file.name}-${file.size}-${rel || ''}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          additions.push({
            id: crypto.randomUUID(),
            file,
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            relativePath: rel,
          });
        }
      }
      return [...prev, ...additions];
    });
    setSenderError(null);
  }, []);

  const removeFile = useCallback((id: string) => {
    setSelectedFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const clearFiles = useCallback(() => {
    setSelectedFiles([]);
  }, []);

  const revokeSession = useCallback(() => {
    if (senderEngineRef.current) {
      senderEngineRef.current.revokeSession();
      senderEngineRef.current = null;
    }
    setSenderSession(null);
    setSenderPeers([]);
    setIsCreatingSession(false);
  }, []);

  const startSendingSession = useCallback(
    (opts: Omit<SenderSessionOptions, 'mode' | 'deviceName'>) => {
      if (selectedFiles.length === 0) {
        setSenderError('Select at least one file before starting a transfer.');
        return;
      }

      if (senderEngineRef.current) {
        senderEngineRef.current.destroy();
        senderEngineRef.current = null;
      }

      setSenderError(null);
      setSenderPeers([]);
      setIsCreatingSession(true);

      const engine = new SenderTransferEngine(
        selectedFiles,
        {
          ...opts,
          mode,
          deviceName,
        },
        {
          onSessionCreated: ({sessionId, expiresAt}) => {
            setIsCreatingSession(false);
            setSenderSession({
              sessionId,
              expiresAt,
              mode,
              e2eeEnabled: opts.e2eeEnabled,
              hasPassword: Boolean(opts.password),
              shareUrl: buildShareUrl(sessionId, mode),
            });
          },
          onSessionRegenerated: ({sessionId, expiresAt}) => {
            setSenderSession((prev) =>
              prev
                ? {
                    ...prev,
                    sessionId,
                    expiresAt,
                    shareUrl: buildShareUrl(sessionId, mode),
                  }
                : null
            );
            setSenderPeers([]);
          },
          onSessionEnded: (reason) => {
            setIsCreatingSession(false);
            setSenderSession(null);
            setSenderError(reason);
          },
          onPeersUpdated: (peers) => {
            setSenderPeers(peers);
          },
          onError: (message) => {
            setIsCreatingSession(false);
            setSenderError(message);
          },
        }
      );

      senderEngineRef.current = engine;
      engine.start();
    },
    [selectedFiles, mode, deviceName]
  );

  const approveReceiver = useCallback((id: string) => senderEngineRef.current?.approveReceiver(id), []);
  const rejectReceiver = useCallback((id: string) => senderEngineRef.current?.rejectReceiver(id), []);
  const disconnectReceiver = useCallback((id: string) => senderEngineRef.current?.disconnectReceiver(id), []);
  const pauseSenderPeer = useCallback((id: string) => senderEngineRef.current?.pauseReceiver(id), []);
  const resumeSenderPeer = useCallback((id: string) => senderEngineRef.current?.resumeReceiver(id), []);
  const cancelSenderPeer = useCallback((id: string) => senderEngineRef.current?.cancelReceiver(id), []);
  const regenerateSessionCode = useCallback(() => senderEngineRef.current?.regenerateCode(), []);

  const joinSession = useCallback(
    (rawSessionId: string, password?: string, preferredMode?: TransferMode) => {
      const cleaned = rawSessionId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!cleaned) return;

      if (receiverEngineRef.current) {
        receiverEngineRef.current.destroy();
        receiverEngineRef.current = null;
      }

      const receiveMode = preferredMode || mode;
      const engine = new ReceiverTransferEngine(cleaned, deviceName, (nextState) => {
        setReceiverState({...nextState});
      }, receiveMode);
      receiverEngineRef.current = engine;
      engine.connect(password);
    },
    [deviceName, mode]
  );

  const submitReceiverPassword = useCallback((password: string) => {
    receiverEngineRef.current?.connect(password);
  }, []);

  const pauseReceive = useCallback(() => receiverEngineRef.current?.pause(), []);
  const resumeReceive = useCallback(() => receiverEngineRef.current?.resume(), []);
  const cancelReceive = useCallback(() => receiverEngineRef.current?.cancel(), []);
  const resetReceive = useCallback(() => {
    if (receiverEngineRef.current) {
      receiverEngineRef.current.destroy();
      receiverEngineRef.current = null;
    }
    setReceiverState(null);
  }, []);

  useEffect(() => {
    return () => {
      senderEngineRef.current?.destroy();
      receiverEngineRef.current?.destroy();
    };
  }, []);

  return (
    <TransferContext.Provider
      value={{
        mode,
        setMode,
        deviceName,
        setDeviceName,
        selectedFiles,
        addFiles,
        removeFile,
        clearFiles,
        senderSession,
        senderPeers,
        senderError,
        isCreatingSession,
        startSendingSession,
        approveReceiver,
        rejectReceiver,
        disconnectReceiver,
        pauseSenderPeer,
        resumeSenderPeer,
        cancelSenderPeer,
        regenerateSessionCode,
        revokeSession,
        receiverState,
        joinSession,
        submitReceiverPassword,
        pauseReceive,
        resumeReceive,
        cancelReceive,
        resetReceive,
      }}
    >
      {children}
    </TransferContext.Provider>
  );
};

export function useTransfer() {
  const ctx = useContext(TransferContext);
  if (!ctx) throw new Error('useTransfer must be used inside TransferProvider');
  return ctx;
}
