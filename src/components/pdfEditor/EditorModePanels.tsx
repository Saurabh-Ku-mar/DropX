import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Download,
  FileArchive,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  Minimize2,
  ShieldCheck,
  Sparkles,
  Type,
  Upload,
  Wrench,
} from 'lucide-react';
import type {PdfEditorCopy} from '../../lib/pdfEditor/copy';
import {
  extractFullTextFromPdf,
  openPdfDocumentForEditing,
  renderThumbnailDataUrl,
  type LoadedPdfSessionInfo,
  type PdfJsDocumentProxy,
} from '../../lib/pdfEditor/renderEngine';
import type {
  DetectedFormField,
  PageDescriptor,
  PageNumberOptions,
  PdfMetadataFields,
  WatermarkOptions,
} from '../../lib/pdfEditor/types';

/* -------------------------------------------------------------------------- */
/*                                 PagesPanel                                 */
/* -------------------------------------------------------------------------- */

interface PagesPanelProps {
  copy: PdfEditorCopy;
  pageCount: number;
  selectedCount: number;
  busy: boolean;
  pageNumbers: PageNumberOptions;
  onChangePageNumbers: (next: PageNumberOptions) => void;
  onMergeFiles: (files: FileList) => void;
  onSplitAllZip: () => void;
  onSplitSelectedZip: () => void;
  onExtractSelectedPdf: () => void;
}

export const PagesPanel: React.FC<PagesPanelProps> = ({
  copy,
  pageCount,
  selectedCount,
  busy,
  pageNumbers,
  onChangePageNumbers,
  onMergeFiles,
  onSplitAllZip,
  onSplitSelectedZip,
  onExtractSelectedPdf,
}) => {
  const mergeInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
          {copy.pagesPanel.title}
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
          {pageCount} pages total · {selectedCount} selected in sidebar
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Merge Additional PDFs */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex items-center gap-2 text-cyan-600 dark:text-[#06B6D4]">
            <Layers className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.pagesPanel.mergeTitle}
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Select one or more PDF files to append to the end of your current document in memory.
          </p>
          <input
            ref={mergeInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onMergeFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => mergeInputRef.current?.click()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>{copy.pagesPanel.mergeBtn}</span>
          </button>
        </section>

        {/* Split & Extract */}
        <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex items-center gap-2 text-cyan-600 dark:text-[#06B6D4]">
            <FileArchive className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.pagesPanel.splitTitle}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy || pageCount === 0}
            onClick={onSplitAllZip}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 disabled:opacity-45 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{copy.pagesPanel.splitAllBtn}</span>
          </button>
          <button
            type="button"
            disabled={busy || selectedCount === 0}
            onClick={onSplitSelectedZip}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 disabled:opacity-45 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
          >
            <FileArchive className="h-3.5 w-3.5" />
            <span>
              {copy.pagesPanel.splitSelectedBtn} ({selectedCount})
            </span>
          </button>
          <button
            type="button"
            disabled={busy || selectedCount === 0}
            onClick={onExtractSelectedPdf}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-50/70 px-3 text-xs font-semibold text-cyan-800 hover:border-cyan-500 disabled:opacity-45 dark:bg-cyan-500/10 dark:text-[#06B6D4] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>
              {copy.pagesPanel.extractSelectedBtn} ({selectedCount})
            </span>
          </button>
        </section>
      </div>

      {/* Page Numbers */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            {copy.pagesPanel.pageNumbersTitle}
          </h3>
          <label className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={pageNumbers.enabled}
              onChange={(e) => onChangePageNumbers({...pageNumbers, enabled: e.target.checked})}
              className="h-4 w-4 accent-[#06B6D4]"
            />
            <span>{copy.pagesPanel.enableNumbers}</span>
          </label>
        </div>

        <div className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${pageNumbers.enabled ? '' : 'opacity-50 pointer-events-none'}`}>
          <label className="space-y-1 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Position</span>
            <select
              value={pageNumbers.position}
              onChange={(e) =>
                onChangePageNumbers({
                  ...pageNumbers,
                  position: e.target.value as PageNumberOptions['position'],
                })
              }
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            >
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="top-center">Top Center</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Format</span>
            <select
              value={pageNumbers.format}
              onChange={(e) =>
                onChangePageNumbers({
                  ...pageNumbers,
                  format: e.target.value as PageNumberOptions['format'],
                })
              }
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            >
              <option value="n">1, 2, 3</option>
              <option value="n_of_total">1 / 5</option>
              <option value="page_n">Page 1</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Start At</span>
            <input
              type="number"
              min={1}
              value={pageNumbers.startAt}
              onChange={(e) =>
                onChangePageNumbers({
                  ...pageNumbers,
                  startAt: Math.max(1, Number(e.target.value || 1)),
                })
              }
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Color</span>
            <input
              type="color"
              value={pageNumbers.color}
              onChange={(e) => onChangePageNumbers({...pageNumbers, color: e.target.value})}
              className="h-[38px] w-full rounded-lg border border-slate-300 dark:border-slate-700"
            />
          </label>
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                 FormsPanel                                 */
/* -------------------------------------------------------------------------- */

interface FormsPanelProps {
  copy: PdfEditorCopy;
  fields: DetectedFormField[];
  formValues: Record<string, string | boolean>;
  busy: boolean;
  onChangeFieldValue: (name: string, value: string | boolean) => void;
  onPlaceTextField: () => void;
  onPlaceCheckbox: () => void;
  onDownloadFilled: () => void;
}

export const FormsPanel: React.FC<FormsPanelProps> = ({
  copy,
  fields,
  formValues,
  busy,
  onChangeFieldValue,
  onPlaceTextField,
  onPlaceCheckbox,
  onDownloadFilled,
}) => {
  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            {copy.formsPanel.title}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">
            {copy.formsPanel.addCustomHint}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onDownloadFilled}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>{copy.formsPanel.saveFilled}</span>
        </button>
      </div>

      {/* Add new fields onto active page */}
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onPlaceTextField}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100 cursor-pointer"
        >
          <Type className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
          <span>{copy.formsPanel.placeTextField}</span>
        </button>
        <button
          type="button"
          onClick={onPlaceCheckbox}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100 cursor-pointer"
        >
          <CheckSquare className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
          <span>{copy.formsPanel.placeCheckbox}</span>
        </button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-400">
          {copy.formsPanel.noFields}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {fields.map((f) => {
            const val = formValues[f.name] ?? f.value;
            return (
              <div
                key={f.name}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0B1220]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {f.name}
                  </span>
                  <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {f.type}
                    {f.pageNumber ? ` · P${f.pageNumber}` : ''}
                  </span>
                </div>

                {f.type === 'checkbox' || f.type === 'radio' ? (
                  <label className="inline-flex min-h-[36px] items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) => onChangeFieldValue(f.name, e.target.checked)}
                      className="h-4 w-4 accent-[#06B6D4]"
                    />
                    <span>{Boolean(val) ? 'Selected' : 'Unchecked'}</span>
                  </label>
                ) : f.type === 'dropdown' ? (
                  <select
                    value={String(val || '')}
                    onChange={(e) => onChangeFieldValue(f.name, e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                  >
                    <option value="">Select…</option>
                    {(f.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'multiline' ? (
                  <textarea
                    rows={3}
                    value={String(val || '')}
                    onChange={(e) => onChangeFieldValue(f.name, e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                  />
                ) : (
                  <input
                    type={f.type === 'date' ? 'date' : 'text'}
                    value={String(val || '')}
                    onChange={(e) => onChangeFieldValue(f.name, e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                SecurityPanel                               */
/* -------------------------------------------------------------------------- */

interface SecurityPanelProps {
  copy: PdfEditorCopy;
  busy: boolean;
  isCurrentlyEncrypted: boolean;
  watermark: WatermarkOptions;
  metadata: PdfMetadataFields;
  removeExistingAnnotations: boolean;
  flattenAnnotations: boolean;
  compressPreset: 'light' | 'balanced' | 'strong';
  onChangeWatermark: (next: WatermarkOptions) => void;
  onChangeMetadata: (next: PdfMetadataFields) => void;
  onToggleRemoveAnnotations: (val: boolean) => void;
  onToggleFlattenAnnotations: (val: boolean) => void;
  onChangeCompressPreset: (val: 'light' | 'balanced' | 'strong') => void;
  onProtectDownload: (password: string) => void;
  onUnlockDownload: (password: string) => void;
  onCompressDownload: () => void;
  onRepairDownload: () => void;
}

export const SecurityPanel: React.FC<SecurityPanelProps> = ({
  copy,
  busy,
  isCurrentlyEncrypted,
  watermark,
  metadata,
  removeExistingAnnotations,
  flattenAnnotations,
  compressPreset,
  onChangeWatermark,
  onChangeMetadata,
  onToggleRemoveAnnotations,
  onToggleFlattenAnnotations,
  onChangeCompressPreset,
  onProtectDownload,
  onUnlockDownload,
  onCompressDownload,
  onRepairDownload,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [protectError, setProtectError] = useState('');
  const [unlockPw, setUnlockPw] = useState('');

  const handleProtect = () => {
    setProtectError('');
    if (newPassword.trim().length < 4) {
      setProtectError(copy.warnings.minPasswordLen);
      return;
    }
    if (newPassword !== confirmPassword) {
      setProtectError(copy.warnings.passwordMismatch);
      return;
    }
    onProtectDownload(newPassword);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Password Protect (AES-256) */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex items-center gap-2 text-cyan-600 dark:text-[#06B6D4]">
            <Lock className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.securityPanel.protectTitle}
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {copy.securityPanel.protectDesc}
          </p>
          <p className="rounded-lg border border-cyan-500/30 bg-cyan-50/70 p-2.5 text-[11px] leading-relaxed text-cyan-900 dark:bg-cyan-500/10 dark:text-cyan-200">
            {copy.honestNotices.encryptAesNote}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={copy.securityPanel.newPassword}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={copy.securityPanel.confirmPassword}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
          </div>
          {protectError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{protectError}</p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleProtect}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{copy.securityPanel.protectDownload}</span>
          </button>
        </section>

        {/* Unlock Authorized PDF */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-[#22C55E]">
            <LockOpen className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.securityPanel.unlockTitle}
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {copy.securityPanel.unlockDesc}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isCurrentlyEncrypted
              ? 'Current PDF was opened with a password. You can export a clean unlocked copy below.'
              : 'Leave empty if the document is already open with a saved session password, or enter the authorized password.'}
          </p>
          <input
            type="password"
            value={unlockPw}
            onChange={(e) => setUnlockPw(e.target.value)}
            placeholder={copy.passwordPlaceholder}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => onUnlockDownload(unlockPw)}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-50/70 px-4 text-xs font-semibold text-emerald-800 hover:border-emerald-500 disabled:opacity-50 dark:bg-emerald-500/10 dark:text-emerald-300 cursor-pointer"
          >
            <LockOpen className="h-4 w-4" />
            <span>{copy.securityPanel.unlockCurrent}</span>
          </button>
        </section>

        {/* Watermark */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.securityPanel.watermarkTitle}
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={watermark.enabled}
                onChange={(e) => onChangeWatermark({...watermark, enabled: e.target.checked})}
                className="h-4 w-4 accent-[#06B6D4]"
              />
              <span>{copy.securityPanel.enableWatermark}</span>
            </label>
          </div>
          <div className={`space-y-2.5 ${watermark.enabled ? '' : 'opacity-50 pointer-events-none'}`}>
            <input
              type="text"
              value={watermark.text}
              onChange={(e) => onChangeWatermark({...watermark, text: e.target.value})}
              placeholder={copy.securityPanel.watermarkText}
              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">Size</span>
                <input
                  type="number"
                  min={14}
                  max={120}
                  value={watermark.fontSize}
                  onChange={(e) =>
                    onChangeWatermark({...watermark, fontSize: Number(e.target.value || 42)})
                  }
                  className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Angle °</span>
                <input
                  type="number"
                  min={-90}
                  max={90}
                  value={watermark.rotation}
                  onChange={(e) =>
                    onChangeWatermark({...watermark, rotation: Number(e.target.value || 35)})
                  }
                  className="min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Color</span>
                <input
                  type="color"
                  value={watermark.color}
                  onChange={(e) => onChangeWatermark({...watermark, color: e.target.value})}
                  className="h-[36px] w-full rounded-lg border border-slate-300 dark:border-slate-700"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-500">
                Opacity: {Math.round(watermark.opacity * 100)}%
              </span>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={watermark.opacity}
                onChange={(e) =>
                  onChangeWatermark({...watermark, opacity: Number(e.target.value)})
                }
                className="w-full accent-[#06B6D4]"
              />
            </label>
          </div>
        </section>

        {/* Cleanup, Compress & Repair */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            {copy.securityPanel.cleanupTitle}
          </h3>
          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={removeExistingAnnotations}
              onChange={(e) => onToggleRemoveAnnotations(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#06B6D4]"
            />
            <span>{copy.securityPanel.removeAnnotations}</span>
          </label>
          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={flattenAnnotations}
              onChange={(e) => onToggleFlattenAnnotations(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#06B6D4]"
            />
            <span>{copy.securityPanel.flattenAnnotations}</span>
          </label>

          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
              <Minimize2 className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
              {copy.securityPanel.compressTitle}
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(['light', 'balanced', 'strong'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeCompressPreset(preset)}
                  className={`min-h-[36px] rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                    compressPreset === preset
                      ? 'border-[#06B6D4] bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onCompressDownload}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{copy.securityPanel.compressBtn}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onRepairDownload}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 disabled:opacity-50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>{copy.securityPanel.repairBtn}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Metadata Editor */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
          {copy.securityPanel.metadataTitle}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(['title', 'author', 'subject', 'keywords', 'creator'] as const).map((key) => (
            <label key={key} className="space-y-1 text-xs">
              <span className="capitalize text-slate-600 dark:text-slate-400">{key}</span>
              <input
                type="text"
                value={metadata[key]}
                onChange={(e) => onChangeMetadata({...metadata, [key]: e.target.value})}
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                ConvertPanel                                */
/* -------------------------------------------------------------------------- */

interface ConvertPanelProps {
  copy: PdfEditorCopy;
  hasPdf: boolean;
  busy: boolean;
  onExportJpgZip: () => void;
  onExportPngZip: () => void;
  onExportText: () => void;
  onExportCsv: () => void;
  onConvertImagesToPdf: (files: FileList, pageSize: 'A4' | 'fit') => void;
}

export const ConvertPanel: React.FC<ConvertPanelProps> = ({
  copy,
  hasPdf,
  busy,
  onExportJpgZip,
  onExportPngZip,
  onExportText,
  onExportCsv,
  onConvertImagesToPdf,
}) => {
  const imgRef = useRef<HTMLInputElement>(null);
  const [imgPageSize, setImgPageSize] = useState<'A4' | 'fit'>('A4');

  const workingConversions = [
    {
      label: copy.convertPanel.pdfToJpg,
      desc: 'Renders every page as crisp JPEG images bundled into one ZIP download.',
      icon: ImageIcon,
      onClick: onExportJpgZip,
    },
    {
      label: copy.convertPanel.pdfToPng,
      desc: 'Lossless PNG snapshots of every page packaged inside a ZIP archive.',
      icon: ImageIcon,
      onClick: onExportPngZip,
    },
    {
      label: copy.convertPanel.pdfToText,
      desc: 'Extracts readable Unicode text from all pages into a downloadable .txt file.',
      icon: FileText,
      onClick: onExportText,
    },
    {
      label: copy.convertPanel.pdfToCsv,
      desc: 'Heuristic row-clustering extractor that saves detected text tables as CSV for Excel.',
      icon: FileSpreadsheet,
      onClick: onExportCsv,
    },
  ];

  const serverConversions = [
    {label: copy.convertPanel.wordToPdf, detail: 'DOCX → PDF'},
    {label: copy.convertPanel.pdfToWord, detail: 'PDF → DOCX'},
    {label: copy.convertPanel.pdfToPpt, detail: 'PDF → PPTX'},
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
        {copy.convertPanel.title}
      </h2>

      {/* Images to PDF (always works even with no PDF open) */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-500/35 bg-cyan-50/50 p-5 dark:bg-cyan-500/10">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            <Sparkles className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{copy.convertPanel.imgToPdf}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Combine JPG, PNG, or WebP photos into a printable PDF and open it right inside the editor.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={imgPageSize}
            onChange={(e) => setImgPageSize(e.target.value as 'A4' | 'fit')}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
          >
            <option value="A4">A4 Page</option>
            <option value="fit">Fit Image</option>
          </select>
          <input
            ref={imgRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onConvertImagesToPdf(e.target.files, imgPageSize);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => imgRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>Select Images</span>
          </button>
        </div>
      </section>

      {/* Active PDF exports */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {workingConversions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              disabled={busy || !hasPdf}
              onClick={item.onClick}
              className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-cyan-500/50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-800 dark:bg-[#0B1220] cursor-pointer"
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  <Icon className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                  {item.label}
                </span>
                <Download className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {item.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Honest Server-Engine Required Rows */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#0B1220]/70">
        <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>{copy.honestNotices.officeUnavailable}</p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {serverConversions.map((s) => (
            <div
              key={s.label}
              aria-disabled="true"
              className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-3.5 opacity-75 dark:border-slate-700 dark:bg-[#101A2B]/60"
            >
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{s.label}</p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500">{s.detail}</p>
              <p className="mt-2 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                {copy.convertPanel.comingSoonServer}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                ComparePanel                                */
/* -------------------------------------------------------------------------- */

interface ComparePanelProps {
  copy: PdfEditorCopy;
  primaryDoc: PdfJsDocumentProxy | null;
  primaryName: string;
  primaryPages: PageDescriptor[];
}

export const ComparePanel: React.FC<ComparePanelProps> = ({
  copy,
  primaryDoc,
  primaryName,
  primaryPages,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [secondHandle, setSecondHandle] = useState<LoadedPdfSessionInfo | null>(null);
  const [secondName, setSecondName] = useState('');
  const [compareError, setCompareError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pageIdx, setPageIdx] = useState(1);
  const [leftAllText, setLeftAllText] = useState<Array<{pageNumber: number; text: string}>>([]);
  const [rightAllText, setRightAllText] = useState<Array<{pageNumber: number; text: string}>>([]);
  const [leftThumb, setLeftThumb] = useState('');
  const [rightThumb, setRightThumb] = useState('');

  useEffect(() => {
    return () => {
      if (secondHandle) void secondHandle.destroy();
    };
  }, [secondHandle]);

  const handleLoadSecond = async (file: File) => {
    setCompareError('');
    setLoading(true);
    try {
      if (secondHandle) await secondHandle.destroy();
      const bytes = await file.arrayBuffer();
      const loaded = await openPdfDocumentForEditing(bytes);
      setSecondHandle(loaded);
      setSecondName(file.name);
      setPageIdx(1);
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Could not open second PDF.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!primaryDoc) {
      setLeftAllText([]);
      return;
    }
    let cancelled = false;
    void extractFullTextFromPdf(primaryDoc)
      .then((res) => {
        if (!cancelled) setLeftAllText(res);
      })
      .catch(() => {
        if (!cancelled) setLeftAllText([]);
      });
    return () => {
      cancelled = true;
    };
  }, [primaryDoc]);

  useEffect(() => {
    if (!secondHandle) {
      setRightAllText([]);
      return;
    }
    let cancelled = false;
    void extractFullTextFromPdf(secondHandle.doc)
      .then((res) => {
        if (!cancelled) setRightAllText(res);
      })
      .catch(() => {
        if (!cancelled) setRightAllText([]);
      });
    return () => {
      cancelled = true;
    };
  }, [secondHandle]);

  useEffect(() => {
    if (!primaryDoc || !secondHandle) return;
    let cancelled = false;
    const run = async () => {
      try {
        const [tL, tR] = await Promise.all([
          pageIdx <= primaryDoc.numPages
            ? renderThumbnailDataUrl(primaryDoc, pageIdx, 0, 260)
            : Promise.resolve(''),
          pageIdx <= secondHandle.doc.numPages
            ? renderThumbnailDataUrl(secondHandle.doc, pageIdx, 0, 260)
            : Promise.resolve(''),
        ]);
        if (!cancelled) {
          setLeftThumb(tL);
          setRightThumb(tR);
        }
      } catch {
        // Ignore compare preview errors
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [primaryDoc, secondHandle, pageIdx]);

  const leftText = leftAllText.find((x) => x.pageNumber === pageIdx)?.text || '';
  const rightText = rightAllText.find((x) => x.pageNumber === pageIdx)?.text || '';

  const maxPages = Math.max(primaryPages.length, secondHandle?.pageCount || 0);
  const leftLines = leftText.split('\n').filter(Boolean);
  const rightLines = rightText.split('\n').filter(Boolean);
  const leftSet = new Set(leftLines);
  const rightSet = new Set(rightLines);
  const removedLines = leftLines.filter((l) => !rightSet.has(l));
  const addedLines = rightLines.filter((l) => !leftSet.has(l));
  const hasDiff = removedLines.length > 0 || addedLines.length > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            <GitCompare className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{copy.comparePanel.title}</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8]">
            {copy.honestNotices.compareNote}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleLoadSecond(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
        >
          <Upload className="h-4 w-4" />
          <span>{loading ? 'Loading…' : copy.comparePanel.pickSecond}</span>
        </button>
      </div>

      {compareError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          {compareError}
        </div>
      )}

      {secondHandle && (
        <>
          {/* Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                A: {primaryName || 'No primary PDF'}
              </p>
              <p className="mt-1 font-mono text-slate-500 tabular-nums">
                {copy.comparePanel.pageCountDiff}: {primaryPages.length}
                {primaryPages[pageIdx - 1]
                  ? ` · ${Math.round(primaryPages[pageIdx - 1].widthPt)}×${Math.round(primaryPages[pageIdx - 1].heightPt)} pt`
                  : ''}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                B: {secondName}
              </p>
              <p className="mt-1 font-mono text-slate-500 tabular-nums">
                {copy.comparePanel.pageCountDiff}: {secondHandle.pageCount}
                {secondHandle.pages[pageIdx - 1]
                  ? ` · ${Math.round(secondHandle.pages[pageIdx - 1].widthPt)}×${Math.round(secondHandle.pages[pageIdx - 1].heightPt)} pt`
                  : ''}
              </p>
            </div>
          </div>

          {maxPages > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-400">Page:</span>
              <input
                type="number"
                min={1}
                max={maxPages}
                value={pageIdx}
                onChange={(e) =>
                  setPageIdx(Math.max(1, Math.min(maxPages, Number(e.target.value || 1))))
                }
                className="min-h-[36px] w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono tabular-nums dark:border-slate-700 dark:bg-[#101A2B]"
              />
              <span className="font-mono text-slate-500 tabular-nums">/ {maxPages}</span>
            </div>
          )}

          {/* Side-by-side preview */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="mb-2 truncate text-[11px] font-semibold text-slate-500">A — Page {pageIdx}</p>
              <div className="flex min-h-[220px] items-center justify-center rounded-lg bg-slate-100 p-2 dark:bg-[#101A2B]">
                {leftThumb ? (
                  <img src={leftThumb} alt="Document A preview" className="max-h-[360px] rounded bg-white shadow-xs" />
                ) : (
                  <span className="text-xs text-slate-400">No page</span>
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="mb-2 truncate text-[11px] font-semibold text-slate-500">B — Page {pageIdx}</p>
              <div className="flex min-h-[220px] items-center justify-center rounded-lg bg-slate-100 p-2 dark:bg-[#101A2B]">
                {rightThumb ? (
                  <img src={rightThumb} alt="Document B preview" className="max-h-[360px] rounded bg-white shadow-xs" />
                ) : (
                  <span className="text-xs text-slate-400">No page</span>
                )}
              </div>
            </div>
          </div>

          {/* Text Diff */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0B1220]">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.comparePanel.textDiffHeading}
            </h3>
            {!hasDiff ? (
              <p className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>{copy.comparePanel.sameText}</span>
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs font-mono">
                <div className="space-y-1 rounded-xl border border-rose-500/30 bg-rose-50/70 p-3 dark:bg-rose-500/10">
                  <p className="font-sans font-semibold text-rose-700 dark:text-rose-300">
                    Removed / Only in A ({removedLines.length})
                  </p>
                  {removedLines.slice(0, 60).map((line, i) => (
                    <p key={`r-${i}`} className="break-words text-rose-900 dark:text-rose-200">
                      − {line}
                    </p>
                  ))}
                </div>
                <div className="space-y-1 rounded-xl border border-emerald-500/30 bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
                  <p className="font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                    Added / Only in B ({addedLines.length})
                  </p>
                  {addedLines.slice(0, 60).map((line, i) => (
                    <p key={`a-${i}`} className="break-words text-emerald-900 dark:text-emerald-200">
                      + {line}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
