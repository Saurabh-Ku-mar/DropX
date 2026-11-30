import React from 'react';
import {Globe, Wifi, Info} from 'lucide-react';
import {useTransfer} from '../context/TransferContext';
import {useI18n} from '../lib/i18n';

export const ModeSelectorBanner: React.FC = () => {
  const {mode, setMode, senderSession} = useTransfer();
  const {t} = useI18n();
  const locked = Boolean(senderSession);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={locked}
            onClick={() => setMode('local')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
              mode === 'local'
                ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:border-[#06B6D4] dark:bg-[#06B6D4]/15 dark:text-[#06B6D4]'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Wifi className="h-4 w-4 shrink-0" />
            <span>{t.modes.localTitle}</span>
          </button>

          <button
            type="button"
            disabled={locked}
            onClick={() => setMode('long-distance')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
              mode === 'long-distance'
                ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:border-[#2563EB] dark:bg-[#2563EB]/15 dark:text-cyan-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span>{t.modes.longTitle}</span>
          </button>
        </div>

        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-[#06B6D4]" />
          <div>
            <p className="font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {mode === 'local' ? t.modes.localLabel : t.modes.longDistanceLabel}
            </p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
              {mode === 'local' ? t.modes.localDesc : t.modes.longDesc}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
