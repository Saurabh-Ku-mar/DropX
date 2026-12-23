import React, {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Printer,
  QrCode,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {UpiPaymentCard} from '../components/UpiPaymentCard';
import {useCsc} from '../context/CscContext';
import {
  getSavedCustomerJobs,
  type PrintJobView,
  removeCustomerJobRef,
  type SavedCustomerJobRef,
} from '../lib/cscApi';
import {useI18n} from '../lib/i18n';
import {downloadReceiptPdf} from '../lib/receiptPdf';

export const CustomerDashboardPage: React.FC = () => {
  const {t, localizePath} = useI18n();
  const {apiBaseUrl, networkInfo} = useCsc();

  const [savedRefs, setSavedRefs] = useState<SavedCustomerJobRef[]>(() => getSavedCustomerJobs());
  const [jobsMap, setJobsMap] = useState<Record<string, PrintJobView>>({});
  const [tokenQuery, setTokenQuery] = useState('');
  const [lookupResult, setLookupResult] = useState<Partial<PrintJobView> | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const refreshSavedJobs = useCallback(async () => {
    const refs = getSavedCustomerJobs();
    setSavedRefs(refs);
    const nextMap: Record<string, PrintJobView> = {};
    await Promise.all(
      refs.slice(0, 15).map(async (ref) => {
        try {
          const res = await fetch(`${apiBaseUrl}/api/csc/jobs/${encodeURIComponent(ref.id)}`, {
            headers: {'X-Customer-Token': ref.customerAccessToken},
            cache: 'no-store',
          });
          if (res.ok) {
            const data = await res.json();
            if (data.job) nextMap[ref.id] = data.job as PrintJobView;
          }
        } catch {
          // Offline / unavailable
        }
      })
    );
    setJobsMap(nextMap);
  }, [apiBaseUrl]);

  useEffect(() => {
    void refreshSavedJobs();
    const timer = setInterval(() => void refreshSavedJobs(), 10_000);
    return () => clearInterval(timer);
  }, [refreshSavedJobs]);

  const handleTrackToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenQuery.trim().toUpperCase();
    if (!cleaned) return;
    setLookupError(null);
    setLookupResult(null);
    try {
      const ref = savedRefs.find((r) => r.tokenNumber.toUpperCase() === cleaned);
      const headers: Record<string, string> = {};
      if (ref) headers['X-Customer-Token'] = ref.customerAccessToken;
      const res = await fetch(`${apiBaseUrl}/api/csc/jobs/track/${encodeURIComponent(cleaned)}`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Token not found.');
      setLookupResult(data.job);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not look up token.');
    }
  };

  const handleDeleteDoc = async (ref: SavedCustomerJobRef) => {
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/jobs/${encodeURIComponent(ref.id)}/document`, {
        method: 'DELETE',
        headers: {'X-Customer-Token': ref.customerAccessToken},
      });
      if (res.ok) {
        await refreshSavedJobs();
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleRemoveHistory = (id: string) => {
    removeCustomerJobRef(id);
    setSavedRefs(getSavedCustomerJobs());
  };

  const handleClaimPayment = async (ref: SavedCustomerJobRef, paymentRef: string) => {
    const res = await fetch(`${apiBaseUrl}/api/csc/jobs/${encodeURIComponent(ref.id)}/payment-claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Customer-Token': ref.customerAccessToken,
      },
      body: JSON.stringify({paymentRef}),
    });
    if (res.ok) await refreshSavedJobs();
  };

  const statusColor = (status?: string) => {
    if (status === 'completed') return 'text-emerald-600 dark:text-[#22C55E]';
    if (status === 'failed' || status === 'cancelled') return 'text-red-600 dark:text-red-400';
    if (status === 'printing' || status === 'claimed') return 'text-cyan-600 dark:text-[#06B6D4]';
    return 'text-amber-600 dark:text-amber-400';
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: t.customer.title}]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-[#F8FAFC]">
            {t.customer.title}
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 sm:text-base dark:text-[#94A3B8]">
            {t.customer.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={localizePath('/documents')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200"
          >
            <Wrench className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{t.csc.openDocs}</span>
          </Link>
          <Link
            to={localizePath('/print')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
          >
            <Printer className="h-4 w-4" />
            <span>{t.csc.openPrint}</span>
          </Link>
        </div>
      </div>

      {/* Token Lookup */}
      <form
        onSubmit={handleTrackToken}
        className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-slate-800/90 dark:bg-[#101A2B]/90"
      >
        <label className="block text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
          {t.customer.lookupTitle}
        </label>
        <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={tokenQuery}
            onChange={(e) => setTokenQuery(e.target.value.toUpperCase())}
            placeholder={t.customer.lookupPlaceholder}
            className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm tracking-wider text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
          />
          <button
            type="submit"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-500 dark:bg-[#2563EB] cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>{t.customer.trackBtn}</span>
          </button>
        </div>

        {lookupError && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="h-4 w-4" />
            {lookupError}
          </p>
        )}

        {lookupResult && (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 text-xs sm:grid-cols-4">
            <div>
              <p className="text-slate-500 dark:text-[#94A3B8]">{t.csc.tokenLabel}</p>
              <p className="font-mono text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                {lookupResult.tokenNumber}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-[#94A3B8]">{t.customer.jobStatus}</p>
              <p className={`font-semibold uppercase ${statusColor(lookupResult.status)}`}>
                {lookupResult.status}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-[#94A3B8]">{t.csc.positionLabel}</p>
              <p className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">
                {lookupResult.queuePosition ? `#${lookupResult.queuePosition} (${lookupResult.estimatedWaitMinutes}m)` : '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-[#94A3B8]">{t.customer.payStatus}</p>
              <p className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">
                ₹{lookupResult.totalPrice?.toFixed(2)} · {lookupResult.paymentStatus?.replace('_', ' ')}
              </p>
            </div>
          </div>
        )}
      </form>

      {/* Scan to Phone CTA Card */}
      <div className="glass-card flex flex-col items-start justify-between gap-4 rounded-2xl border border-cyan-500/25 bg-white/85 p-5 sm:flex-row sm:items-center dark:bg-[#101A2B]/85">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              {t.customer.scanToPhoneTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">{t.customer.scanToPhoneDesc}</p>
          </div>
        </div>
        <Link
          to={localizePath('/receive')}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/15 dark:text-[#06B6D4]"
        >
          {t.nav.receive}
        </Link>
      </div>

      {/* Saved Customer Jobs */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
          {t.customer.recentTitle}
        </h2>

        {savedRefs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#101A2B]/60 dark:text-[#94A3B8]">
            {t.customer.empty}
          </div>
        ) : (
          <div className="space-y-4">
            {savedRefs.map((ref) => {
              const job = jobsMap[ref.id];
              return (
                <div
                  key={ref.id}
                  className="glass-card space-y-4 rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-slate-800/90 dark:bg-[#101A2B]/90"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-lg font-extrabold text-cyan-600 dark:text-[#06B6D4]">
                          {ref.tokenNumber}
                        </span>
                        {job && (
                          <span className={`text-xs font-bold uppercase ${statusColor(job.status)}`}>
                            {job.status}
                          </span>
                        )}
                        {job?.agentConfirmed && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-[#22C55E]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t.customer.spoolerVerified}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {job?.fileName || ref.fileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                        {new Date(ref.createdAt).toLocaleString('en-IN')} · ₹{(job?.totalPrice ?? ref.totalPrice).toFixed(2)}
                        {job ? ` · ${job.selectedPageCount}p × ${job.copies} (${job.paperSize})` : ''}
                      </p>
                      {job && !job.agentConfirmed && job.status === 'pending' && (
                        <p className="text-xs text-amber-600 dark:text-amber-400">{t.customer.awaitingSpooler}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {job && (
                        <button
                          type="button"
                          onClick={() => void downloadReceiptPdf(job, networkInfo?.center)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      )}
                      {job && !job.fileDeleted ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteDoc(ref)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-semibold text-red-600 hover:bg-red-500/20 dark:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t.customer.deleteDoc}</span>
                        </button>
                      ) : job?.fileDeleted ? (
                        <span className="inline-flex min-h-[38px] items-center rounded-xl bg-slate-100 px-3 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {t.customer.deletedBadge}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRemoveHistory(ref.id)}
                          className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 px-3 text-xs text-slate-500 cursor-pointer dark:border-slate-700"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {job && job.paymentStatus !== 'paid' && (
                    <UpiPaymentCard
                      upiId={networkInfo?.center.upiId || ''}
                      payeeName={networkInfo?.center.upiPayeeName || networkInfo?.center.centerName || 'DROPX CSC'}
                      amount={job.totalPrice}
                      tokenNumber={job.tokenNumber}
                      paymentStatus={job.paymentStatus}
                      onClaimPayment={(utr) => handleClaimPayment(ref, utr)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
