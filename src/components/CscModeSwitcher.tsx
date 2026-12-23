import React, {useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  Globe,
  Printer,
  RefreshCw,
  Server,
  Wifi,
  WifiOff,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {useCsc} from '../context/CscContext';
import {useI18n} from '../lib/i18n';

interface CscModeSwitcherProps {
  hasActiveData?: boolean;
  showUrlConfig?: boolean;
}

export const CscModeSwitcher: React.FC<CscModeSwitcherProps> = ({
  hasActiveData = false,
  showUrlConfig = false,
}) => {
  const {t} = useI18n();
  const {
    cscMode,
    requestModeSwitch,
    pendingSwitchMode,
    confirmModeSwitch,
    cancelModeSwitch,
    internetOnline,
    localReachable,
    networkInfo,
    localBaseUrl,
    updateLocalBaseUrl,
    refreshNetworkInfo,
  } = useCsc();

  const [urlInput, setUrlInput] = useState(localBaseUrl);
  const [checking, setChecking] = useState(false);
  const [probeMsg, setProbeMsg] = useState<string | null>(null);

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setProbeMsg(null);
    const ok = await updateLocalBaseUrl(urlInput);
    setChecking(false);
    setProbeMsg(ok ? t.csc.localReachable : t.csc.localUnreachable);
  };

  const agentConnected = Boolean(networkInfo?.agent.connected);

  return (
    <div className="glass-card rounded-2xl border border-slate-200/90 bg-white/85 p-4 sm:p-5 dark:border-slate-800/90 dark:bg-[#101A2B]/85">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => requestModeSwitch('local', hasActiveData)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              cscMode === 'local'
                ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 cyan-glow dark:border-[#06B6D4] dark:bg-[#06B6D4]/15 dark:text-[#06B6D4]'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8]'
            }`}
          >
            <Wifi className="h-4 w-4 shrink-0" />
            <span>{t.csc.localMode}</span>
          </button>

          <button
            type="button"
            onClick={() => requestModeSwitch('online', hasActiveData)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              cscMode === 'online'
                ? 'border-blue-500 bg-blue-500/12 text-blue-700 dark:border-[#2563EB] dark:bg-[#2563EB]/15 dark:text-cyan-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8]'
            }`}
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span>{t.csc.onlineMode}</span>
          </button>

          <button
            type="button"
            onClick={() => void refreshNetworkInfo()}
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] cursor-pointer"
            title="Refresh connectivity"
            aria-label="Refresh connectivity"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {/* Real status telemetry row (separated clean typography, zero fabricated numbers) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium">
          <span
            className={`inline-flex items-center gap-1.5 ${
              internetOnline ? 'text-emerald-600 dark:text-[#22C55E]' : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {internetOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {internetOnline ? t.csc.internetOnline : t.csc.internetOffline}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 ${
              localReachable ? 'text-cyan-600 dark:text-[#06B6D4]' : 'text-slate-500 dark:text-[#94A3B8]'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            {localReachable ? t.csc.localReachable : t.csc.localUnreachable}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 ${
              agentConnected ? 'text-emerald-600 dark:text-[#22C55E]' : 'text-slate-500 dark:text-[#94A3B8]'
            }`}
          >
            <Printer className="h-3.5 w-3.5" />
            {agentConnected ? t.csc.agentConnected : t.csc.agentOffline}
          </span>
        </div>
      </div>

      {showUrlConfig && (
        <form onSubmit={handleSaveUrl} className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
          <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
            {t.csc.customLocalUrl}
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder={networkInfo?.lanUrl || 'http://192.168.1.25:3000'}
              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
            />
            <button
              type="submit"
              disabled={checking}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              {checking ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : null}
              <span>{t.csc.saveLocalUrl}</span>
            </button>
          </div>
          {probeMsg && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              {localReachable ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-amber-500" />
              )}
              {probeMsg}
            </p>
          )}
        </form>
      )}

      {/* Confirmation modal before switching destination during active data */}
      <AnimatePresence>
        {pendingSwitchMode && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{scale: 0.94, opacity: 0, y: 10}}
              animate={{scale: 1, opacity: 1, y: 0}}
              exit={{scale: 0.95, opacity: 0, y: 8}}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#101A2B]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {t.csc.switchConfirmTitle}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                    {t.csc.switchConfirmBody}
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={cancelModeSwitch}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
                >
                  {t.csc.keepCurrent}
                </button>
                <button
                  type="button"
                  onClick={confirmModeSwitch}
                  className="min-h-[42px] rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  {t.csc.confirmSwitch}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
