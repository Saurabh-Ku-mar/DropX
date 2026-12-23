import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {motion} from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Printer,
  Upload,
  Wrench,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {CscModeSwitcher} from '../components/CscModeSwitcher';
import {UpiPaymentCard} from '../components/UpiPaymentCard';
import {useCsc} from '../context/CscContext';
import {
  type ColorMode,
  computeClientEstimate,
  type DuplexMode,
  fileToBase64,
  type OrientationMode,
  type PaperSize,
  parsePageRangeLocal,
  type PricingConfig,
  type PrintJobView,
  type PrintPriority,
  saveCustomerJobRef,
} from '../lib/cscApi';
import {formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {inspectPdfFile, renderPdfPagesToDataUrls, unlockPdfToCleanBytes} from '../lib/pdfTools';
import {downloadReceiptPdf} from '../lib/receiptPdf';

const FALLBACK_PRICING: PricingConfig = {
  a4Bw: 3,
  a4Color: 10,
  a5Bw: 2,
  a5Color: 8,
  legalBw: 5,
  legalColor: 15,
  letterBw: 3,
  letterColor: 10,
  duplexDiscountPercent: 10,
  urgentSurcharge: 5,
  currency: 'INR',
};

export const SmartPrintPage: React.FC = () => {
  const {t, localizePath} = useI18n();
  const {cscMode, networkInfo, apiBaseUrl, pendingPrintFile, setPendingPrintFile, refreshNetworkInfo} = useCsc();

  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [pdfNeedsPassword, setPdfNeedsPassword] = useState(false);
  const [pdfPassword, setPdfPassword] = useState('');

  const [copies, setCopies] = useState(1);
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [colorMode, setColorMode] = useState<ColorMode>('bw');
  const [duplex, setDuplex] = useState<DuplexMode>('single');
  const [orientation, setOrientation] = useState<OrientationMode>('portrait');
  const [pageSelection, setPageSelection] = useState<'all' | 'range'>('all');
  const [pageRange, setPageRange] = useState('');
  const [priority, setPriority] = useState<PrintPriority>('normal');
  const [printerName, setPrinterName] = useState('');
  const [instructions, setInstructions] = useState('');

  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedJob, setSubmittedJob] = useState<PrintJobView | null>(null);
  const [customerToken, setCustomerToken] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const pricing = networkInfo?.pricing || FALLBACK_PRICING;
  const availablePrinters = networkInfo?.agent.printers || [];

  useEffect(() => {
    if (!printerName && networkInfo?.agent.defaultPrinter) {
      setPrinterName(networkInfo.agent.defaultPrinter);
    }
  }, [networkInfo?.agent.defaultPrinter, printerName]);

  const handleLoadFile = async (file: File, knownPages?: number, password?: string) => {
    setErrorMsg(null);
    setSubmittedJob(null);
    setSelectedFile(file);
    setIdempotencyKey(crypto.randomUUID());

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const info = await inspectPdfFile(file, password);
      if (info.needsPassword) {
        setPdfNeedsPassword(true);
        setPreviewUrl('');
        setErrorMsg(info.error || t.docs.passwordDesc);
        return;
      }
      setPdfNeedsPassword(false);
      setTotalPages(knownPages || info.pageCount || 1);
      try {
        const thumbs = await renderPdfPagesToDataUrls(file, {password, maxPages: 1, scale: 0.7});
        setPreviewUrl(thumbs[0]?.dataUrl || '');
      } catch {
        setPreviewUrl('');
      }
    } else if (file.type.startsWith('image/')) {
      setPdfNeedsPassword(false);
      setTotalPages(1);
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setErrorMsg('Please choose a PDF, JPG, PNG, or WebP file.');
      setSelectedFile(null);
    }
  };

  // Consume document sent directly from Document Tools
  useEffect(() => {
    if (pendingPrintFile) {
      void handleLoadFile(pendingPrintFile.file, pendingPrintFile.pageCount);
      setPendingPrintFile(null);
    }
  }, [pendingPrintFile, setPendingPrintFile]);

  const rangeCheck = useMemo(() => {
    if (pageSelection === 'all') {
      return {valid: true, count: totalPages};
    }
    return parsePageRangeLocal(pageRange, totalPages);
  }, [pageSelection, pageRange, totalPages]);

  const estimate = useMemo(
    () =>
      computeClientEstimate(pricing, {
        paperSize,
        colorMode,
        duplex,
        priority,
        selectedPageCount: rangeCheck.valid ? rangeCheck.count : totalPages,
        copies,
      }),
    [pricing, paperSize, colorMode, duplex, priority, rangeCheck, totalPages, copies]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Please choose a document to print first.');
      return;
    }
    if (pdfNeedsPassword) {
      setErrorMsg('Unlock the password-protected PDF before submitting.');
      return;
    }
    if (pageSelection === 'range' && !rangeCheck.valid) {
      setErrorMsg(`Invalid page range. Enter pages between 1 and ${totalPages}.`);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      let uploadFile = selectedFile;
      if (pdfPassword && selectedFile.type === 'application/pdf') {
        const unlocked = await unlockPdfToCleanBytes(selectedFile, pdfPassword);
        uploadFile = new File([unlocked], selectedFile.name, {type: 'application/pdf'});
      }

      const fileDataBase64 = await fileToBase64(uploadFile);
      const res = await fetch(`${apiBaseUrl}/api/csc/jobs`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          idempotencyKey,
          customerName,
          mobileNumber,
          fileName: uploadFile.name,
          fileDataBase64,
          totalDocumentPages: totalPages,
          pageSelection,
          pageRange: pageSelection === 'range' ? pageRange : '',
          copies,
          paperSize,
          colorMode,
          duplex,
          orientation,
          priority,
          printerName: printerName || networkInfo?.agent.defaultPrinter || 'Default Printer',
          instructions,
          sourceMode: cscMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Submission failed (HTTP ${res.status})`);
      }

      setSubmittedJob(data.job as PrintJobView);
      const tok = String(data.customerAccessToken || '');
      if (tok) {
        setCustomerToken(tok);
        saveCustomerJobRef({
          id: data.job.id,
          tokenNumber: data.job.tokenNumber,
          customerAccessToken: tok,
          fileName: data.job.fileName,
          totalPrice: data.job.totalPrice,
          createdAt: data.job.createdAt,
        });
      }
      void refreshNetworkInfo();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit print job.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimUpi = async (paymentRef: string) => {
    if (!submittedJob || !customerToken) return;
    const res = await fetch(`${apiBaseUrl}/api/csc/jobs/${encodeURIComponent(submittedJob.id)}/payment-claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Customer-Token': customerToken,
      },
      body: JSON.stringify({paymentRef}),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.job) setSubmittedJob(data.job as PrintJobView);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: t.print.title}]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-[#F8FAFC]">
            {t.print.title}
          </h1>
          <p className="max-w-3xl text-sm text-slate-600 sm:text-base dark:text-[#94A3B8]">
            {t.print.subtitle}
          </p>
        </div>
        <Link
          to={localizePath('/documents')}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/15 dark:text-[#06B6D4]"
        >
          <Wrench className="h-4 w-4" />
          <span>{t.csc.openDocs}</span>
        </Link>
      </div>

      <CscModeSwitcher hasActiveData={Boolean(selectedFile && !submittedJob)} />

      {!networkInfo?.agent.connected && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t.print.agentWarnOffline}</span>
        </div>
      )}

      {submittedJob ? (
        <motion.div
          initial={{opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          className="glass-card space-y-6 rounded-2xl border border-emerald-500/35 bg-white/90 p-6 dark:bg-[#101A2B]/90"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-[#22C55E]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {t.print.successTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">{submittedJob.statusNote}</p>
              </div>
            </div>
            <div className="rounded-2xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-[#06B6D4]">
                {t.print.tokenAssigned}
              </p>
              <p className="font-mono text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                {submittedJob.tokenNumber}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">{t.print.jobId}</p>
              <p className="mt-1 truncate font-mono text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                {submittedJob.id}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">{t.print.queuePos}</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                #{submittedJob.queuePosition || 1} ({submittedJob.estimatedWaitMinutes} {t.csc.minutesShort})
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">{t.print.totalSheets}</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {submittedJob.selectedPageCount} × {submittedJob.copies}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">{t.print.estimatedTotal}</p>
              <p className="mt-1 font-mono text-sm font-bold text-cyan-600 dark:text-[#06B6D4] tabular-nums">
                ₹{submittedJob.totalPrice.toFixed(2)}
              </p>
            </div>
          </div>

          <UpiPaymentCard
            upiId={networkInfo?.center.upiId || ''}
            payeeName={networkInfo?.center.upiPayeeName || networkInfo?.center.centerName || 'DROPX CSC'}
            amount={submittedJob.totalPrice}
            tokenNumber={submittedJob.tokenNumber}
            paymentStatus={submittedJob.paymentStatus}
            onClaimPayment={customerToken ? handleClaimUpi : undefined}
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void downloadReceiptPdf(submittedJob, networkInfo?.center)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{t.print.downloadReceipt}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>{t.print.printReceipt}</span>
            </button>
            <Link
              to={localizePath('/customer')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 text-sm font-semibold text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200"
            >
              {t.csc.openCustomer}
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedJob(null);
                setSelectedFile(null);
                setPreviewUrl('');
                setIdempotencyKey(crypto.randomUUID());
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/40 px-5 text-sm font-semibold text-cyan-700 dark:text-[#06B6D4] cursor-pointer"
            >
              New Print Job
            </button>
          </div>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Form Column */}
          <div className="glass-card space-y-5 rounded-2xl border border-slate-200 bg-white/90 p-5 sm:p-6 lg:col-span-8 dark:border-slate-800/90 dark:bg-[#101A2B]/90">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Document Upload */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.print.documentLabel}
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleLoadFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 flex min-h-[78px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-cyan-500/45 bg-cyan-500/5 px-4 py-4 text-center transition-colors hover:border-cyan-500 hover:bg-cyan-500/10 cursor-pointer"
              >
                {selectedFile ? (
                  <>
                    <FileText className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
                    <span className="max-w-full truncate text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {selectedFile.name}
                    </span>
                    <span className="font-mono text-xs text-slate-500 dark:text-[#94A3B8]">
                      {formatBytes(selectedFile.size)} · {totalPages} {t.docs.pagesLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {t.print.chooseFile}
                    </span>
                  </>
                )}
              </button>

              {pdfNeedsPassword && selectedFile && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    placeholder="Enter PDF password"
                    className="min-h-[42px] flex-1 rounded-xl border border-amber-500/40 bg-white px-3 text-sm dark:bg-[#0B1220]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleLoadFile(selectedFile, undefined, pdfPassword)}
                    className="min-h-[42px] rounded-xl bg-amber-500 px-4 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    {t.docs.unlockBtn}
                  </button>
                </div>
              )}
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.customerName}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  maxLength={80}
                  placeholder={t.print.customerNamePlaceholder}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.mobileNumber}
                </label>
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  maxLength={15}
                  placeholder={t.print.mobilePlaceholder}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>
            </div>

            {/* Core Print Controls */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.copies}
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.paperSize}
                </label>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="A4">A4</option>
                  <option value="A5">A5</option>
                  <option value="Legal">Legal</option>
                  <option value="Letter">Letter</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.colorMode}
                </label>
                <select
                  value={colorMode}
                  onChange={(e) => setColorMode(e.target.value as ColorMode)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="bw">{t.print.bw}</option>
                  <option value="color">{t.print.color}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.sides}
                </label>
                <select
                  value={duplex}
                  onChange={(e) => setDuplex(e.target.value as DuplexMode)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="single">{t.print.singleSided}</option>
                  <option value="double">{t.print.doubleSided}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.orientation}
                </label>
                <select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as OrientationMode)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="portrait">{t.print.portrait}</option>
                  <option value="landscape">{t.print.landscape}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.priority}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PrintPriority)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="normal">{t.print.normal}</option>
                  <option value="urgent">{t.print.urgent} (+₹{pricing.urgentSurcharge})</option>
                </select>
              </div>
            </div>

            {/* Page Range & Printer */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.pagesToPrint}
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPageSelection('all')}
                    className={`min-h-[40px] flex-1 rounded-xl border text-xs font-semibold cursor-pointer ${
                      pageSelection === 'all'
                        ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:text-[#06B6D4]'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-[#0B1220]'
                    }`}
                  >
                    {t.print.allPages}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageSelection('range')}
                    className={`min-h-[40px] flex-1 rounded-xl border text-xs font-semibold cursor-pointer ${
                      pageSelection === 'range'
                        ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:text-[#06B6D4]'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-[#0B1220]'
                    }`}
                  >
                    {t.print.customRange}
                  </button>
                </div>
                {pageSelection === 'range' && (
                  <input
                    type="text"
                    value={pageRange}
                    onChange={(e) => setPageRange(e.target.value)}
                    placeholder={t.print.rangePlaceholder}
                    className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t.print.printer}
                </label>
                <select
                  value={printerName}
                  onChange={(e) => setPrinterName(e.target.value)}
                  className="mt-2 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                >
                  <option value="">Default Printer</option>
                  {availablePrinters.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Instructions */}
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {t.print.instructions}
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                maxLength={300}
                placeholder={t.print.instructionsPlaceholder}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              />
            </div>
          </div>

          {/* Right Preview + Pricing Column */}
          <div className="space-y-5 lg:col-span-4">
            <div className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-5 dark:border-slate-800/90 dark:bg-[#101A2B]/90">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                {t.print.estimateTitle}
              </h2>

              {previewUrl && (
                <div className="mt-4 flex justify-center rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                  <img
                    src={previewUrl}
                    alt="Document print preview"
                    className={`max-h-56 rounded object-contain ${colorMode === 'bw' ? 'grayscale' : ''}`}
                  />
                </div>
              )}

              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-[#94A3B8]">
                  <dt>{t.print.ratePerPage}</dt>
                  <dd className="font-mono tabular-nums">₹{estimate.pricePerPage.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-[#94A3B8]">
                  <dt>{t.print.totalPages}</dt>
                  <dd className="font-mono tabular-nums">{rangeCheck.valid ? rangeCheck.count : 0}</dd>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-[#94A3B8]">
                  <dt>{t.print.totalCopies}</dt>
                  <dd className="font-mono tabular-nums">× {copies}</dd>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-[#94A3B8]">
                  <dt>{t.print.totalSheets}</dt>
                  <dd className="font-mono tabular-nums">
                    {(rangeCheck.valid ? rangeCheck.count : 0) * copies}
                  </dd>
                </div>
                {estimate.urgentFee > 0 && (
                  <div className="flex justify-between text-slate-600 dark:text-[#94A3B8]">
                    <dt>{t.print.urgentFee}</dt>
                    <dd className="font-mono tabular-nums">₹{estimate.urgentFee.toFixed(2)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-[#F8FAFC]">
                  <dt>{t.print.estimatedTotal}</dt>
                  <dd className="font-mono text-cyan-600 dark:text-[#06B6D4] tabular-nums">
                    ₹{estimate.totalPrice.toFixed(2)}
                  </dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={submitting || !selectedFile || pdfNeedsPassword}
                className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-5 text-sm font-semibold text-white cyan-glow transition-opacity hover:opacity-95 disabled:opacity-45 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                <span>{submitting ? t.print.submitting : t.print.submitBtn}</span>
              </button>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-[#94A3B8]">
                {t.print.paymentPendingNote}
              </p>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
