import React from 'react';
import {Link} from 'react-router-dom';
import {motion} from 'motion/react';
import {
  ArrowRight,
  Clock,
  FilePenLine,
  Monitor,
  PauseCircle,
  Printer,
  QrCode,
  Send,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {CscModeSwitcher} from '../components/CscModeSwitcher';
import {LocalQrBanner} from '../components/LocalQrBanner';
import {useCsc} from '../context/CscContext';
import {useI18n} from '../lib/i18n';

export const CscHubPage: React.FC = () => {
  const {t, localizePath} = useI18n();
  const {networkInfo, queueSummary} = useCsc();

  const qrTargetUrl =
    networkInfo?.lanUrl || (typeof window !== 'undefined' ? window.location.origin : '');

  const actions = [
    {
      to: '/documents',
      icon: Wrench,
      title: t.csc.openDocs,
      desc: t.docs.subtitle,
      accent: 'text-cyan-600 dark:text-[#06B6D4] bg-cyan-500/10',
    },
    {
      to: '/print',
      icon: Printer,
      title: t.csc.openPrint,
      desc: t.print.subtitle,
      accent: 'text-blue-600 dark:text-[#2563EB] bg-blue-500/10',
    },
    {
      to: '/customer',
      icon: UserCheck,
      title: t.csc.openCustomer,
      desc: t.customer.subtitle,
      accent: 'text-emerald-600 dark:text-[#22C55E] bg-emerald-500/10',
    },
    {
      to: '/send',
      icon: Send,
      title: t.nav.send,
      desc: t.hero.subtitle,
      accent: 'text-cyan-600 dark:text-[#06B6D4] bg-cyan-500/10',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: t.nav.cscHub}]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-[#F8FAFC]">
            {t.csc.hubTitle}
          </h1>
          <p className="max-w-3xl text-sm text-slate-600 sm:text-base dark:text-[#94A3B8]">
            {t.csc.hubSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={localizePath('/csc/workspace')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400"
          >
            <Monitor className="h-4 w-4" />
            <span>CSC Desktop Studio</span>
          </Link>
          <Link
            to={localizePath('/pdf-editor')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-50/70 px-4 text-xs font-semibold text-cyan-800 hover:border-cyan-500/70 dark:bg-cyan-500/10 dark:text-[#06B6D4]"
          >
            <FilePenLine className="h-4 w-4" />
            <span>PDF Editor</span>
          </Link>
          <Link
            to={localizePath('/upi')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200"
          >
            <QrCode className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>DropX UPI</span>
          </Link>
          <Link
            to={localizePath('/operator')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200"
          >
            <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{t.csc.openOperator}</span>
          </Link>
        </div>
      </div>

      <CscModeSwitcher showUrlConfig />

      {qrTargetUrl && <LocalQrBanner targetUrl={qrTargetUrl} />}

      {/* Featured Desktop Workspace Banner */}
      <Link
        to={localizePath('/csc/workspace')}
        className="glass-card group flex flex-col justify-between gap-4 rounded-2xl border border-cyan-500/40 bg-gradient-to-r from-cyan-50/90 via-white to-blue-50/70 p-6 transition-all hover:border-cyan-500/75 sm:flex-row sm:items-center dark:from-cyan-500/12 dark:via-[#101A2B] dark:to-blue-500/10"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-600 text-white shadow-md dark:bg-[#06B6D4] dark:text-[#070B14]">
            <Monitor className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-[#F8FAFC]">
              CSC Document &amp; Image Studio
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-[#94A3B8]">
              Windows-style desktop workspace for PDF editing, signatures, merge/split, image enhancement, background tools, A4 passport photo sheets, and full print preview before sending to the Windows Print Agent.
            </p>
          </div>
        </div>
        <span className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-cyan-600 px-5 text-xs font-bold text-white transition-transform group-hover:translate-x-0.5 dark:bg-[#06B6D4] dark:text-[#070B14]">
          Launch Studio <ArrowRight className="h-4 w-4" />
        </span>
      </Link>

      {/* Quick CSC Service Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.to}
              initial={{opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.3, delay: idx * 0.05}}
            >
              <Link
                to={localizePath(item.to)}
                className="glass-card flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white/90 p-5 transition-all hover:-translate-y-0.5 hover:border-cyan-500/50 dark:border-slate-800/90 dark:bg-[#101A2B]/90"
              >
                <div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-[#06B6D4]">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Live Anonymous Token Queue Display */}
      <section className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]/90">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              {t.csc.liveQueueTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
            {queueSummary.paused && (
              <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <PauseCircle className="h-4 w-4" />
                {t.csc.queuePaused}
              </span>
            )}
            <span className="text-amber-600 dark:text-amber-400">
              {t.csc.pendingCount}: {queueSummary.pendingCount}
            </span>
            <span className="text-cyan-600 dark:text-[#06B6D4]">
              {t.csc.printingCount}: {queueSummary.printingCount}
            </span>
            <span className="text-emerald-600 dark:text-[#22C55E]">
              {t.csc.completedToday}: {queueSummary.completedToday}
            </span>
          </div>
        </div>

        {queueSummary.entries.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
            {t.csc.queueEmpty}
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {queueSummary.entries.map((entry) => (
              <div
                key={entry.tokenNumber}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-[#0B1220]"
              >
                <div>
                  <p className="font-mono text-base font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                    {entry.tokenNumber}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    {entry.paperSize} · {entry.colorMode === 'color' ? 'Color' : 'B&W'} · {entry.billablePages}p
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p
                    className={`font-bold uppercase ${
                      entry.status === 'printing' || entry.status === 'claimed'
                        ? 'text-cyan-600 dark:text-[#06B6D4]'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    #{entry.queuePosition} · {entry.status}
                  </p>
                  <p className="font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
                    ~{entry.estimatedWaitMinutes} {t.csc.minutesShort}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
