import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import {useI18n} from '../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface PwaToastItem {
  id: string;
  title: string;
  body?: string;
  tone: ToastTone;
}

export type BrowserNotificationState = 'default' | 'granted' | 'denied' | 'unsupported';

interface PwaContextValue {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  isOnline: boolean;
  updateReady: boolean;
  hasActiveTransfer: boolean;
  setHasActiveTransfer: (active: boolean) => void;
  applyUpdate: () => Promise<boolean>;
  notificationPermission: BrowserNotificationState;
  browserAlertsEnabled: boolean;
  toggleBrowserAlerts: () => Promise<boolean>;
  toasts: PwaToastItem[];
  pushToast: (toast: Omit<PwaToastItem, 'id'>, options?: {native?: boolean}) => void;
  dismissToast: (id: string) => void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

const BROWSER_ALERTS_KEY = 'dropx_browser_alerts';
const MAX_TOASTS = 3;
const TOAST_TTL_MS = 6000;

function readNotificationPermission(): BrowserNotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return window.Notification.permission;
}

function readStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

function readIsIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua);
}

export const PwaProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {t} = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => readStandalone());
  const [isIOS] = useState<boolean>(() => readIsIOS());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasActiveTransfer, setHasActiveTransfer] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<BrowserNotificationState>(() =>
    readNotificationPermission()
  );
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.localStorage.getItem(BROWSER_ALERTS_KEY) === 'true' &&
      readNotificationPermission() === 'granted'
    );
  });
  const [toasts, setToasts] = useState<PwaToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const wasOfflineRef = useRef<boolean>(false);
  const updateToastShownRef = useRef<boolean>(false);
  const tRef = useRef(t);
  tRef.current = t;

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<PwaToastItem, 'id'>, options?: {native?: boolean}) => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => {
        const next = [...prev, {id, ...toast}];
        if (next.length > MAX_TOASTS) {
          const removed = next.shift();
          if (removed) {
            const oldTimer = timersRef.current.get(removed.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              timersRef.current.delete(removed.id);
            }
          }
        }
        return next;
      });

      const timer = setTimeout(() => {
        dismissToast(id);
      }, TOAST_TTL_MS);
      timersRef.current.set(id, timer);

      if (
        options?.native &&
        browserAlertsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(toast.title, {
            body: toast.body,
            icon: '/pwa-192x192.png',
            tag: `dropx-${toast.tone}`,
          });
        } catch {
          // Some mobile browsers require ServiceWorkerRegistration.showNotification
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready
              .then((reg) =>
                reg.showNotification(toast.title, {
                  body: toast.body,
                  icon: '/pwa-192x192.png',
                  badge: '/pwa-192x192.png',
                  tag: `dropx-${toast.tone}`,
                })
              )
              .catch(() => {});
          }
        }
      }
    },
    [browserAlertsEnabled, dismissToast]
  );

  // Register SW with registerType: 'prompt' (never force-reload active transfers)
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Quietly check for updates hourly while online
      const checkTimer = setInterval(() => {
        if (navigator.onLine) {
          registration.update().catch(() => {});
        }
      }, 60 * 60 * 1000);
      // Clean up on page unload
      window.addEventListener('beforeunload', () => clearInterval(checkTimer), {once: true});
    },
  });

  // Notify quietly once when a new app version is cached
  useEffect(() => {
    if (updateReady && !updateToastShownRef.current) {
      updateToastShownRef.current = true;
      pushToast({
        title: tRef.current.pwa.toastUpdateReadyTitle,
        body: tRef.current.pwa.toastUpdateReadyBody,
        tone: 'info',
      });
    }
  }, [updateReady, pushToast]);

  // Install prompt & standalone tracking
  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    mediaQuery.addEventListener?.('change', handleMediaChange);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      mediaQuery.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Online / offline detection with reconnect toast
  useEffect(() => {
    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        pushToast({
          title: tRef.current.pwa.toastConnectedTitle,
          body: tRef.current.pwa.toastConnectedBody,
          tone: 'success',
        });
      }
    };
    if (!navigator.onLine) {
      wasOfflineRef.current = true;
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [pushToast]);

  // Cleanup toast timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
    return outcome;
  }, [deferredPrompt]);

  const applyUpdate = useCallback(async (): Promise<boolean> => {
    if (hasActiveTransfer) {
      pushToast({
        title: tRef.current.pwa.updateTitle,
        body: tRef.current.pwa.updateDeferred,
        tone: 'warning',
      });
      return false;
    }
    await updateServiceWorker(true);
    return true;
  }, [hasActiveTransfer, pushToast, updateServiceWorker]);

  const toggleBrowserAlerts = useCallback(async (): Promise<boolean> => {
    const currentPerm = readNotificationPermission();
    setNotificationPermission(currentPerm);
    if (currentPerm === 'unsupported') return false;

    if (browserAlertsEnabled) {
      setBrowserAlertsEnabled(false);
      window.localStorage.setItem(BROWSER_ALERTS_KEY, 'false');
      return false;
    }

    if (currentPerm === 'granted') {
      setBrowserAlertsEnabled(true);
      window.localStorage.setItem(BROWSER_ALERTS_KEY, 'true');
      return true;
    }

    if (currentPerm === 'denied') {
      return false;
    }

    const result = await window.Notification.requestPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      setBrowserAlertsEnabled(true);
      window.localStorage.setItem(BROWSER_ALERTS_KEY, 'true');
      return true;
    }
    setBrowserAlertsEnabled(false);
    window.localStorage.setItem(BROWSER_ALERTS_KEY, 'false');
    return false;
  }, [browserAlertsEnabled]);

  return (
    <PwaContext.Provider
      value={{
        isInstallable: Boolean(deferredPrompt),
        isInstalled,
        isIOS,
        promptInstall,
        isOnline,
        updateReady,
        hasActiveTransfer,
        setHasActiveTransfer,
        applyUpdate,
        notificationPermission,
        browserAlertsEnabled,
        toggleBrowserAlerts,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
};

export function usePwa() {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    throw new Error('usePwa must be used within PwaProvider');
  }
  return ctx;
}
