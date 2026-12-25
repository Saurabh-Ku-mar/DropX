import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Printer,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  computeClientEstimate,
  parsePageRangeLocal,
  type ColorMode,
  type DuplexMode,
  type OrientationMode,
  type PaperSize,
  type PricingConfig,
  type PrinterInfo,
  type PrintQuality,
  type ScaleMode,
} from '../../lib/cscApi';
import type {CscWorkspaceCopy} from '../../lib/cscStudio/copy';
import {getPaperSizeMm} from '../../lib/cscStudio/imageEngine';

export interface PrintPrepSettings {
  paperSize: PaperSize;
  customWidthMm: number;
  customHeightMm: number;
  orientation: OrientationMode;
  colorMode: ColorMode;
  duplex: DuplexMode;
  copies: number;
  pageSelection: 'all' | 'range';
  pageRange: string;
  marginMm: number;
  scaleMode: ScaleMode;
  printQuality: PrintQuality;
  printerName: string;
  instructions: string;
}

interface PrintPreviewPanelProps {
  copy: CscWorkspaceCopy;
  settings: PrintPrepSettings;
  onChange: (patch: Partial<PrintPrepSettings>) => void;
  totalPages: number;
  previewImageUrl: string;
  activePreviewPage: number;
  onChangePreviewPage: (page: number) => void;
  printers: PrinterInfo[];
  agentConnected: boolean;
  pricing: PricingConfig;
  isOperator: boolean;
  sourceJobToken?: string;
  fileName: string;
  busy: boolean;
  onConfirmDispatch: () => void;
  onHandoffSmartPrint: () => void;
  onBrowserPrint: () => void;
}

export const PrintPreviewPanel: React.FC<PrintPreviewPanelProps> = ({
  copy,
  settings,
  onChange,
  totalPages,
  previewImageUrl,
  activePreviewPage,
  onChangePreviewPage,
  printers,
  agentConnected,
  pricing,
  isOperator,
  sourceJobToken,
  fileName,
  busy,
  onConfirmDispatch,
  onHandoffSmartPrint,
  onBrowserPrint,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const rangeCheck = useMemo(() => {
    if (settings.pageSelection === 'all') {
      return {
        valid: true,
        count: totalPages,
        pages: Array.from({length: totalPages}, (_, i) => i + 1),
      };
    }
    return parsePageRangeLocal(settings.pageRange, totalPages);
  }, [settings.pageSelection, settings.pageRange, totalPages]);

  const estimate = useMemo(
    () =>
      computeClientEstimate(pricing, {
        paperSize: settings.paperSize,
        colorMode: settings.colorMode,
        duplex: settings.duplex,
        priority: 'normal',
        selectedPageCount: rangeCheck.valid ? rangeCheck.count : totalPages,
        copies: settings.copies,
      }),
    [pricing, settings, rangeCheck, totalPages]
  );

  // Exact paper preview geometry in mm -> scaled cleanly for screen preview
  const rawPaper = getPaperSizeMm(
    settings.paperSize === 'A3' || settings.paperSize === 'A4' || settings.paperSize === 'A5' || settings.paperSize === 'Legal' || settings.paperSize === 'Letter' || settings.paperSize === 'Custom'
      ? settings.paperSize
      : 'A4',
    settings.customWidthMm,
    settings.customHeightMm
  );
  const sheetW = settings.orientation === 'landscape' ? Math.max(rawPaper.w, rawPaper.h) : Math.min(rawPaper.w, rawPaper.h);
  const sheetH = settings.orientation === 'landscape' ? Math.min(rawPaper.w, rawPaper.h) : Math.max(rawPaper.w, rawPaper.h);
  const marginPctX = Math.min(25, (settings.marginMm / Math.max(1, sheetW)) * 100);
  const marginPctY = Math.min(25, (settings.marginMm / Math.max(1, sheetH)) * 100);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col lg:flex-row">
      {/* Live Paper Sheet Preview Canvas */}
      <div className="flex min-h-[380px] flex-1 flex-col items-center justify-center overflow-auto bg-slate-200/80 p-5 dark:bg-[#070B14]">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-mono font-semibold tabular-nums">
            {settings.paperSize} ({Math.round(sheetW)}×{Math.round(sheetH)} mm)
          </span>
          <span>·</span>
          <span className="capitalize">{settings.orientation}</span>
          <span>·</span>
          <span>{settings.colorMode === 'bw' ? copy.printPanel.grayscale : copy.printPanel.color}</span>
          <span>·</span>
          <span>{settings.duplex === 'double' ? 'Duplex' : 'Single'}</span>
        </div>

        {/* Visual Paper Mock */}
        <div
          className="relative flex items-center justify-center overflow-hidden bg-white shadow-2xl ring-1 ring-slate-300 dark:ring-slate-700"
          style={{
            aspectRatio: `${sheetW} / ${sheetH}`,
            width: settings.orientation === 'landscape' ? 'min(92%, 680px)' : 'min(85%, 460px)',
            maxHeight: '64vh',
          }}
        >
          {/* Printable Margin Guide */}
          <div
            className="absolute flex items-center justify-center overflow-hidden"
            style={{
              left: `${marginPctX}%`,
              right: `${marginPctX}%`,
              top: `${marginPctY}%`,
              bottom: `${marginPctY}%`,
              border: settings.marginMm > 0 ? '1px dashed rgba(6, 182, 212, 0.55)' : 'none',
            }}
          >
            {previewImageUrl ? (
              <img
                src={previewImageUrl}
                alt={`Print preview page ${activePreviewPage}`}
                className={
                  settings.scaleMode === 'actual'
                    ? 'max-h-none max-w-none object-none'
                    : 'h-full w-full object-contain'
                }
                style={{
                  filter: settings.colorMode === 'bw' ? 'grayscale(100%)' : 'none',
                }}
              />
            ) : (
              <p className="text-xs text-slate-400">No preview available</p>
            )}
          </div>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-[#0B1220]">
            <button
              type="button"
              disabled={activePreviewPage <= 1}
              onClick={() => onChangePreviewPage(activePreviewPage - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[82px] text-center font-mono font-semibold tabular-nums">
              {copy.statusBar.pageLabel} {activePreviewPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={activePreviewPage >= totalPages}
              onClick={() => onChangePreviewPage(activePreviewPage + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Right-Hand Print Preparation Settings */}
      <aside className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-slate-200 bg-white p-4 lg:w-[320px] lg:border-t-0 lg:border-l dark:border-slate-800 dark:bg-[#0B1220]">
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.printPanel.title}
            </h2>
            <span
              className={`text-[11px] font-semibold ${
                agentConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {agentConnected ? copy.statusBar.agentOnline : copy.statusBar.agentOffline}
            </span>
          </div>

          {/* Printer Selector */}
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {copy.printPanel.printer}
            </span>
            <select
              value={settings.printerName}
              onChange={(e) => onChange({printerName: e.target.value})}
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            >
              <option value="Default Printer">Default Windows Printer</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} ({p.status})
                </option>
              ))}
            </select>
          </label>

          {/* Paper Size & Custom mm */}
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2 space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.paperSize}
              </span>
              <select
                value={settings.paperSize}
                onChange={(e) => onChange({paperSize: e.target.value as PaperSize})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="A3">A3 (297 × 420 mm)</option>
                <option value="Legal">Legal (216 × 356 mm)</option>
                <option value="Letter">Letter (216 × 279 mm)</option>
                <option value="A5">A5 (148 × 210 mm)</option>
                <option value="Custom">Custom Size (mm)</option>
              </select>
            </label>

            {settings.paperSize === 'Custom' && (
              <>
                <label className="space-y-1">
                  <span className="text-slate-500">{copy.printPanel.customWidth}</span>
                  <input
                    type="number"
                    min={50}
                    max={600}
                    value={settings.customWidthMm}
                    onChange={(e) => onChange({customWidthMm: Number(e.target.value || 210)})}
                    className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">{copy.printPanel.customHeight}</span>
                  <input
                    type="number"
                    min={50}
                    max={900}
                    value={settings.customHeightMm}
                    onChange={(e) => onChange({customHeightMm: Number(e.target.value || 297)})}
                    className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                  />
                </label>
              </>
            )}
          </div>

          {/* Orientation */}
          <div className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {copy.printPanel.orientation}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['portrait', 'landscape'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => onChange({orientation: o})}
                  className={`min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    settings.orientation === o
                      ? 'border-[#06B6D4] bg-cyan-500/15 text-cyan-800 dark:text-[#06B6D4]'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {o === 'portrait' ? copy.printPanel.portrait : copy.printPanel.landscape}
                </button>
              ))}
            </div>
          </div>

          {/* Color & Sides */}
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.colorMode}
              </span>
              <select
                value={settings.colorMode}
                onChange={(e) => onChange({colorMode: e.target.value as ColorMode})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
              >
                <option value="bw">{copy.printPanel.grayscale}</option>
                <option value="color">{copy.printPanel.color}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.sides}
              </span>
              <select
                value={settings.duplex}
                onChange={(e) => onChange({duplex: e.target.value as DuplexMode})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
              >
                <option value="single">{copy.printPanel.singleSided}</option>
                <option value="double">{copy.printPanel.duplex}</option>
              </select>
            </label>
          </div>

          {/* Copies & Margins */}
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.copies}
              </span>
              <input
                type="number"
                min={1}
                max={200}
                value={settings.copies}
                onChange={(e) => onChange({copies: Math.max(1, Math.min(200, Number(e.target.value || 1)))})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.margins}
              </span>
              <input
                type="number"
                min={0}
                max={50}
                value={settings.marginMm}
                onChange={(e) => onChange({marginMm: Math.max(0, Math.min(50, Number(e.target.value || 0)))})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
              />
            </label>
          </div>

          {/* Scaling & Quality */}
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.scaling}
              </span>
              <select
                value={settings.scaleMode}
                onChange={(e) => onChange({scaleMode: e.target.value as ScaleMode})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
              >
                <option value="fit">{copy.printPanel.fitToPage}</option>
                <option value="actual">{copy.printPanel.actualSize}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {copy.printPanel.quality}
              </span>
              <select
                value={settings.printQuality}
                onChange={(e) => onChange({printQuality: e.target.value as PrintQuality})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
              >
                <option value="draft">Draft (Fast)</option>
                <option value="normal">Normal</option>
                <option value="high">High (Photo)</option>
              </select>
            </label>
          </div>

          {/* Page Range */}
          <div className="space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {copy.printPanel.pageRange}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChange({pageSelection: 'all', pageRange: ''})}
                className={`min-h-[34px] rounded-lg border font-semibold cursor-pointer ${
                  settings.pageSelection === 'all'
                    ? 'border-[#06B6D4] bg-cyan-500/15 text-cyan-800 dark:text-[#06B6D4]'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {copy.printPanel.allPages}
              </button>
              <button
                type="button"
                onClick={() => onChange({pageSelection: 'range'})}
                className={`min-h-[34px] rounded-lg border font-semibold cursor-pointer ${
                  settings.pageSelection === 'range'
                    ? 'border-[#06B6D4] bg-cyan-500/15 text-cyan-800 dark:text-[#06B6D4]'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {copy.printPanel.rangePages}
              </button>
            </div>
            {settings.pageSelection === 'range' && (
              <div>
                <input
                  type="text"
                  value={settings.pageRange}
                  onChange={(e) => onChange({pageRange: e.target.value})}
                  placeholder={`1-${totalPages}`}
                  className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-[#101A2B]"
                />
                {!rangeCheck.valid && settings.pageRange.trim() && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-3 w-3" /> Enter pages 1–{totalPages}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Notes */}
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Operator Notes</span>
            <input
              type="text"
              value={settings.instructions}
              onChange={(e) => onChange({instructions: e.target.value})}
              placeholder="e.g. Glossy sheet, staple top-left"
              className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B]"
            />
          </label>

          {/* Estimate Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#101A2B]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Estimated Total</span>
              <span className="font-mono text-base font-extrabold text-cyan-700 tabular-nums dark:text-[#06B6D4]">
                ₹{estimate.totalPrice.toFixed(2)}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
              {rangeCheck.valid ? rangeCheck.count : totalPages}p × {settings.copies} copies × ₹{estimate.pricePerPage.toFixed(2)}
            </p>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            {isOperator ? (
              <button
                type="button"
                disabled={busy || (settings.pageSelection === 'range' && !rangeCheck.valid)}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                <span>{copy.printPanel.confirmAndPrint}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || (settings.pageSelection === 'range' && !rangeCheck.valid)}
                onClick={onHandoffSmartPrint}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span>{copy.printPanel.sendToQueue}</span>
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={onBrowserPrint}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{copy.printPanel.browserPrintBtn}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mandatory Operator Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-cyan-500/35 bg-white p-6 shadow-2xl dark:bg-[#0B1220]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-600 dark:text-[#06B6D4]">
                <ShieldCheck className="h-5 w-5" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {copy.printPanel.confirmTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {copy.printPanel.confirmDesc}
            </p>
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-[#101A2B]">
              {sourceJobToken && (
                <p className="font-mono font-bold text-cyan-700 dark:text-[#06B6D4]">
                  Linked Original: {sourceJobToken} (preserved)
                </p>
              )}
              <p className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                File: {fileName}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Printer: <strong>{settings.printerName}</strong>
              </p>
              <p className="font-mono text-slate-600 tabular-nums dark:text-slate-300">
                {settings.paperSize} · {settings.orientation} · {settings.colorMode === 'bw' ? 'B&W' : 'Color'} ·{' '}
                {settings.duplex} · {settings.copies}× · {settings.scaleMode} · {settings.printQuality}
              </p>
              <p className="font-mono text-slate-600 tabular-nums dark:text-slate-300">
                Pages: {settings.pageSelection === 'all' ? `All (${totalPages})` : settings.pageRange} · Margins: {settings.marginMm}mm
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[42px] rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copy.printPanel.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmOpen(false);
                  onConfirmDispatch();
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-600 px-5 text-xs font-bold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{copy.printPanel.confirmAction}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
