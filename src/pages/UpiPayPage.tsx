import React, {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FlaskConical,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {UpiModuleNav} from '../components/UpiModuleNav';
import {useI18n} from '../lib/i18n';
import {
  formatInr,
  formatShortDate,
  getOrderStatusClasses,
  upiRequest,
  type CreateOrderCentreInfo,
  type CreateOrderResponse,
  type OrderStatusResponse,
  type PublicCscCentre,
  type UpiOrderView,
  type UpiSystemStatus,
} from '../lib/upiApi';
import {getUpiCopy} from '../lib/upiCopy';

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dxu_${crypto.randomUUID()}`;
  }
  return `dxu_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export const UpiPayPage: React.FC = () => {
  const {lang, localizePath} = useI18n();
  const copy = getUpiCopy(lang);

  const [status, setStatus] = useState<UpiSystemStatus | null>(null);
  const [centres, setCentres] = useState<PublicCscCentre[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState('');

  // Order creation form state
  const [selectedCode, setSelectedCode] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [serviceType, setServiceType] = useState('PRINT_BW');
  const [quantity, setQuantity] = useState(1);
  const [amountInr, setAmountInr] = useState('50');
  const [serviceDescription, setServiceDescription] = useState('');
  const [printJobRef, setPrintJobRef] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Active order state (statusToken held strictly in React state)
  const [activeOrder, setActiveOrder] = useState<UpiOrderView | null>(null);
  const [activeCentre, setActiveCentre] = useState<CreateOrderCentreInfo | null>(null);
  const [statusToken, setStatusToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [polling, setPolling] = useState(false);

  // Manual UTR submission state
  const [utrInput, setUtrInput] = useState('');
  const [utrNotes, setUtrNotes] = useState('');
  const [utrSubmitting, setUtrSubmitting] = useState(false);
  const [utrFeedback, setUtrFeedback] = useState<{type: 'ok' | 'warn' | 'err'; msg: string} | null>(
    null
  );

  // Test mode simulate state
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState('');

  // Lookup existing order
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookupResult, setLookupResult] = useState<OrderStatusResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const loadBootstrap = useCallback(async () => {
    setLoadingInit(true);
    setInitError('');
    try {
      const [sys, dir] = await Promise.all([
        upiRequest<UpiSystemStatus>('/api/upi/status'),
        upiRequest<{centres: PublicCscCentre[]}>('/api/upi/centres/public'),
      ]);
      setStatus(sys);
      setCentres(dir.centres);
      if (dir.centres.length > 0 && !selectedCode) {
        setSelectedCode(dir.centres[0].cscCode);
      }
      if (sys.serviceCatalog.length > 0 && !sys.serviceCatalog.some((s) => s.key === serviceType)) {
        setServiceType(sys.serviceCatalog[0].key);
      }
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Unable to load DropX UPI status.');
    } finally {
      setLoadingInit(false);
    }
  }, [selectedCode, serviceType]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const payload = activeOrder?.qrPayload;
    if (!payload) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(payload, {width: 240, margin: 1, errorCorrectionLevel: 'M'})
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrder?.qrPayload]);

  const refreshActiveOrder = useCallback(async () => {
    if (!activeOrder) return;
    setPolling(true);
    try {
      const data = await upiRequest<OrderStatusResponse>(
        `/api/upi/orders/${encodeURIComponent(activeOrder.orderNumber)}/status`,
        {statusToken: statusToken || undefined}
      );
      setActiveOrder((prev) =>
        prev
          ? {
              ...prev,
              status: data.order.status,
              verificationMode: data.order.verificationMode,
              paidAt: data.order.paidAt,
              updatedAt: data.order.updatedAt,
              failureReason: data.order.failureReason ?? prev.failureReason,
            }
          : null
      );
    } catch {
      // Keep current screen state intact on transient poll failures
    } finally {
      setPolling(false);
    }
  }, [activeOrder, statusToken]);

  useEffect(() => {
    if (!activeOrder) return;
    if (
      activeOrder.status === 'PAID' ||
      activeOrder.status === 'FAILED' ||
      activeOrder.status === 'EXPIRED' ||
      activeOrder.status === 'REFUNDED'
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      void refreshActiveOrder();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [activeOrder, refreshActiveOrder]);

  const selectedCatalogItem = status?.serviceCatalog.find((s) => s.key === serviceType);
  const estimatedPaise = selectedCatalogItem
    ? selectedCatalogItem.allowCustomAmount
      ? Math.max(0, Math.round(Number(amountInr || 0) * 100))
      : selectedCatalogItem.basePaise * Math.max(1, quantity)
    : Math.max(0, Math.round(Number(amountInr || 0) * 100));

  const effectiveCscCode = manualCode.trim().toUpperCase() || selectedCode;

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!effectiveCscCode) {
      setFormError(
        lang === 'hi' ? 'कृपया एक CSC केंद्र चुनें या कोड दर्ज करें।' : 'Please select a CSC centre or enter a CSC code.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        cscCode: effectiveCscCode,
        serviceType,
        quantity: Math.max(1, Math.min(500, Math.floor(quantity))),
        serviceDescription: serviceDescription.trim(),
        printJobRef: printJobRef.trim(),
        customerName: customerName.trim(),
        customerMobile: customerMobile.trim(),
        idempotencyKey,
      };
      if (selectedCatalogItem?.allowCustomAmount) {
        payload.amountInr = Number(amountInr);
      }

      const res = await upiRequest<CreateOrderResponse>('/api/upi/orders', {
        method: 'POST',
        body: payload,
      });
      setActiveOrder(res.order);
      setActiveCentre(res.centre);
      if (res.statusToken) setStatusToken(res.statusToken);
      setUtrFeedback(null);
      setSimError('');
      setUtrInput('');
      setUtrNotes('');
      setIdempotencyKey(makeIdempotencyKey());
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create payment order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !statusToken) return;
    setUtrSubmitting(true);
    setUtrFeedback(null);
    try {
      const res = await upiRequest<{
        order: UpiOrderView;
        duplicateUtrDetected: boolean;
        message: string;
      }>(`/api/upi/orders/${encodeURIComponent(activeOrder.orderNumber)}/utr`, {
        method: 'POST',
        statusToken,
        body: {
          utrReference: utrInput.trim().toUpperCase(),
          notes: utrNotes.trim(),
        },
      });
      setActiveOrder(res.order);
      setUtrFeedback({
        type: res.duplicateUtrDetected ? 'warn' : 'ok',
        msg: res.duplicateUtrDetected ? copy.utrDuplicateWarn : res.message,
      });
    } catch (err) {
      setUtrFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Could not submit UTR.',
      });
    } finally {
      setUtrSubmitting(false);
    }
  };

  const handleSimulate = async (outcome: 'PAID' | 'FAILED') => {
    if (!activeOrder || !statusToken) return;
    setSimulating(true);
    setSimError('');
    try {
      const res = await upiRequest<{testMode: boolean; duplicate: boolean; order: UpiOrderView | null}>(
        `/api/upi/orders/${encodeURIComponent(activeOrder.orderNumber)}/test-simulate`,
        {
          method: 'POST',
          statusToken,
          body: {outcome},
        }
      );
      if (res.order) {
        setActiveOrder(res.order);
      }
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setSimulating(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = lookupNumber.trim().toUpperCase();
    if (!num) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupResult(null);
    try {
      const data = await upiRequest<OrderStatusResponse>(
        `/api/upi/orders/${encodeURIComponent(num)}/status`
      );
      setLookupResult(data);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const safeUpiHref =
    activeOrder?.qrPayload && activeOrder.qrPayload.startsWith('upi://')
      ? activeOrder.qrPayload
      : '';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: copy.brand}]} />

      <header className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
          {copy.brand}
        </h1>
        <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">{copy.subtitle}</p>
      </header>

      <UpiModuleNav testMode={status?.testMode} storageMode={status?.storageMode} />

      {initError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{initError}</span>
        </div>
      )}

      {loadingInit ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#0B1220]">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-600 dark:text-[#06B6D4]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Order Creation or Active Order Payment Card */}
          <div className="lg:col-span-8">
            {!activeOrder ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0B1220]">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {copy.createTitle}
                </h2>

                {centres.length === 0 && (
                  <div className="mt-4 flex flex-col gap-3 rounded-xl border border-cyan-500/30 bg-cyan-50/60 p-4 sm:flex-row sm:items-center sm:justify-between dark:bg-cyan-500/10">
                    <div className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {copy.noCentresTitle}
                      </p>
                      <p>{copy.noCentresDesc}</p>
                    </div>
                    <Link
                      to={localizePath('/upi/dashboard')}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-cyan-600 px-4 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
                    >
                      {copy.registerCentreCta}
                    </Link>
                  </div>
                )}

                <form onSubmit={handleCreateOrder} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.centreLabel}
                      </span>
                      <select
                        value={selectedCode}
                        onChange={(e) => setSelectedCode(e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      >
                        {centres.length === 0 && (
                          <option value="">{lang === 'hi' ? 'कोई सक्रिय केंद्र नहीं' : 'No active centres'}</option>
                        )}
                        {centres.map((c) => (
                          <option key={c.cscCode} value={c.cscCode}>
                            {c.centreName} ({c.cscCode})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1.5 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.centreCodeFallback}
                      </span>
                      <input
                        type="text"
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value)}
                        placeholder="CSC-AB1234"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 uppercase focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="block space-y-1.5 text-sm sm:col-span-2">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.serviceLabel}
                      </span>
                      <select
                        value={serviceType}
                        onChange={(e) => setServiceType(e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      >
                        {(status?.serviceCatalog || []).map((svc) => (
                          <option key={svc.key} value={svc.key}>
                            {lang === 'hi' ? svc.labelHi : svc.labelEn}
                            {!svc.allowCustomAmount ? ` — ₹${svc.baseInr}/${svc.unitLabel}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>

                    {selectedCatalogItem?.allowCustomAmount ? (
                      <label className="block space-y-1.5 text-sm">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {copy.amountLabel}
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="100000"
                          step="0.01"
                          required
                          value={amountInr}
                          onChange={(e) => setAmountInr(e.target.value)}
                          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                        />
                      </label>
                    ) : (
                      <label className="block space-y-1.5 text-sm">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {copy.qtyLabel}
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="500"
                          required
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value || 1)))}
                          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-y border-slate-200 py-3 text-sm dark:border-slate-800">
                    <span className="text-slate-600 dark:text-slate-400">{copy.amountHint}</span>
                    <span className="shrink-0 pl-4 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                      {formatInr(estimatedPaise)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.customerNameLabel}
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      />
                    </label>

                    <label className="block space-y-1.5 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.customerMobileLabel}
                      </span>
                      <input
                        type="tel"
                        required
                        pattern="[6-9][0-9]{9}"
                        value={customerMobile}
                        onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.descLabel}
                      </span>
                      <input
                        type="text"
                        maxLength={160}
                        value={serviceDescription}
                        onChange={(e) => setServiceDescription(e.target.value)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      />
                    </label>

                    <label className="block space-y-1.5 text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {copy.printRefLabel}
                      </span>
                      <input
                        type="text"
                        maxLength={40}
                        value={printJobRef}
                        onChange={(e) => setPrintJobRef(e.target.value)}
                        placeholder="DX-104"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                      />
                    </label>
                  </div>

                  {formError && (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-60 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                    <span>{submitting ? copy.creatingBtn : copy.createOrderBtn}</span>
                  </button>
                </form>
              </section>
            ) : (
              <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {copy.orderNumberLabel}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                        {activeOrder.orderNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('order', activeOrder.orderNumber)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-slate-200 px-2 text-xs font-medium text-slate-600 hover:border-cyan-500/40 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        {copiedField === 'order' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedField === 'order' ? copy.copiedBtn : copy.copyBtn}</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeCentre?.centreName} ({activeCentre?.cscCode}) ·{' '}
                      {formatShortDate(activeOrder.createdAt, lang)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                      {formatInr(activeOrder.amountPaise)}
                    </p>
                    <span
                      className={`mt-1 inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getOrderStatusClasses(activeOrder.status)}`}
                    >
                      {copy.statusLabels[activeOrder.status]}
                    </span>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {copy.verificationLabels[activeOrder.verificationMode]}
                    </p>
                  </div>
                </div>

                {/* QR + UPI details */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-center">
                  <div className="flex flex-col items-center sm:col-span-5">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`UPI QR code for ${activeOrder.orderNumber}`}
                        className="h-52 w-52 rounded-xl border border-slate-200 bg-white p-2"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-700 dark:bg-[#101A2B]">
                        <QrCode className="h-8 w-8" />
                      </div>
                    )}
                    {safeUpiHref && (
                      <a
                        href={safeUpiHref}
                        className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-50 px-3.5 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 dark:bg-cyan-500/10 dark:text-[#06B6D4]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{copy.openUpiAppBtn}</span>
                      </a>
                    )}
                  </div>

                  <div className="space-y-3 sm:col-span-7">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {copy.qrTitle}
                    </h3>

                    {activeOrder.status !== 'PAID' && activeOrder.status !== 'REFUNDED' && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>{copy.qrNotVerifiedNote}</span>
                      </div>
                    )}

                    {activeOrder.status === 'PAID' && (
                      <div className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-50/80 p-3 text-xs leading-relaxed text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {copy.verificationLabels[activeOrder.verificationMode]} ·{' '}
                          {formatShortDate(activeOrder.paidAt, lang)}
                        </span>
                      </div>
                    )}

                    {activeCentre?.upiId && (
                      <div className="flex items-center justify-between border-y border-slate-200 py-2.5 text-sm dark:border-slate-800">
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">UPI ID</p>
                          <p className="font-mono font-medium text-slate-900 dark:text-[#F8FAFC]">
                            {activeCentre.upiId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy('upi', activeCentre.upiId)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          {copiedField === 'upi' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedField === 'upi' ? copy.copiedBtn : copy.copyBtn}</span>
                        </button>
                      </div>
                    )}

                    {activeCentre?.paymentInstructions && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {activeCentre.paymentInstructions}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void refreshActiveOrder()}
                        disabled={polling}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${polling ? 'animate-spin' : ''}`} />
                        <span>{copy.refreshStatusBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveOrder(null);
                          setActiveCentre(null);
                          setStatusToken('');
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
                      >
                        {copy.newOrderBtn}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Manual UTR submission */}
                {statusToken &&
                  (activeOrder.status === 'PENDING' ||
                    activeOrder.status === 'FAILED' ||
                    activeOrder.status === 'CREATED') && (
                    <form
                      onSubmit={handleSubmitUtr}
                      className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800"
                    >
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {copy.utrSectionTitle}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {copy.utrSectionDesc}
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          minLength={6}
                          maxLength={40}
                          value={utrInput}
                          onChange={(e) => setUtrInput(e.target.value)}
                          placeholder={copy.utrInputLabel}
                          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 uppercase focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                        />
                        <input
                          type="text"
                          maxLength={200}
                          value={utrNotes}
                          onChange={(e) => setUtrNotes(e.target.value)}
                          placeholder={copy.utrNotesLabel}
                          className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={utrSubmitting}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-[#070B14] dark:hover:bg-white cursor-pointer"
                      >
                        {utrSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span>{copy.utrSubmitBtn}</span>
                      </button>
                    </form>
                  )}

                {utrFeedback && (
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                      utrFeedback.type === 'err'
                        ? 'border-rose-500/35 bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300'
                        : utrFeedback.type === 'warn'
                          ? 'border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200'
                          : 'border-emerald-500/35 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200'
                    }`}
                  >
                    {utrFeedback.msg}
                  </div>
                )}

                {/* Explicit TEST MODE simulation controls (only rendered when server testMode=true) */}
                {status?.testMode &&
                  statusToken &&
                  (activeOrder.status === 'PENDING' ||
                    activeOrder.status === 'MANUAL_REVIEW' ||
                    activeOrder.status === 'FAILED') && (
                    <div className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-50/70 p-4 dark:bg-amber-500/10">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
                        <FlaskConical className="h-4 w-4" />
                        <span>{copy.testSimTitle}</span>
                      </div>
                      <p className="text-xs text-amber-900/85 dark:text-amber-200/80">
                        {copy.testSimDesc}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={() => void handleSimulate('PAID')}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                        >
                          {simulating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          <span>{copy.simPaidBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={() => void handleSimulate('FAILED')}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                        >
                          <span>{copy.simFailBtn}</span>
                        </button>
                      </div>
                      {simError && <p className="text-xs text-rose-700 dark:text-rose-300">{simError}</p>}
                    </div>
                  )}
              </section>
            )}
          </div>

          {/* Right: Order Status Lookup & Active Provider Info */}
          <div className="space-y-6 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {copy.lookupTitle}
              </h2>
              <form onSubmit={handleLookup} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={lookupNumber}
                  onChange={(e) => setLookupNumber(e.target.value)}
                  placeholder={copy.lookupPlaceholder}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 uppercase focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-lg bg-cyan-600 px-3.5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  <span className="hidden sm:inline">{copy.lookupBtn}</span>
                </button>
              </form>

              {lookupError && (
                <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{lookupError}</p>
              )}

              {lookupResult && (
                <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {lookupResult.order.orderNumber}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${getOrderStatusClasses(lookupResult.order.status)}`}
                    >
                      {copy.statusLabels[lookupResult.order.status]}
                    </span>
                  </div>
                  <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                    ₹{lookupResult.order.amountInr.toFixed(2)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {copy.verificationLabels[lookupResult.order.verificationMode]}
                  </p>
                  {lookupResult.centreName && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {lookupResult.centreName}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Providers summary */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'hi' ? 'पेमेंट प्रोवाइडर स्थिति' : 'Payment Provider Status'}
              </h2>
              <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
                {(status?.providers || []).map((p) => (
                  <li key={p.providerKey} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">{p.displayName}</p>
                      <p className="text-slate-500 dark:text-slate-400">{p.mode}</p>
                    </div>
                    <span
                      className={`font-semibold ${
                        p.isEnabled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {p.isEnabled
                        ? lang === 'hi'
                          ? 'सक्रिय'
                          : 'Active'
                        : p.configReady
                          ? lang === 'hi'
                            ? 'तैयार'
                            : 'Ready'
                          : lang === 'hi'
                            ? 'सेटअप लंबित'
                            : 'Not configured'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
