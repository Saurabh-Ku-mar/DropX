import React, {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {UpiModuleNav} from '../components/UpiModuleNav';
import {useI18n} from '../lib/i18n';
import {
  formatInr,
  formatShortDate,
  getCentreStatusClasses,
  getOrderStatusClasses,
  upiRequest,
  type AdminOverviewResponse,
  type CentreStatus,
  type PublicUser,
} from '../lib/upiApi';
import {getUpiCopy} from '../lib/upiCopy';

type AdminTab = 'centres' | 'orders' | 'review' | 'refunds' | 'providers' | 'logs';

export const UpiAdminPage: React.FC = () => {
  const {lang} = useI18n();
  const copy = getUpiCopy(lang);

  // Super-admin token strictly in React memory (never localStorage)
  const [token, setToken] = useState('');
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [authSource, setAuthSource] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Login / initial setup forms
  const [identifier, setIdentifier] = useState('superadmin');
  const [password, setPassword] = useState('');
  const [setupUsername, setSetupUsername] = useState('superadmin');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupFullName, setSetupFullName] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('centres');
  const [statusReason, setStatusReason] = useState('');

  useEffect(() => {
    upiRequest<{configured: boolean; needsSetup: boolean; source: string}>('/api/upi/admin/auth-status')
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setAuthSource(res.source);
      })
      .catch(() => {
        setNeedsSetup(false);
      });
  }, []);

  const loadOverview = useCallback(async (authToken: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await upiRequest<AdminOverviewResponse>('/api/upi/admin/overview', {
        token: authToken,
      });
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadOverview(token);
    }
  }, [token, loadOverview]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await upiRequest<{token: string; user: PublicUser}>('/api/upi/admin/setup', {
        method: 'POST',
        body: {
          username: setupUsername.trim(),
          email: setupEmail.trim(),
          fullName: setupFullName.trim(),
          password: setupPassword,
        },
      });
      setToken(res.token);
      setNeedsSetup(false);
      setSetupPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await upiRequest<{token: string; user: PublicUser}>('/api/upi/admin/login', {
        method: 'POST',
        body: {identifier: identifier.trim(), password},
      });
      setToken(res.token);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid super-admin credentials.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await upiRequest('/api/upi/auth/logout', {method: 'POST', token});
      } catch {
        // Clear local state regardless
      }
    }
    setToken('');
    setOverview(null);
  };

  const handleCentreStatus = async (cscId: string, status: CentreStatus) => {
    if (!token) return;
    setError('');
    try {
      await upiRequest(`/api/upi/admin/centres/${cscId}/status`, {
        method: 'PATCH',
        token,
        body: {
          status,
          reason: statusReason.trim() || `Admin updated centre status to ${status}`,
        },
      });
      setStatusReason('');
      await loadOverview(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update centre status.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: copy.brand, to: '/upi'}, {label: copy.navAdmin}]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
            {lang === 'hi' ? 'DropX UPI सुपर-एडमिन कंसोल' : 'DropX UPI Super-Admin Console'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'hi'
              ? 'पृथक सुपर-एडमिन भूमिका: सभी CSC केंद्र, भुगतान प्रोवाइडर, मैनुअल समीक्षा कतार और ऑडिट लॉग।'
              : 'Separate SUPER_ADMIN role for managing CSC centres, payment providers, global reviews, refunds, and audit logs.'}
          </p>
        </div>

        {token && overview && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOverview(token)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{lang === 'hi' ? 'रिफ्रेश' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{lang === 'hi' ? 'लॉग आउट' : 'Sign Out'}</span>
            </button>
          </div>
        )}
      </div>

      <UpiModuleNav testMode={overview?.testMode} storageMode={overview?.storageMode} />

      {!token ? (
        <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0B1220]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {needsSetup
              ? lang === 'hi'
                ? 'पहला सुपर-एडमिन सेटअप'
                : 'Initial Super-Admin Setup'
              : lang === 'hi'
                ? 'सुपर-एडमिन लॉग इन'
                : 'Super-Admin Sign In'}
          </h2>
          {authSource === 'env' && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'hi'
                ? 'UPI_ADMIN_PASSCODE सर्वर पर्यावरण से प्रबंधित है।'
                : 'Managed by UPI_ADMIN_PASSCODE environment variable.'}
            </p>
          )}

          {authError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {needsSetup ? (
            <form onSubmit={handleSetup} className="mt-4 space-y-3">
              <input required value={setupUsername} onChange={(e) => setSetupUsername(e.target.value)} placeholder="Admin Username" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              <input required type="email" value={setupEmail} onChange={(e) => setSetupEmail(e.target.value)} placeholder="Admin Email" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              <input required value={setupFullName} onChange={(e) => setSetupFullName(e.target.value)} placeholder="Full Name" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              <input required minLength={12} type="password" value={setupPassword} onChange={(e) => setSetupPassword(e.target.value)} placeholder="Strong Password (min 12 chars)" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              <button type="submit" disabled={authBusy} className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer">
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>{lang === 'hi' ? 'सुपर-एडमिन बनाएं' : 'Complete Setup'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-4 space-y-3">
              <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Username or Email" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              <button type="submit" disabled={authBusy} className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer">
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>{lang === 'hi' ? 'कंसोल खोलें' : 'Sign In'}</span>
              </button>
            </form>
          )}
        </section>
      ) : loading && !overview ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-600 dark:text-[#06B6D4]" />
        </div>
      ) : overview ? (
        <div className="space-y-6">
          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* KPI Overview */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {label: lang === 'hi' ? 'कुल केंद्र' : 'Centres', value: `${overview.metrics.activeCentres}/${overview.metrics.totalCentres}`},
              {label: lang === 'hi' ? 'कुल ऑर्डर' : 'Total Orders', value: String(overview.metrics.totalOrders)},
              {label: lang === 'hi' ? 'कुल संग्रह' : 'Collections', value: formatInr(overview.metrics.totalCollectionsPaise)},
              {label: lang === 'hi' ? 'लंबित' : 'Pending', value: String(overview.metrics.pendingCount)},
              {label: lang === 'hi' ? 'समीक्षा कतार' : 'Manual Review', value: String(overview.metrics.manualReviewCount)},
              {label: lang === 'hi' ? 'रिफंड' : 'Refunds', value: formatInr(overview.metrics.refundedAmountPaise)},
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#0B1220]">
                <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            {(
              [
                ['centres', `${lang === 'hi' ? 'केंद्र' : 'Centres'} (${overview.centres.length})`],
                ['orders', `${lang === 'hi' ? 'ऑर्डर' : 'Orders'} (${overview.orders.length})`],
                ['review', `${lang === 'hi' ? 'समीक्षा' : 'Reviews'} (${overview.reviewQueue.length})`],
                ['refunds', `${lang === 'hi' ? 'रिफंड' : 'Refunds'} (${overview.refunds.length})`],
                ['providers', lang === 'hi' ? 'प्रोवाइडर' : 'Providers'],
                ['logs', lang === 'hi' ? 'ऑडिट लॉग' : 'Audit Logs'],
              ] as Array<[AdminTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === key
                    ? 'bg-cyan-600 text-white dark:bg-[#06B6D4] dark:text-[#070B14]'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Centres */}
          {activeTab === 'centres' && (
            <div className="space-y-3">
              <input
                type="text"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder={lang === 'hi' ? 'स्थिति बदलने का कारण (वैकल्पिक)' : 'Optional audit reason before suspend/activate'}
                className="min-h-[42px] w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              />
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Centre</th>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {overview.centres.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No CSC centres registered yet.</td></tr>
                    ) : (
                      overview.centres.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">{c.centreName}</p>
                            <p className="text-xs text-slate-500">{c.ownerName} · {c.email}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">{c.cscCode}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{c.district}, {c.state}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${getCentreStatusClasses(c.status)}`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {c.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                onClick={() => void handleCentreStatus(c.id, 'SUSPENDED')}
                                className="min-h-[34px] rounded-md border border-rose-500/35 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 cursor-pointer"
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleCentreStatus(c.id, 'ACTIVE')}
                                className="min-h-[34px] rounded-md border border-emerald-500/35 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 cursor-pointer"
                              >
                                Activate
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Orders */}
          {activeTab === 'orders' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Centre</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {overview.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">{o.orderNumber}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{o.centreName} ({o.cscCode})</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F8FAFC]">{formatInr(o.amountPaise)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${getOrderStatusClasses(o.status)}`}>
                          {copy.statusLabels[o.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{copy.verificationLabels[o.verificationMode]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Review queue */}
          {activeTab === 'review' && (
            <div className="space-y-3">
              {overview.reviewQueue.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0B1220]">
                  No orders in global manual review queue.
                </div>
              ) : (
                overview.reviewQueue.map((item) => (
                  <div key={item.order.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-[#0B1220]">
                    <p className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {item.order.orderNumber} · {formatInr(item.order.amountPaise)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {item.centreName} ({item.cscCode}) · UTR: <span className="font-mono">{item.latestLog?.submittedUtr || '—'}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Refunds */}
          {activeTab === 'refunds' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Refund Amount</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Requested</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {overview.refunds.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No refunds recorded.</td></tr>
                  ) : (
                    overview.refunds.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums">{formatInr(r.refundAmountPaise)}</td>
                        <td className="px-4 py-3 text-xs">{r.refundMode}</td>
                        <td className="px-4 py-3 text-xs font-semibold">{r.status}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{r.reason}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatShortDate(r.requestedAt, lang)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Providers */}
          {activeTab === 'providers' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {overview.providers.map((p) => (
                <div key={p.providerKey} className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">{p.displayName}</h3>
                    <span className={`text-xs font-semibold ${p.isEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                      {p.isEnabled ? 'ACTIVE' : p.configReady ? 'READY' : 'UNCONFIGURED'}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-slate-500">{p.providerKey} · {p.mode}</p>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{p.notes}</p>
                </div>
              ))}
            </div>
          )}

          {/* Audit Logs */}
          {activeTab === 'logs' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {overview.auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-500">{formatShortDate(log.createdAt, lang)}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">{log.actorRole}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-[#F8FAFC]">{log.action}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{log.entityType}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-500">{log.ipAddress}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
