import React, {useEffect, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Download,
  FilePenLine,
  Globe,
  Inbox,
  LayoutGrid,
  Monitor,
  Moon,
  Printer,
  QrCode,
  RefreshCw,
  Shield,
  Sun,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {useCsc} from '../context/CscContext';
import {usePwa} from '../context/PwaContext';
import {useI18n} from '../lib/i18n';

interface AppMenuSheetProps {
  open: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

export const AppMenuSheet: React.FC<AppMenuSheetProps> = ({open, onClose, theme, toggleTheme}) => {
  const {lang, setLang, localizePath, t} = useI18n();
  const {
    isInstallable,
    isInstalled,
    isIOS,
    promptInstall,
    isOnline,
    updateReady,
    hasActiveTransfer,
    applyUpdate,
    notificationPermission,
    browserAlertsEnabled,
    toggleBrowserAlerts,
  } = usePwa();
  const {localReachable, networkInfo} = useCsc();
  const navigate = useNavigate();
  const location = useLocation();
  const [showIosSteps, setShowIosSteps] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const normalizedPath = location.pathname.startsWith('/hi/')
    ? location.pathname.slice(3)
    : location.pathname === '/hi'
      ? '/'
      : location.pathname;

  const handleLanguageSwitch = () => {
    const nextLang = lang === 'en' ? 'hi' : 'en';
    setLang(nextLang);
    if (!normalizedPath.startsWith('/session/')) {
      navigate(localizePath(normalizedPath, nextLang));
    }
  };

  const quickLinks = [
    {to: '/receive', label: t.nav.receive, icon: Inbox},
    {to: '/pdf-editor', label: lang === 'hi' ? 'PDF एडिटर' : 'PDF Editor', icon: FilePenLine},
    {to: '/csc/workspace', label: lang === 'hi' ? 'CSC स्टूडियो' : 'CSC Studio', icon: Monitor},
    {to: '/csc', label: t.nav.cscHub, icon: LayoutGrid},
    {to: '/customer', label: t.nav.customer, icon: UserCheck},
    {to: '/operator', label: t.nav.operator, icon: Shield},
    {to: '/upi', label: 'DropX UPI', icon: QrCode},
    {to: '/history', label: t.nav.history, icon: Clock},
    {to: '/offline', label: t.pwa.offlineGuide, icon: WifiOff},
  ];

  const agentConnected = Boolean(networkInfo?.agent?.connected);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs lg:items-center lg:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.pwa.menuTitle}
    >
      <div
        className="animate-sheet-up pb-safe max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl lg:rounded-2xl dark:border-slate-800 dark:bg-[#0B1220]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle for mobile feel */}
        <div className="flex justify-center pt-2.5 lg:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800/80">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {t.pwa.menuTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.pwa.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Quiet App Update Row */}
          {updateReady && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-50/70 p-3.5 dark:bg-cyan-500/10">
              <div className="flex items-start gap-3">
                <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-[#06B6D4]" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t.pwa.updateTitle}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {hasActiveTransfer ? t.pwa.updateDeferred : t.pwa.updateDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => void applyUpdate()}
                    disabled={hasActiveTransfer}
                    className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{t.pwa.updateApplyBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Install DropX Section */}
          {isInstalled ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.pwa.installed}</span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{t.pwa.installApp}</span>
            </button>
          ) : isIOS ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#101A2B]">
              <button
                type="button"
                onClick={() => setShowIosSteps((v) => !v)}
                className="flex min-h-[36px] w-full items-center justify-between text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                  {t.pwa.iosTitle}
                </span>
                <span className="text-xs text-cyan-600 dark:text-[#06B6D4]">
                  {showIosSteps ? '−' : '+'}
                </span>
              </button>
              {showIosSteps && (
                <div className="mt-2.5 space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <p>1. {t.pwa.iosStep1}</p>
                  <p>2. {t.pwa.iosStep2}</p>
                  <p>3. {t.pwa.iosStep3}</p>
                  <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {t.pwa.iosLimitNote}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
              {t.pwa.desktopHint}
            </div>
          )}

          {/* Live Connectivity */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.pwa.connectivityTitle}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-[#101A2B]">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {isOnline ? (
                    <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  <span className="truncate">Net</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {isOnline ? t.pwa.internetOnline : t.pwa.internetOffline}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-[#101A2B]">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <LayoutGrid
                    className={`h-3.5 w-3.5 ${localReachable ? 'text-cyan-500' : 'text-slate-400'}`}
                  />
                  <span className="truncate">LAN</span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {localReachable ? t.pwa.localServerUp : t.pwa.localServerDown}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-[#101A2B]">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Printer
                    className={`h-3.5 w-3.5 ${agentConnected ? 'text-emerald-500' : 'text-slate-400'}`}
                  />
                  <span className="truncate">Agent</span>
                </div>
                <p className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {agentConnected ? t.pwa.printAgentUp : t.pwa.printAgentDown}
                </p>
              </div>
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.pwa.preferencesTitle}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleLanguageSwitch}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Globe className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                  <span>{t.pwa.languageLabel}</span>
                </span>
                <span className="text-xs font-semibold text-cyan-600 dark:text-[#06B6D4]">
                  {lang === 'en' ? 'EN' : 'HI'}
                </span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-cyan-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-slate-700" />
                  )}
                  <span>{t.pwa.themeLabel}</span>
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                  {theme === 'dark' ? t.pwa.themeDark : t.pwa.themeLight}
                </span>
              </button>
            </div>

            {/* Optional Browser Notifications Toggle */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#101A2B]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {browserAlertsEnabled ? (
                      <Bell className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                    ) : (
                      <BellOff className="h-4 w-4 text-slate-400" />
                    )}
                    <span>{t.pwa.alertsLabel}</span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {notificationPermission === 'denied'
                      ? t.pwa.alertsDenied
                      : notificationPermission === 'unsupported'
                        ? t.pwa.alertsUnsupported
                        : t.pwa.alertsDesc}
                  </p>
                </div>
                {notificationPermission !== 'unsupported' && notificationPermission !== 'denied' && (
                  <button
                    type="button"
                    onClick={() => void toggleBrowserAlerts()}
                    className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      browserAlertsEnabled
                        ? 'bg-cyan-600 text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]'
                        : 'border border-slate-300 bg-slate-100 text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {browserAlertsEnabled ? t.pwa.alertsOn : t.pwa.alertsOff}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.pwa.quickLinksTitle}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {quickLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={localizePath(item.to)}
                    onClick={onClose}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-500/40 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-200 dark:hover:text-[#06B6D4]"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-cyan-600 dark:text-[#06B6D4]" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
