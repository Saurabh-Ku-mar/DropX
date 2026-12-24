import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {RefreshCw, WifiOff} from 'lucide-react';
import {useCsc} from '../context/CscContext';
import {usePwa} from '../context/PwaContext';
import {useI18n} from '../lib/i18n';

export const OfflineBanner: React.FC = () => {
  const {isOnline} = usePwa();
  const {refreshNetworkInfo} = useCsc();
  const {localizePath, t} = useI18n();
  const [checking, setChecking] = useState(false);

  if (isOnline) return null;

  const handleRetry = async () => {
    setChecking(true);
    try {
      await refreshNetworkInfo();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print border-b border-amber-500/30 bg-amber-50/95 px-4 py-2 text-amber-950 dark:bg-amber-950/55 dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="font-medium">{t.pwa.offlineBannerText}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={checking}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-amber-600/30 bg-white/80 px-2.5 font-semibold text-amber-900 transition-colors hover:bg-white disabled:opacity-60 dark:border-amber-400/30 dark:bg-amber-900/40 dark:text-amber-100 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
            <span>{t.pwa.retryBtn}</span>
          </button>
          <Link
            to={localizePath('/offline')}
            className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-200"
          >
            {t.pwa.offlineDetailsLink}
          </Link>
        </div>
      </div>
    </div>
  );
};
