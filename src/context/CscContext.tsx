import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  type ColorMode,
  type CscOperationMode,
  type DuplexMode,
  getSavedLocalBaseUrl,
  isPrivateHostname,
  type NetworkInfoResponse,
  type OrientationMode,
  type PaperSize,
  type PublicQueueSummary,
  resolveApiBaseUrl,
  setSavedLocalBaseUrl,
} from '../lib/cscApi';

export interface WorkspaceSourceJobMeta {
  id: string;
  tokenNumber: string;
  customerName: string;
  fileName: string;
  paperSize: PaperSize;
  colorMode: ColorMode;
  duplex: DuplexMode;
  orientation: OrientationMode;
  copies: number;
  pageSelection: 'all' | 'range';
  pageRange: string;
  printerName: string;
  instructions: string;
}

export interface WorkspaceHandoffPayload {
  file: File;
  pageCount?: number;
  sourceJob?: WorkspaceSourceJobMeta;
}

const DEFAULT_QUEUE: PublicQueueSummary = {
  paused: false,
  pendingCount: 0,
  printingCount: 0,
  completedToday: 0,
  entries: [],
};

interface CscContextValue {
  cscMode: CscOperationMode;
  requestModeSwitch: (nextMode: CscOperationMode, hasActiveSessionData?: boolean) => void;
  pendingSwitchMode: CscOperationMode | null;
  confirmModeSwitch: () => void;
  cancelModeSwitch: () => void;
  internetOnline: boolean;
  localReachable: boolean;
  networkInfo: NetworkInfoResponse | null;
  queueSummary: PublicQueueSummary;
  localBaseUrl: string;
  updateLocalBaseUrl: (url: string) => Promise<boolean>;
  refreshNetworkInfo: () => Promise<boolean>;
  pendingPrintFile: {file: File; pageCount: number} | null;
  setPendingPrintFile: (payload: {file: File; pageCount: number} | null) => void;
  pendingWorkspaceFile: WorkspaceHandoffPayload | null;
  setPendingWorkspaceFile: (payload: WorkspaceHandoffPayload | null) => void;
  operatorToken: string | null;
  setOperatorToken: (token: string | null) => void;
  apiBaseUrl: string;
}

const CscContext = createContext<CscContextValue | null>(null);

export const CscProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [cscMode, setCscMode] = useState<CscOperationMode>(() => {
    if (typeof window === 'undefined') return 'online';
    const saved = window.localStorage.getItem('dropx_csc_mode');
    if (saved === 'local' || saved === 'online') return saved;
    return isPrivateHostname(window.location.hostname) ? 'local' : 'online';
  });

  const [pendingSwitchMode, setPendingSwitchMode] = useState<CscOperationMode | null>(null);
  const [internetOnline, setInternetOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [localReachable, setLocalReachable] = useState<boolean>(false);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfoResponse | null>(null);
  const [queueSummary, setQueueSummary] = useState<PublicQueueSummary>(DEFAULT_QUEUE);
  const [localBaseUrl, setLocalBaseUrlState] = useState<string>(() => getSavedLocalBaseUrl());
  const [pendingPrintFile, setPendingPrintFile] = useState<{file: File; pageCount: number} | null>(null);
  const [pendingWorkspaceFile, setPendingWorkspaceFile] = useState<WorkspaceHandoffPayload | null>(null);
  // Operator bearer token kept strictly in JS memory (never persisted in localStorage)
  const [operatorToken, setOperatorToken] = useState<string | null>(null);

  const apiBaseUrl = resolveApiBaseUrl(cscMode);

  const probeEndpoint = useCallback(async (baseUrl: string): Promise<NetworkInfoResponse | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${baseUrl}/api/csc/network-info`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as NetworkInfoResponse;
      if (data && data.service === 'dropx-csc') return data;
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }, []);

  const refreshNetworkInfo = useCallback(async (): Promise<boolean> => {
    const customLocal = getSavedLocalBaseUrl();
    const currentInfo = await probeEndpoint(apiBaseUrl);
    if (currentInfo) {
      setNetworkInfo(currentInfo);
      const isLocalOrigin =
        typeof window !== 'undefined' && isPrivateHostname(window.location.hostname);
      if (isLocalOrigin || cscMode === 'local') {
        setLocalReachable(true);
      } else if (customLocal) {
        const localProbe = await probeEndpoint(customLocal);
        setLocalReachable(Boolean(localProbe));
      } else {
        setLocalReachable(false);
      }
      return true;
    }

    if (customLocal && customLocal !== apiBaseUrl) {
      const localProbe = await probeEndpoint(customLocal);
      setLocalReachable(Boolean(localProbe));
      if (localProbe && cscMode === 'local') {
        setNetworkInfo(localProbe);
        return true;
      }
    } else {
      setLocalReachable(false);
    }
    return false;
  }, [apiBaseUrl, cscMode, probeEndpoint]);

  const updateLocalBaseUrl = useCallback(
    async (url: string): Promise<boolean> => {
      const cleaned = url.trim().replace(/\/+$/, '');
      setSavedLocalBaseUrl(cleaned);
      setLocalBaseUrlState(cleaned);
      const info = await probeEndpoint(cleaned);
      if (info) {
        setLocalReachable(true);
        setNetworkInfo(info);
        return true;
      }
      setLocalReachable(false);
      return false;
    },
    [probeEndpoint]
  );

  const requestModeSwitch = useCallback(
    (nextMode: CscOperationMode, hasActiveSessionData = false) => {
      if (nextMode === cscMode) return;
      if (hasActiveSessionData || pendingPrintFile) {
        setPendingSwitchMode(nextMode);
        return;
      }
      setCscMode(nextMode);
      window.localStorage.setItem('dropx_csc_mode', nextMode);
    },
    [cscMode, pendingPrintFile]
  );

  const confirmModeSwitch = useCallback(() => {
    if (!pendingSwitchMode) return;
    setCscMode(pendingSwitchMode);
    window.localStorage.setItem('dropx_csc_mode', pendingSwitchMode);
    setPendingSwitchMode(null);
  }, [pendingSwitchMode]);

  const cancelModeSwitch = useCallback(() => {
    setPendingSwitchMode(null);
  }, []);

  // Track browser internet status
  useEffect(() => {
    const onOnline = () => setInternetOnline(true);
    const onOffline = () => setInternetOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Initial & periodic reachability probe
  useEffect(() => {
    void refreshNetworkInfo();
    const timer = setInterval(() => void refreshNetworkInfo(), 20_000);
    return () => clearInterval(timer);
  }, [refreshNetworkInfo]);

  // Live queue summary via SSE + graceful polling fallback
  useEffect(() => {
    let active = true;
    const fetchQueue = async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/api/csc/queue/summary`, {cache: 'no-store'});
        if (!res.ok || !active) return;
        const data = (await res.json()) as PublicQueueSummary;
        if (active) setQueueSummary(data);
      } catch {
        // Offline / unreachable
      }
    };
    void fetchQueue();

    let es: EventSource | null = null;
    try {
      es = new EventSource(`${apiBaseUrl}/api/csc/events`);
      es.addEventListener('queue_updated', () => {
        void fetchQueue();
      });
      es.addEventListener('agent_status', () => {
        void refreshNetworkInfo();
      });
      es.addEventListener('config_updated', () => {
        void refreshNetworkInfo();
      });
    } catch {
      // Fallback polling handles updates
    }

    const poll = setInterval(() => void fetchQueue(), 12_000);
    return () => {
      active = false;
      es?.close();
      clearInterval(poll);
    };
  }, [apiBaseUrl, refreshNetworkInfo]);

  return (
    <CscContext.Provider
      value={{
        cscMode,
        requestModeSwitch,
        pendingSwitchMode,
        confirmModeSwitch,
        cancelModeSwitch,
        internetOnline,
        localReachable,
        networkInfo,
        queueSummary,
        localBaseUrl,
        updateLocalBaseUrl,
        refreshNetworkInfo,
        pendingPrintFile,
        setPendingPrintFile,
        pendingWorkspaceFile,
        setPendingWorkspaceFile,
        operatorToken,
        setOperatorToken,
        apiBaseUrl,
      }}
    >
      {children}
    </CscContext.Provider>
  );
};

export function useCsc() {
  const ctx = useContext(CscContext);
  if (!ctx) throw new Error('useCsc must be used inside CscProvider');
  return ctx;
}
