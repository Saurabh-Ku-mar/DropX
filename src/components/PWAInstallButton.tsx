import React, {useState} from 'react';
import {Download, X} from 'lucide-react';
import {usePwa} from '../context/PwaContext';
import {useI18n} from '../lib/i18n';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, promptInstall} = usePwa();
  const {t} = useI18n();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 hover:text-cyan-700 sm:px-3 dark:border-slate-700/80 dark:bg-[#101A2B] dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
        title={t.pwa.installSub}
      >
        <Download className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
        <span className="hidden sm:inline">{t.pwa.installApp}</span>
        <span className="sm:hidden">{t.pwa.installShort}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 sm:px-3 dark:border-slate-700/80 dark:bg-[#101A2B] dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
          <span>{t.pwa.installShort}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t.pwa.iosTitle}
          >
            <div
              className="animate-toast-in w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#101A2B]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {t.pwa.iosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.pwa.close}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                <li>1. {t.pwa.iosStep1}</li>
                <li>2. {t.pwa.iosStep2}</li>
                <li>3. {t.pwa.iosStep3}</li>
              </ol>
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.pwa.iosLimitNote}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-cyan-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                {t.pwa.gotIt}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
