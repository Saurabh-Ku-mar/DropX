import React, {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePenLine,
  IndianRupee,
  KeyRound,
  LogOut,
  PauseCircle,
  PlayCircle,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {LocalQrBanner} from '../components/LocalQrBanner';
import {SendPanel} from '../components/SendPanel';
import {TransferMonitor} from '../components/TransferMonitor';
import {useCsc} from '../context/CscContext';
import type {CenterPublicConfig, DailyStats, PricingConfig, PrinterInfo, PrintJobView} from '../lib/cscApi';
import {formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';

type OperatorTab = 'queue' | 'stats' | 'agent' | 'pricing' | 'scan';

interface DashboardPayload {
  jobs: PrintJobView[];
  stats: DailyStats;
  queuePaused: boolean;
  pricing: PricingConfig;
  center: CenterPublicConfig;
  agent: {
    connected: boolean;
    agentName: string;
    platform: string;
    version: string;
    lastSeenAt: number;
    printers: PrinterInfo[];
    defaultPrinter: string;
    note: string;
  };
  agentToken: {configured: boolean; source: 'env' | 'local' | 'none'; hint: string};
  authSource: 'env' | 'local' | 'none';
  interfaces: Array<{interfaceName: string; address: string; isPrivate: boolean}>;
}

export const OperatorDashboardPage: React.FC = () => {
  const {t, localizePath} = useI18n();
  const navigate = useNavigate();
  const {
    apiBaseUrl,
    operatorToken,
    setOperatorToken,
    networkInfo,
    refreshNetworkInfo,
    setPendingWorkspaceFile,
  } = useCsc();

  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<OperatorTab>('queue');
  const [filter, setFilter] = useState<'all' | 'pending' | 'printing' | 'completed' | 'failed'>('all');
  const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [pricingForm, setPricingForm] = useState<PricingConfig | null>(null);
  const [centerForm, setCenterForm] = useState<CenterPublicConfig | null>(null);
  const [generatedAgentToken, setGeneratedAgentToken] = useState<string | null>(null);
  const [copiedTok, setCopiedTok] = useState(false);

  const checkAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/auth-status`, {cache: 'no-store'});
      if (res.ok) {
        const data = await res.json();
        setNeedsSetup(Boolean(data.needsSetup));
      }
    } catch {
      setAuthError('Could not reach CSC backend server.');
    } finally {
      setAuthLoading(false);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchDashboard = useCallback(async () => {
    if (!operatorToken) return;
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/csc/operator/dashboard?date=${encodeURIComponent(reportDate)}`,
        {
          headers: {Authorization: `Bearer ${operatorToken}`},
          cache: 'no-store',
        }
      );
      if (res.status === 401) {
        setOperatorToken(null);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as DashboardPayload;
      setDashboard(data);
      setPricingForm((prev) => prev || data.pricing);
      setCenterForm((prev) => prev || data.center);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    }
  }, [apiBaseUrl, operatorToken, reportDate, setOperatorToken]);

  useEffect(() => {
    if (!operatorToken) return;
    void fetchDashboard();
    const timer = setInterval(() => void fetchDashboard(), 8_000);
    return () => clearInterval(timer);
  }, [operatorToken, fetchDashboard]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/setup`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password: passwordInput}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Setup failed.');
      setOperatorToken(String(data.token));
      setNeedsSetup(false);
      setPasswordInput('');
      setConfirmPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/login`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({password: passwordInput}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid password.');
      setOperatorToken(String(data.token));
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (operatorToken) {
      await fetch(`${apiBaseUrl}/api/csc/operator/logout`, {
        method: 'POST',
        headers: {Authorization: `Bearer ${operatorToken}`},
      }).catch(() => {});
    }
    setOperatorToken(null);
    setDashboard(null);
    setPricingForm(null);
    setCenterForm(null);
  };

  const runJobAction = async (jobId: string, action: string) => {
    if (!operatorToken) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/jobs/${encodeURIComponent(jobId)}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${operatorToken}`,
        },
        body: JSON.stringify({action}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      await fetchDashboard();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleViewJobFile = async (job: PrintJobView) => {
    if (!operatorToken) return;
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/jobs/${encodeURIComponent(job.id)}/file`, {
        headers: {Authorization: `Bearer ${operatorToken}`},
      });
      if (!res.ok) throw new Error('File is unavailable or deleted.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not open file.');
    }
  };

  const handleOpenInStudio = async (job: PrintJobView) => {
    if (!operatorToken) return;
    setActionError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/jobs/${encodeURIComponent(job.id)}/file`, {
        headers: {Authorization: `Bearer ${operatorToken}`},
      });
      if (!res.ok) throw new Error('Customer file is unavailable or already auto-deleted.');
      const blob = await res.blob();
      const file = new File([blob], job.fileName, {type: job.mimeType || blob.type || 'application/pdf'});
      setPendingWorkspaceFile({
        file,
        pageCount: job.totalDocumentPages,
        sourceJob: {
          id: job.id,
          tokenNumber: job.tokenNumber,
          customerName: job.customerName,
          fileName: job.fileName,
          paperSize: job.paperSize,
          colorMode: job.colorMode,
          duplex: job.duplex,
          orientation: job.orientation,
          copies: job.copies,
          pageSelection: job.pageSelection,
          pageRange: job.pageRange,
          printerName: job.printerName,
          instructions: job.instructions,
        },
      });
      navigate(localizePath('/csc/workspace'));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not load file into Desktop Studio.');
    }
  };

  const handleTogglePause = async () => {
    if (!operatorToken || !dashboard) return;
    const res = await fetch(`${apiBaseUrl}/api/csc/operator/queue/pause`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${operatorToken}`,
      },
      body: JSON.stringify({paused: !dashboard.queuePaused}),
    });
    if (res.ok) await fetchDashboard();
  };

  const handleExportCsv = async () => {
    if (!operatorToken) return;
    const res = await fetch(
      `${apiBaseUrl}/api/csc/operator/reports/csv?date=${encodeURIComponent(reportDate)}`,
      {headers: {Authorization: `Bearer ${operatorToken}`}}
    );
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dropx-csc-report-${reportDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorToken || !pricingForm || !centerForm) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/csc/operator/config`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${operatorToken}`,
        },
        body: JSON.stringify({pricing: pricingForm, center: centerForm}),
      });
      if (!res.ok) throw new Error('Failed to save settings.');
      setActionSuccess(t.operator.savedOk);
      await fetchDashboard();
      void refreshNetworkInfo();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleRotateAgentToken = async () => {
    if (!operatorToken) return;
    setActionError(null);
    const res = await fetch(`${apiBaseUrl}/api/csc/operator/agent-token`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${operatorToken}`},
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || 'Could not generate agent token.');
      return;
    }
    setGeneratedAgentToken(String(data.token));
    await fetchDashboard();
  };

  // ---- AUTH GATE ----
  if (authLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <div className="h-56 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  if (!operatorToken) {
    return (
      <div className="mx-auto max-w-md space-y-6 px-4 py-12">
        <Breadcrumbs items={[{label: t.operator.title}]} />
        <div className="glass-card rounded-2xl border border-cyan-500/30 bg-white/90 p-6 shadow-xl dark:bg-[#101A2B]/90">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/12 text-cyan-600 dark:text-[#06B6D4]">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-extrabold text-slate-900 dark:text-[#F8FAFC]">
            {needsSetup ? t.operator.setupTitle : t.operator.loginTitle}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
            {needsSetup ? t.operator.setupDesc : t.operator.loginDesc}
          </p>

          {authError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={needsSetup ? handleSetup : handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.operator.passwordLabel}
              </label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
                minLength={needsSetup ? 8 : 1}
                autoFocus
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-cyan-500/40 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-cyan-500/40 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{needsSetup ? t.operator.setupBtn : t.operator.loginBtn}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const jobs = dashboard?.jobs || [];
  const filteredJobs = jobs.filter((j) => {
    if (filter === 'all') return true;
    if (filter === 'printing') return j.status === 'printing' || j.status === 'claimed';
    return j.status === filter;
  });

  const stats = dashboard?.stats;
  const qrUrl = networkInfo?.lanUrl || (typeof window !== 'undefined' ? window.location.origin : '');

  const tabs: Array<{id: OperatorTab; label: string; icon: React.ElementType}> = [
    {id: 'queue', label: t.operator.tabQueue, icon: Printer},
    {id: 'stats', label: t.operator.tabStats, icon: BarChart3},
    {id: 'agent', label: t.operator.tabAgent, icon: QrCode},
    {id: 'pricing', label: t.operator.tabPricing, icon: Settings},
    {id: 'scan', label: t.operator.tabScan, icon: ExternalLink},
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: t.operator.title}]} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
            {t.operator.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">{t.operator.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleTogglePause()}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold cursor-pointer ${
              dashboard?.queuePaused
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            {dashboard?.queuePaused ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
            <span>{dashboard?.queuePaused ? t.operator.resumeQueue : t.operator.pauseQueue}</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchDashboard()}
            className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.operator.logoutBtn}</span>
          </button>
        </div>
      </div>

      {/* Real-time KPI Row */}
      {stats && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-4 dark:border-slate-800 dark:bg-[#101A2B]/90">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <IndianRupee className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{t.operator.incomeToday}</span>
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              ₹{stats.totalIncome.toFixed(2)}
            </p>
          </div>
          <div className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-4 dark:border-slate-800 dark:bg-[#101A2B]/90">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-[#22C55E]" />
              <span>{t.operator.paidIncome}</span>
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-600 dark:text-[#22C55E] tabular-nums">
              ₹{stats.paidIncome.toFixed(2)}
            </p>
          </div>
          <div className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-4 dark:border-slate-800 dark:bg-[#101A2B]/90">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <Printer className="h-4 w-4 text-blue-600 dark:text-[#2563EB]" />
              <span>{t.operator.printsToday}</span>
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {stats.totalPrintPages}
            </p>
          </div>
          <div className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-4 dark:border-slate-800 dark:bg-[#101A2B]/90">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <Users className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{t.operator.customersToday}</span>
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {stats.uniqueCustomers}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setActionError(null);
                setActionSuccess(null);
              }}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-4 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:border-[#06B6D4] dark:text-[#06B6D4]'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* TAB: LIVE QUEUE */}
      {tab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                {id: 'all', label: t.operator.filterAll},
                {id: 'pending', label: t.operator.filterPending},
                {id: 'printing', label: t.operator.filterPrinting},
                {id: 'completed', label: t.operator.filterCompleted},
                {id: 'failed', label: t.operator.filterFailed},
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                  filter === f.id
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#94A3B8]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-[#94A3B8]">
              {t.operator.noJobs}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredJobs.map((job) => (
                <div
                  key={job.id}
                  className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-slate-800 dark:bg-[#101A2B]/90"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-lg font-extrabold text-cyan-600 dark:text-[#06B6D4]">
                          {job.tokenNumber}
                        </span>
                        <span className="text-xs font-bold uppercase text-slate-700 dark:text-slate-200">
                          {job.status}
                        </span>
                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                          {job.paymentStatus.replace('_', ' ').toUpperCase()}
                        </span>
                        {job.priority === 'urgent' && (
                          <span className="text-xs font-bold text-red-600 dark:text-red-400">URGENT</span>
                        )}
                        {job.editedFromJobId && (
                          <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-700 dark:text-[#06B6D4]">
                            EDITED OUTPUT
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{job.fileName}</p>
                      <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                        {job.customerName} {job.mobileNumber ? `· ${job.mobileNumber}` : ''} · {formatBytes(job.fileSize)} ·{' '}
                        {job.selectedPageCount}p × {job.copies} · {job.paperSize} · {job.colorMode === 'color' ? 'Color' : 'B&W'} ·{' '}
                        {job.duplex === 'double' ? 'Duplex' : 'Single'} · ₹{job.totalPrice.toFixed(2)}
                      </p>
                      {job.instructions && (
                        <p className="text-xs italic text-slate-500 dark:text-[#94A3B8]">“{job.instructions}”</p>
                      )}
                      {job.errorMessage && (
                        <p className="text-xs text-red-600 dark:text-red-400">Error: {job.errorMessage}</p>
                      )}
                      {job.paymentRef && (
                        <p className="font-mono text-xs text-cyan-700 dark:text-cyan-300">Ref: {job.paymentRef}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!job.fileDeleted && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleOpenInStudio(job)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-cyan-600 px-3 text-xs font-bold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                          >
                            <FilePenLine className="h-3.5 w-3.5" />
                            Edit &amp; Print
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleViewJobFile(job)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-[#0B1220] cursor-pointer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {t.operator.viewFile}
                          </button>
                        </>
                      )}
                      {job.paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => void runJobAction(job.id, 'mark_paid')}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.operator.markPaid}
                        </button>
                      )}
                      {(job.status === 'failed' || job.status === 'cancelled') && !job.fileDeleted && (
                        <button
                          type="button"
                          onClick={() => void runJobAction(job.id, 'retry')}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {t.operator.retryJob}
                        </button>
                      )}
                      {job.status !== 'completed' && job.status !== 'cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void runJobAction(job.id, 'manual_complete')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-500/40 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                          >
                            {t.operator.markPrintedManual}
                          </button>
                          <button
                            type="button"
                            onClick={() => void runJobAction(job.id, 'cancel')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-500/40 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            {t.operator.cancelJob}
                          </button>
                        </>
                      )}
                      {!job.fileDeleted && (
                        <button
                          type="button"
                          onClick={() => void runJobAction(job.id, 'delete_file')}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t.operator.deleteFile}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: DAILY REPORTS & CSV */}
      {tab === 'stats' && stats && (
        <div className="glass-card space-y-5 rounded-2xl border border-slate-200 bg-white/90 p-6 dark:border-slate-800 dark:bg-[#101A2B]/90">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">Report Date:</label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono dark:border-slate-700 dark:bg-[#0B1220]"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-600 px-5 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{t.operator.exportCsv}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500">Total Jobs</p>
              <p className="mt-1 font-mono text-xl font-bold">{stats.totalJobs}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500">Completed</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-600">{stats.completedCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500">Failed</p>
              <p className="mt-1 font-mono text-xl font-bold text-red-600">{stats.failedCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500">Pending Payment</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-600">₹{stats.unpaidIncome.toFixed(2)}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PRINT AGENT & LOCAL QR */}
      {tab === 'agent' && dashboard && (
        <div className="space-y-6">
          <LocalQrBanner targetUrl={qrUrl} />

          <div className="glass-card space-y-4 rounded-2xl border border-slate-200 bg-white/90 p-6 dark:border-slate-800 dark:bg-[#101A2B]/90">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Windows DropX Print Agent
                </h2>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  Status:{' '}
                  <strong className={dashboard.agent.connected ? 'text-emerald-600' : 'text-amber-600'}>
                    {dashboard.agent.connected ? `Connected (${dashboard.agent.agentName})` : 'Offline'}
                  </strong>
                  {dashboard.agent.note ? ` · ${dashboard.agent.note}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRotateAgentToken()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                <span>{t.operator.generateAgentToken}</span>
              </button>
            </div>

            {generatedAgentToken && (
              <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">{t.operator.agentTokenOnce}</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto rounded-lg bg-slate-950 px-3 py-2 font-mono text-xs text-cyan-300">
                    {generatedAgentToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(generatedAgentToken);
                      setCopiedTok(true);
                      setTimeout(() => setCopiedTok(false), 2000);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedTok ? t.send.copied : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Configured agent token: <span className="font-mono">{dashboard.agentToken.configured ? `${dashboard.agentToken.hint} (${dashboard.agentToken.source})` : 'None yet'}</span>
            </div>

            {dashboard.agent.printers.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dashboard.agent.printers.map((p) => (
                  <div
                    key={p.name}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-[#0B1220]"
                  >
                    <p className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {p.name} {p.isDefault ? '(Default)' : ''}
                    </p>
                    <p className="mt-1 text-slate-500">
                      Status: <strong className="uppercase">{p.status}</strong> {p.portName ? `· ${p.portName}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PRICING & UPI */}
      {tab === 'pricing' && pricingForm && centerForm && (
        <form
          onSubmit={handleSaveConfig}
          className="glass-card space-y-6 rounded-2xl border border-slate-200 bg-white/90 p-6 dark:border-slate-800 dark:bg-[#101A2B]/90"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              Per-Page Rates (INR)
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {(
                [
                  ['a4Bw', 'A4 B&W'],
                  ['a4Color', 'A4 Color'],
                  ['a3Bw', 'A3 B&W'],
                  ['a3Color', 'A3 Color'],
                  ['a5Bw', 'A5 B&W'],
                  ['a5Color', 'A5 Color'],
                  ['legalBw', 'Legal B&W'],
                  ['legalColor', 'Legal Color'],
                  ['letterBw', 'Letter B&W'],
                  ['letterColor', 'Letter Color'],
                  ['duplexDiscountPercent', 'Duplex Discount %'],
                  ['urgentSurcharge', 'Urgent Fee (₹)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">{label}</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={pricingForm[key] ?? (key === 'a3Bw' ? 8 : key === 'a3Color' ? 25 : 0)}
                    onChange={(e) => setPricingForm({...pricingForm, [key]: Number(e.target.value)})}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              CSC Center, UPI &amp; Automation Policy
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">Center Name</label>
                <input
                  type="text"
                  value={centerForm.centerName}
                  onChange={(e) => setCenterForm({...centerForm, centerName: e.target.value})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">Contact Phone</label>
                <input
                  type="text"
                  value={centerForm.contactPhone}
                  onChange={(e) => setCenterForm({...centerForm, contactPhone: e.target.value})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">UPI ID (e.g. name@ybl)</label>
                <input
                  type="text"
                  value={centerForm.upiId}
                  onChange={(e) => setCenterForm({...centerForm, upiId: e.target.value})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">UPI Payee Name</label>
                <input
                  type="text"
                  value={centerForm.upiPayeeName}
                  onChange={(e) => setCenterForm({...centerForm, upiPayeeName: e.target.value})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">File Retention (Hours)</label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={centerForm.retentionHours}
                  onChange={(e) => setCenterForm({...centerForm, retentionHours: Number(e.target.value)})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">Max Upload Size (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={centerForm.maxUploadMb}
                  onChange={(e) => setCenterForm({...centerForm, maxUploadMb: Number(e.target.value)})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">Center Address</label>
                <input
                  type="text"
                  value={centerForm.address}
                  onChange={(e) => setCenterForm({...centerForm, address: e.target.value})}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-[#0B1220]"
                />
              </div>
            </div>

            <label className="mt-4 flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={centerForm.autoPrintEnabled}
                onChange={(e) => setCenterForm({...centerForm, autoPrintEnabled: e.target.checked})}
                className="h-4 w-4 accent-cyan-500"
              />
              <span>Allow Windows Print Agent to automatically pick up &amp; print submitted jobs</span>
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-6 text-sm font-semibold text-white hover:opacity-95 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{t.operator.saveConfig}</span>
          </button>
        </form>
      )}

      {/* TAB: SCAN TO PHONE (Real encrypted WebRTC workflow reusing existing SendPanel!) */}
      {tab === 'scan' && (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl border border-cyan-500/30 bg-white/85 p-4 text-sm text-slate-600 dark:bg-[#101A2B]/85 dark:text-[#94A3B8]">
            {t.operator.scanToPhoneDesc}
          </div>
          <SendPanel />
          <TransferMonitor />
        </div>
      )}
    </div>
  );
};
