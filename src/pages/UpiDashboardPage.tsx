import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {UpiModuleNav} from '../components/UpiModuleNav';
import {useI18n} from '../lib/i18n';
import {
  downloadAuthenticatedCsv,
  formatInr,
  formatShortDate,
  getCentreStatusClasses,
  getOrderStatusClasses,
  upiRequest,
  type CscCentre,
  type CscUpiConfig,
  type DashboardOverviewResponse,
  type PaymentOrderStatus,
  type PublicUser,
  type UpiConfigStatus,
  type UpiOrderView,
  type UpiQrMode,
} from '../lib/upiApi';
import {getUpiCopy} from '../lib/upiCopy';

type DashboardTab = 'orders' | 'review' | 'transactions' | 'refunds' | 'upi' | 'profile';

export const UpiDashboardPage: React.FC = () => {
  const {lang} = useI18n();
  const copy = getUpiCopy(lang);

  // Strictly in-memory session token (never localStorage or sessionStorage)
  const [token, setToken] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Login form
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration form
  const [regCentreName, setRegCentreName] = useState('');
  const [regOwnerName, setRegOwnerName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regDistrict, setRegDistrict] = useState('');
  const [regState, setRegState] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regUpiId, setRegUpiId] = useState('');

  // Dashboard data
  const [overview, setOverview] = useState<DashboardOverviewResponse | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState('');
  const [activeTab, setActiveTab] = useState<DashboardTab>('orders');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentOrderStatus>('ALL');
  const [exportingCsv, setExportingCsv] = useState(false);

  // Manual review modal/inline state
  const [selectedOrder, setSelectedOrder] = useState<UpiOrderView | null>(null);
  const [decisionType, setDecisionType] = useState<'APPROVED' | 'REJECTED' | 'INFO_REQUESTED'>('APPROVED');
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionUtr, setDecisionUtr] = useState('');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [confirmDupOverride, setConfirmDupOverride] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionMsg, setDecisionMsg] = useState('');

  // Refund state
  const [refundOrderId, setRefundOrderId] = useState('');
  const [refundAmountInr, setRefundAmountInr] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundMode, setRefundMode] = useState<'MANUAL_COUNTER' | 'PROVIDER_API'>('MANUAL_COUNTER');
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundMsg, setRefundMsg] = useState('');

  // UPI config form
  const [cfgUpiId, setCfgUpiId] = useState('');
  const [cfgMerchantName, setCfgMerchantName] = useState('');
  const [cfgBankLabel, setCfgBankLabel] = useState('');
  const [cfgQrMode, setCfgQrMode] = useState<UpiQrMode>('STATIC_UPI');
  const [cfgInstructions, setCfgInstructions] = useState('');
  const [cfgStatus, setCfgStatus] = useState<UpiConfigStatus>('DRAFT');
  const [cfgBusy, setCfgBusy] = useState(false);
  const [cfgMsg, setCfgMsg] = useState('');

  // Profile & password forms
  const [profCentreName, setProfCentreName] = useState('');
  const [profOwnerName, setProfOwnerName] = useState('');
  const [profMobile, setProfMobile] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profDistrict, setProfDistrict] = useState('');
  const [profState, setProfState] = useState('');
  const [profBusy, setProfBusy] = useState(false);
  const [profMsg, setProfMsg] = useState('');

  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');

  const hydrateForms = (data: DashboardOverviewResponse) => {
    setCfgUpiId(data.upiConfig?.upiId || '');
    setCfgMerchantName(data.upiConfig?.merchantDisplayName || data.centre.centreName);
    setCfgBankLabel(data.upiConfig?.bankDisplayLabel || '');
    setCfgQrMode(data.upiConfig?.qrMode || 'STATIC_UPI');
    setCfgInstructions(data.upiConfig?.paymentInstructions || '');
    setCfgStatus(data.upiConfig?.status || 'DRAFT');
    setProfCentreName(data.centre.centreName);
    setProfOwnerName(data.centre.ownerName);
    setProfMobile(data.centre.mobile);
    setProfAddress(data.centre.address);
    setProfDistrict(data.centre.district);
    setProfState(data.centre.state);
  };

  const loadOverview = useCallback(async (authToken: string) => {
    setLoadingDash(true);
    setDashError('');
    try {
      const data = await upiRequest<DashboardOverviewResponse>('/api/upi/dashboard/overview', {
        token: authToken,
      });
      setOverview(data);
      hydrateForms(data);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadOverview(token);
    }
  }, [token, loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await upiRequest<{token: string; user: PublicUser; centre: CscCentre}>(
        '/api/upi/auth/login',
        {method: 'POST', body: {identifier: loginIdentifier.trim(), password: loginPassword}}
      );
      setToken(res.token);
      setLoginPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await upiRequest<{
        token: string;
        user: PublicUser;
        centre: CscCentre;
        upiConfig: CscUpiConfig;
      }>('/api/upi/auth/register', {
        method: 'POST',
        body: {
          centreName: regCentreName.trim(),
          ownerName: regOwnerName.trim(),
          mobile: regMobile.trim(),
          email: regEmail.trim(),
          address: regAddress.trim(),
          district: regDistrict.trim(),
          state: regState.trim(),
          username: regUsername.trim(),
          password: regPassword,
          upiId: regUpiId.trim() || undefined,
        },
      });
      setToken(res.token);
      setRegPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await upiRequest('/api/upi/auth/logout', {method: 'POST', token});
      } catch {
        // Always clear client token memory
      }
    }
    setToken('');
    setOverview(null);
    setSelectedOrder(null);
  };

  const filteredOrders = useMemo(() => {
    const all = overview?.orders || [];
    const q = searchQuery.trim().toLowerCase();
    return all.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.serviceType.toLowerCase().includes(q) ||
        (o.printJobRef || '').toLowerCase().includes(q)
      );
    });
  }, [overview?.orders, searchQuery, statusFilter]);

  const manualReviewOrders = useMemo(
    () => (overview?.orders || []).filter((o) => o.status === 'MANUAL_REVIEW'),
    [overview?.orders]
  );

  const paidOrders = useMemo(
    () => (overview?.orders || []).filter((o) => o.status === 'PAID'),
    [overview?.orders]
  );

  const handleManualDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !token) return;
    setDecisionBusy(true);
    setDecisionMsg('');
    try {
      await upiRequest(`/api/upi/dashboard/orders/${selectedOrder.id}/manual-decision`, {
        method: 'POST',
        token,
        body: {
          decision: decisionType,
          reason: decisionReason.trim(),
          notes: decisionNotes.trim(),
          utrReference: decisionUtr.trim() || undefined,
          confirmDuplicateOverride: confirmDupOverride,
        },
      });
      setDecisionMsg(lang === 'hi' ? 'निर्णय सहेजा गया।' : 'Manual verification decision saved.');
      setSelectedOrder(null);
      setDecisionReason('');
      setDecisionNotes('');
      setDecisionUtr('');
      setConfirmDupOverride(false);
      await loadOverview(token);
    } catch (err) {
      setDecisionMsg(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !refundOrderId) return;
    setRefundBusy(true);
    setRefundMsg('');
    try {
      await upiRequest('/api/upi/dashboard/refunds', {
        method: 'POST',
        token,
        body: {
          orderId: refundOrderId,
          refundAmountInr: Number(refundAmountInr),
          reason: refundReason.trim(),
          refundMode,
        },
      });
      setRefundMsg(lang === 'hi' ? 'रिफंड अनुरोध बनाया गया।' : 'Refund request created.');
      setRefundOrderId('');
      setRefundAmountInr('');
      setRefundReason('');
      await loadOverview(token);
    } catch (err) {
      setRefundMsg(err instanceof Error ? err.message : 'Refund failed.');
    } finally {
      setRefundBusy(false);
    }
  };

  const handleCompleteRefund = async (refundId: string) => {
    if (!token) return;
    try {
      await upiRequest(`/api/upi/dashboard/refunds/${refundId}`, {
        method: 'PATCH',
        token,
        body: {status: 'COMPLETED', providerRefundRef: `MANUAL-${Date.now().toString().slice(-6)}`},
      });
      await loadOverview(token);
    } catch (err) {
      setRefundMsg(err instanceof Error ? err.message : 'Could not update refund.');
    }
  };

  const handleSaveUpiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCfgBusy(true);
    setCfgMsg('');
    try {
      await upiRequest('/api/upi/config', {
        method: 'PUT',
        token,
        body: {
          upiId: cfgUpiId.trim(),
          merchantDisplayName: cfgMerchantName.trim(),
          bankDisplayLabel: cfgBankLabel.trim(),
          qrMode: cfgQrMode,
          paymentInstructions: cfgInstructions.trim(),
          status: cfgStatus,
        },
      });
      setCfgMsg(lang === 'hi' ? 'UPI सेटिंग्स सहेजी गईं।' : 'UPI configuration saved.');
      await loadOverview(token);
    } catch (err) {
      setCfgMsg(err instanceof Error ? err.message : 'Could not save UPI settings.');
    } finally {
      setCfgBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setProfBusy(true);
    setProfMsg('');
    try {
      await upiRequest('/api/upi/profile', {
        method: 'PATCH',
        token,
        body: {
          centreName: profCentreName.trim(),
          ownerName: profOwnerName.trim(),
          mobile: profMobile.trim(),
          address: profAddress.trim(),
          district: profDistrict.trim(),
          state: profState.trim(),
        },
      });
      setProfMsg(lang === 'hi' ? 'प्रोफ़ाइल अपडेट हुई।' : 'Profile updated.');
      await loadOverview(token);
    } catch (err) {
      setProfMsg(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setProfBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPassMsg('');
    try {
      await upiRequest('/api/upi/auth/change-password', {
        method: 'POST',
        token,
        body: {currentPassword: curPass, newPassword: newPass},
      });
      setCurPass('');
      setNewPass('');
      setPassMsg(lang === 'hi' ? 'पासवर्ड बदला गया।' : 'Password updated successfully.');
    } catch (err) {
      setPassMsg(err instanceof Error ? err.message : 'Could not change password.');
    }
  };

  const handleExportCsv = async () => {
    if (!token) return;
    setExportingCsv(true);
    try {
      await downloadAuthenticatedCsv(token);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: copy.brand, to: '/upi'}, {label: copy.navDashboard}]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
            {lang === 'hi' ? 'CSC UPI ऑपरेटर डैशबोर्ड' : 'CSC UPI Operator Dashboard'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'hi'
              ? 'प्रत्येक CSC केंद्र केवल अपने ही भुगतान ऑर्डर, UTR समीक्षा और रिफंड देख सकता है।'
              : 'Each CSC centre only accesses its own payment orders, manual reviews, refunds, and UPI configuration.'}
          </p>
        </div>

        {token && overview && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOverview(token)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
              <span>{lang === 'hi' ? 'रिफ्रेश' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exportingCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'hi' ? 'CSV रिपोर्ट' : 'Export CSV'}</span>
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
        <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`min-h-[42px] flex-1 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                authMode === 'login'
                  ? 'bg-cyan-600 text-white dark:bg-[#06B6D4] dark:text-[#070B14]'
                  : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {lang === 'hi' ? 'CSC लॉग इन' : 'CSC Operator Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                authMode === 'register'
                  ? 'bg-cyan-600 text-white dark:bg-[#06B6D4] dark:text-[#070B14]'
                  : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              <span>{lang === 'hi' ? 'नया केंद्र रजिस्टर करें' : 'Register Centre'}</span>
            </button>
          </div>

          {authError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'यूज़रनेम या ईमेल' : 'Username or Email'}
                </span>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'पासवर्ड' : 'Password'}
                </span>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>{lang === 'hi' ? 'डैशबोर्ड खोलें' : 'Sign In'}</span>
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'hi'
                  ? 'सुरक्षा के लिए सत्र टोकन केवल इस टैब की मेमोरी में रखा जाता है।'
                  : 'For security, your session token stays strictly in page memory and is never saved to localStorage.'}
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-sm sm:col-span-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'CSC केंद्र का नाम' : 'CSC Centre Name'}
                </span>
                <input required value={regCentreName} onChange={(e) => setRegCentreName(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'संचालक का नाम' : 'Owner / Operator Name'}
                </span>
                <input required value={regOwnerName} onChange={(e) => setRegOwnerName(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'मोबाइल (10 अंक)' : 'Mobile (10 digits)'}
                </span>
                <input required pattern="[6-9][0-9]{9}" value={regMobile} onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'ईमेल' : 'Email'}
                </span>
                <input required type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'यूज़रनेम' : 'Username'}
                </span>
                <input required minLength={3} value={regUsername} onChange={(e) => setRegUsername(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'जिला' : 'District'}
                </span>
                <input required value={regDistrict} onChange={(e) => setRegDistrict(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'राज्य' : 'State'}
                </span>
                <input required value={regState} onChange={(e) => setRegState(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm sm:col-span-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'पूरा पता' : 'Centre Address'}
                </span>
                <input required value={regAddress} onChange={(e) => setRegAddress(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'UPI ID (वैकल्पिक)' : 'UPI ID (optional)'}
                </span>
                <input value={regUpiId} onChange={(e) => setRegUpiId(e.target.value)} placeholder="myshop@okaxis" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'hi' ? 'पासवर्ड (न्यूनतम 10 अक्षर)' : 'Password (min 10 chars)'}
                </span>
                <input required minLength={10} type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-cyan-600 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 sm:col-span-2 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                <span>{lang === 'hi' ? 'CSC केंद्र रजिस्टर करें' : 'Create CSC Account'}</span>
              </button>
            </form>
          )}
        </section>
      ) : loadingDash && !overview ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-600 dark:text-[#06B6D4]" />
        </div>
      ) : overview ? (
        <div className="space-y-6">
          {dashError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
              {dashError}
            </div>
          )}

          {/* Centre identity bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                {overview.centre.centreName}
              </p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {overview.centre.cscCode} · {overview.centre.district}, {overview.centre.state}
              </p>
            </div>
            <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${getCentreStatusClasses(overview.centre.status)}`}>
              {overview.centre.status}
            </span>
          </div>

          {/* Flat KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {label: lang === 'hi' ? 'आज के लेनदेन' : 'Today Tx', value: String(overview.metrics.todayTransactions)},
              {label: lang === 'hi' ? 'कुल संग्रह' : 'Total Collected', value: formatInr(overview.metrics.totalCollectionsPaise)},
              {label: lang === 'hi' ? 'भुगतान पूर्ण' : 'Paid', value: String(overview.metrics.paidCount)},
              {label: lang === 'hi' ? 'लंबित' : 'Pending', value: String(overview.metrics.pendingCount)},
              {label: lang === 'hi' ? 'मैनुअल समीक्षा' : 'Manual Review', value: String(overview.metrics.manualReviewCount)},
              {label: lang === 'hi' ? 'रिफंडेड' : 'Refunded', value: formatInr(overview.metrics.refundedAmountPaise)},
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#0B1220]">
                <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Dashboard Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            {(
              [
                ['orders', lang === 'hi' ? 'ऑर्डर' : 'Orders'],
                ['review', `${lang === 'hi' ? 'मैनुअल समीक्षा' : 'Manual Review'} (${manualReviewOrders.length})`],
                ['transactions', lang === 'hi' ? 'लेनदेन' : 'Transactions'],
                ['refunds', lang === 'hi' ? 'रिफंड' : 'Refunds'],
                ['upi', lang === 'hi' ? 'UPI सेटिंग्स' : 'UPI Config'],
                ['profile', lang === 'hi' ? 'प्रोफ़ाइल' : 'Profile & Security'],
              ] as Array<[DashboardTab, string]>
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

          {/* Tab: Orders */}
          {activeTab === 'orders' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'hi' ? 'ऑर्डर नंबर या ग्राहक खोजें…' : 'Search order #, customer, service…'}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PaymentOrderStatus)}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="ALL">{lang === 'hi' ? 'सभी स्थितियां' : 'All Statuses'}</option>
                  {(Object.keys(copy.statusLabels) as PaymentOrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {copy.statusLabels[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">{lang === 'hi' ? 'ऑर्डर' : 'Order'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'ग्राहक' : 'Customer'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'सेवा' : 'Service'}</th>
                      <th className="px-4 py-3 text-right">{lang === 'hi' ? 'राशि' : 'Amount'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'सत्यापन' : 'Verification'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                          {lang === 'hi' ? 'कोई ऑर्डर नहीं मिला।' : 'No payment orders found.'}
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-[#101A2B]/60">
                          <td className="px-4 py-3">
                            <p className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">{o.orderNumber}</p>
                            <p className="text-xs text-slate-500">{formatShortDate(o.createdAt, lang)}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{o.customerName}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{o.serviceType}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {formatInr(o.amountPaise)}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${getOrderStatusClasses(o.status)}`}>
                              {copy.statusLabels[o.status]}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                            {copy.verificationLabels[o.verificationMode]}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Tab: Manual Review Queue */}
          {activeTab === 'review' && (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {manualReviewOrders.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0B1220]">
                    {lang === 'hi' ? 'समीक्षा के लिए कोई ऑर्डर लंबित नहीं है।' : 'No orders waiting for manual review.'}
                  </div>
                ) : (
                  manualReviewOrders.map((o) => {
                    const log = overview.manualLogs.find((l) => l.orderId === o.id);
                    return (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0B1220]"
                      >
                        <div className="space-y-0.5">
                          <p className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {o.orderNumber} · {formatInr(o.amountPaise)}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {o.customerName} · UTR: <span className="font-mono">{log?.submittedUtr || '—'}</span>
                          </p>
                          {log?.duplicateUtrDetected && (
                            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                              {copy.utrDuplicateWarn}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(o);
                            setDecisionUtr(log?.submittedUtr || '');
                            setDecisionMsg('');
                            setConfirmDupOverride(false);
                          }}
                          className="min-h-[40px] rounded-lg bg-cyan-600 px-3.5 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                        >
                          {lang === 'hi' ? 'निर्णय लें' : 'Review'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="lg:col-span-5">
                {selectedOrder ? (
                  <form
                    onSubmit={handleManualDecision}
                    className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]"
                  >
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {selectedOrder.orderNumber} — {formatInr(selectedOrder.amountPaise)}
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {(['APPROVED', 'REJECTED', 'INFO_REQUESTED'] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDecisionType(d)}
                          className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                            decisionType === d
                              ? d === 'APPROVED'
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : d === 'REJECTED'
                                  ? 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-300'
                                  : 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {d === 'APPROVED' && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {d === 'REJECTED' && <XCircle className="h-3.5 w-3.5" />}
                          <span>{d === 'INFO_REQUESTED' ? 'Info' : d === 'APPROVED' ? 'Approve' : 'Reject'}</span>
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={decisionUtr}
                      onChange={(e) => setDecisionUtr(e.target.value)}
                      placeholder="Verified UTR Reference"
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm uppercase dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={decisionReason}
                      onChange={(e) => setDecisionReason(e.target.value)}
                      placeholder={lang === 'hi' ? 'बैंक मिलान का कारण (आवश्यक)' : 'Reason / bank statement note (required)'}
                      className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                    />
                    <textarea
                      rows={2}
                      value={decisionNotes}
                      onChange={(e) => setDecisionNotes(e.target.value)}
                      placeholder={lang === 'hi' ? 'अतिरिक्त नोट (वैकल्पिक)' : 'Optional audit notes'}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                    />
                    <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={confirmDupOverride}
                        onChange={(e) => setConfirmDupOverride(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        {lang === 'hi'
                          ? 'डुप्लिकेट UTR चेतावनी होने पर भी मैंने बैंक स्टेटमेंट जांच लिया है।'
                          : 'Confirm override if duplicate UTR warning is shown (only after bank verification).'}
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={decisionBusy}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-[#070B14] cursor-pointer"
                    >
                      {decisionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{lang === 'hi' ? 'निर्णय रिकॉर्ड करें' : 'Record Decision'}</span>
                    </button>
                    {decisionMsg && <p className="text-xs text-cyan-700 dark:text-cyan-300">{decisionMsg}</p>}
                  </form>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                    {decisionMsg || (lang === 'hi' ? 'समीक्षा के लिए कोई ऑर्डर चुनें।' : 'Select a manual-review order to approve or reject.')}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Tab: Transactions */}
          {activeTab === 'transactions' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">UTR / Tx Ref</th>
                    <th className="px-4 py-3">Provider</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Verified At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {overview.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                        {lang === 'hi' ? 'कोई लेनदेन रिकॉर्ड नहीं है।' : 'No verified transactions yet.'}
                      </td>
                    </tr>
                  ) : (
                    overview.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-4 py-3 font-mono text-xs text-slate-900 dark:text-[#F8FAFC]">
                          {tx.utrReference || tx.providerTransactionId || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{tx.providerKey}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{tx.source}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                          {formatInr(tx.amountPaise)}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">{tx.status}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatShortDate(tx.verifiedAt || tx.createdAt, lang)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Tab: Refunds */}
          {activeTab === 'refunds' && (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateRefund}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#0B1220]"
              >
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  <RotateCcw className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                  <span>{lang === 'hi' ? 'रिफंड अनुरोध बनाएं' : 'Create Refund Request'}</span>
                </h3>
                <select
                  required
                  value={refundOrderId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setRefundOrderId(id);
                    const ord = paidOrders.find((o) => o.id === id);
                    if (ord) setRefundAmountInr((ord.amountPaise / 100).toFixed(2));
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                >
                  <option value="">{lang === 'hi' ? 'PAID ऑर्डर चुनें' : 'Select PAID order'}</option>
                  {paidOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {formatInr(o.amountPaise)}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  value={refundAmountInr}
                  onChange={(e) => setRefundAmountInr(e.target.value)}
                  placeholder="Refund Amount (INR)"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
                <select
                  value={refundMode}
                  onChange={(e) => setRefundMode(e.target.value as 'MANUAL_COUNTER' | 'PROVIDER_API')}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                >
                  <option value="MANUAL_COUNTER">Manual Counter Settlement</option>
                  <option value="PROVIDER_API">Provider Refund API</option>
                </select>
                <input
                  required
                  minLength={5}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder={lang === 'hi' ? 'रिफंड का कारण' : 'Reason for refund'}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  disabled={refundBusy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-cyan-600 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  {lang === 'hi' ? 'रिफंड अनुरोध दर्ज करें' : 'Submit Refund Request'}
                </button>
                {refundMsg && <p className="text-xs text-cyan-700 dark:text-cyan-300">{refundMsg}</p>}
              </form>

              <div className="space-y-3 lg:col-span-7">
                {overview.refunds.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0B1220]">
                    {lang === 'hi' ? 'कोई रिफंड रिकॉर्ड नहीं है।' : 'No refund records yet.'}
                  </div>
                ) : (
                  overview.refunds.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0B1220]"
                    >
                      <div className="space-y-0.5 text-sm">
                        <p className="font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                          {formatInr(r.refundAmountPaise)} · <span className="text-xs font-medium text-slate-500">{r.status}</span>
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {r.refundMode} · {r.reason}
                        </p>
                      </div>
                      {r.status !== 'COMPLETED' && r.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={() => void handleCompleteRefund(r.id)}
                          className="min-h-[38px] rounded-lg border border-emerald-500/40 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 cursor-pointer"
                        >
                          {lang === 'hi' ? 'पूर्ण चिह्नित करें' : 'Mark Completed'}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* Tab: UPI Config */}
          {activeTab === 'upi' && (
            <form
              onSubmit={handleSaveUpiConfig}
              className="max-w-2xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0B1220]"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'hi'
                  ? 'DropX कभी भी UPI PIN, OTP, या बैंक पासवर्ड नहीं मांगता।'
                  : 'DropX never collects or stores UPI PIN, OTP, card details, or bank passwords.'}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-300">UPI ID</span>
                  <input required value={cfgUpiId} onChange={(e) => setCfgUpiId(e.target.value)} placeholder="myshop@okaxis" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Merchant Display Name</span>
                  <input required value={cfgMerchantName} onChange={(e) => setCfgMerchantName(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Bank Display Label (non-sensitive)</span>
                  <input value={cfgBankLabel} onChange={(e) => setCfgBankLabel(e.target.value)} placeholder="SBI Current Account" className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-300">QR Mode</span>
                  <select value={cfgQrMode} onChange={(e) => setCfgQrMode(e.target.value as UpiQrMode)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]">
                    <option value="STATIC_UPI">Static UPI QR (manual review)</option>
                    <option value="DYNAMIC_PROVIDER">Dynamic Provider QR</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Status</span>
                <select value={cfgStatus} onChange={(e) => setCfgStatus(e.target.value as UpiConfigStatus)} className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]">
                  <option value="DRAFT">DRAFT</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PAUSED">PAUSED</option>
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Payment Instructions</span>
                <textarea rows={3} value={cfgInstructions} onChange={(e) => setCfgInstructions(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
              </label>
              <button
                type="submit"
                disabled={cfgBusy}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>{lang === 'hi' ? 'UPI सेटिंग्स सहेजें' : 'Save UPI Config'}</span>
              </button>
              {cfgMsg && <p className="text-xs text-cyan-700 dark:text-cyan-300">{cfgMsg}</p>}
            </form>
          )}

          {/* Tab: Profile & Password */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleSaveProfile}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]"
              >
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {lang === 'hi' ? 'केंद्र प्रोफ़ाइल' : 'Centre Profile'}
                </h3>
                <input required value={profCentreName} onChange={(e) => setProfCentreName(e.target.value)} placeholder="Centre Name" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                <input required value={profOwnerName} onChange={(e) => setProfOwnerName(e.target.value)} placeholder="Owner Name" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                <input required value={profMobile} onChange={(e) => setProfMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Mobile" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                <input required value={profAddress} onChange={(e) => setProfAddress(e.target.value)} placeholder="Address" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                <div className="grid grid-cols-2 gap-3">
                  <input required value={profDistrict} onChange={(e) => setProfDistrict(e.target.value)} placeholder="District" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                  <input required value={profState} onChange={(e) => setProfState(e.target.value)} placeholder="State" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                </div>
                <button type="submit" disabled={profBusy} className="min-h-[42px] rounded-lg bg-cyan-600 px-4 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer">
                  {lang === 'hi' ? 'प्रोफ़ाइल सहेजें' : 'Update Profile'}
                </button>
                {profMsg && <p className="text-xs text-cyan-700 dark:text-cyan-300">{profMsg}</p>}
              </form>

              <form
                onSubmit={handleChangePassword}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]"
              >
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {lang === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}
                </h3>
                <input required type="password" value={curPass} onChange={(e) => setCurPass(e.target.value)} placeholder="Current Password" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                <input required minLength={10} type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="New Password (min 10 chars)" className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]" />
                <button type="submit" className="min-h-[42px] rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-[#070B14] cursor-pointer">
                  {lang === 'hi' ? 'पासवर्ड अपडेट करें' : 'Change Password'}
                </button>
                {passMsg && <p className="text-xs text-cyan-700 dark:text-cyan-300">{passMsg}</p>}
              </form>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
