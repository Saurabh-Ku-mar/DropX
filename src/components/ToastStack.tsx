import React from 'react';
import {AlertTriangle, CheckCircle2, Info, X, XCircle} from 'lucide-react';
import {type ToastTone, usePwa} from '../context/PwaContext';
import {useI18n} from '../lib/i18n';

const TONE_STYLES: Record<ToastTone, string> = {
  info: 'border-cyan-500/35 bg-white/95 text-slate-900 dark:bg-[#0B1220]/95 dark:text-[#F8FAFC]',
  success:
    'border-emerald-500/35 bg-white/95 text-slate-900 dark:bg-[#0B1220]/95 dark:text-[#F8FAFC]',
  warning:
    'border-amber-500/35 bg-white/95 text-slate-900 dark:bg-[#0B1220]/95 dark:text-[#F8FAFC]',
  error: 'border-rose-500/40 bg-white/95 text-slate-900 dark:bg-[#0B1220]/95 dark:text-[#F8FAFC]',
};

const TONE_ICON: Record<ToastTone, React.ReactNode> = {
  info: <Info className="h-4 w-4 shrink-0 text-cyan-600 dark:text-[#06B6D4]" />,
  success: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />,
  error: <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />,
};

export const ToastStack: React.FC = () => {
  const {toasts, dismissToast} = usePwa();
  const {t} = useI18n();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="no-print pointer-events-none fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-50 flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-5 sm:w-full sm:max-w-sm lg:bottom-5"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-md ${TONE_STYLES[toast.tone]}`}
        >
          <div className="mt-0.5">{TONE_ICON[toast.tone]}</div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">{toast.title}</p>
            {toast.body && (
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {toast.body}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label={t.pwa.close}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
