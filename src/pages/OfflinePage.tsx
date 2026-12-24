import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {CheckCircle2, CloudOff, FileText, Home, RefreshCw, Wifi, WifiOff} from 'lucide-react';
import {useCsc} from '../context/CscContext';
import {usePwa} from '../context/PwaContext';
import {useI18n} from '../lib/i18n';

export const OfflinePage: React.FC = () => {
  const {isOnline} = usePwa();
  const {localReachable, refreshNetworkInfo} = useCsc();
  const {localizePath, t} = useI18n();
  const [checking, setChecking] = useState(false);

  const handleRetry = async () => {
    setChecking(true);
    try {
      await refreshNetworkInfo();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-sm sm:p-10 dark:border-slate-800 dark:bg-[#0B1220]">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
              isOnline
                ? 'border-emerald-500/30 bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                : 'border-amber-500/30 bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
            }`}
          >
            {isOnline ? <Wifi className="h-6 w-6" /> : <WifiOff className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
              {isOnline ? t.pwa.toastConnectedTitle : t.pwa.offlinePageTitle}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
              {isOnline ? t.pwa.toastConnectedBody : t.pwa.offlinePageSub}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={checking}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{t.pwa.retryBtn}</span>
          </button>
          <Link
            to={localizePath('/documents')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100"
          >
            <FileText className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{t.nav.documents}</span>
          </Link>
          <Link
            to={localizePath('/')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-200"
          >
            <Home className="h-4 w-4" />
            <span>{t.nav.home}</span>
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-50/50 p-5 dark:bg-emerald-500/5">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-emerald-900 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.pwa.offlineWorksTitle}</span>
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <li>• {t.pwa.offlineWorkPdf}</li>
              <li>• {t.pwa.offlineWorkGuides}</li>
              <li>
                • {t.pwa.offlineWorkLocal}{' '}
                <span
                  className={`ml-1 inline-block text-xs font-semibold ${
                    localReachable
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  ({localReachable ? t.pwa.localServerUp : t.pwa.localServerDown})
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-[#101A2B]">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-200">
              <CloudOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{t.pwa.offlineNeedsTitle}</span>
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <li>• {t.pwa.offlineNeedWebrtc}</li>
              <li>• {t.pwa.offlineNeedSignaling}</li>
              <li>• {t.pwa.offlineNeedCsc}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
