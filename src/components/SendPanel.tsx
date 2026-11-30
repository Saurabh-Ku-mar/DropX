import React, {useRef, useState} from 'react';
import {
  Eye,
  EyeOff,
  FolderOpen,
  Lock,
  Plus,
  Send,
  Settings2,
  Shield,
  Trash2,
  UploadCloud,
  X,
  AlertCircle,
} from 'lucide-react';
import {useTransfer} from '../context/TransferContext';
import {formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {FilePreviewThumb} from './FilePreviewThumb';
import {QRCodeCard} from './QRCodeCard';

export const SendPanel: React.FC = () => {
  const {t} = useI18n();
  const {
    selectedFiles,
    addFiles,
    removeFile,
    clearFiles,
    senderSession,
    senderError,
    isCreatingSession,
    startSendingSession,
    regenerateSessionCode,
    revokeSession,
    deviceName,
    setDeviceName,
  } = useTransfer();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [requireApproval, setRequireApproval] = useState(true);
  const [oneTimeAccess, setOneTimeAccess] = useState(false);
  const [e2eeEnabled, setE2eeEnabled] = useState(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [maxReceivers, setMaxReceivers] = useState(3);
  const [ttlMinutes, setTtlMinutes] = useState(60);

  const totalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!senderSession) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (senderSession) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleStartTransfer = () => {
    startSendingSession({
      e2eeEnabled,
      requireApproval,
      oneTimeAccess,
      maxReceivers,
      ttlMinutes,
      password: password.trim() || undefined,
    });
  };

  return (
    <section
      aria-label={t.send.panelTitle}
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
            <Send className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              {t.send.panelTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Direct stream from disk · Multi-GB supported
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowOptions((prev) => !prev)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
        >
          <Settings2 className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
          <span>Options</span>
        </button>
      </div>

      {/* Hidden native pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({webkitdirectory: '', directory: ''} as Record<string, string>)}
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Active Session View OR Dropzone */}
      {senderSession ? (
        <div className="mt-5 space-y-4">
          <QRCodeCard
            sessionId={senderSession.sessionId}
            shareUrl={senderSession.shareUrl}
            expiresAt={senderSession.expiresAt}
            hasPassword={senderSession.hasPassword}
            e2eeEnabled={senderSession.e2eeEnabled}
            onRegenerate={regenerateSessionCode}
            onRevoke={revokeSession}
          />
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            Keep this browser tab open until your receiver finishes downloading. Files remain solely on your device.
          </p>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
            isDragging
              ? 'border-cyan-500 bg-cyan-500/10'
              : 'border-slate-300 bg-slate-50/60 hover:border-cyan-500/60 dark:border-slate-700/80 dark:bg-[#0B1220]/70 dark:hover:border-cyan-500/50'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {t.send.dropTitle}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            {t.send.dropSub}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{t.send.selectFiles}</span>
            </button>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
            >
              <FolderOpen className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{t.send.selectFolder}</span>
            </button>
          </div>
        </div>
      )}

      {/* Security & Session Options */}
      {showOptions && !senderSession && (
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Shield className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>{t.send.optionsTitle}</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {t.send.deviceName}
              </label>
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                maxLength={48}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {t.send.passwordPlaceholder}
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave blank for open link"
                  maxLength={128}
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {t.send.maxReceivers}
              </label>
              <select
                value={maxReceivers}
                onChange={(e) => setMaxReceivers(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              >
                {[1, 2, 3, 5, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'device' : 'devices'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {t.send.expiresIn}
              </label>
              <select
                value={ttlMinutes}
                onChange={(e) => setTtlMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              >
                <option value={15}>15 minutes</option>
                <option value={60}>1 hour</option>
                <option value={360}>6 hours</option>
                <option value={1440}>24 hours</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span>{t.send.requireApproval}</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={oneTimeAccess}
                onChange={(e) => setOneTimeAccess(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span>{t.send.oneTimeAccess}</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={e2eeEnabled}
                onChange={(e) => setE2eeEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span>{t.send.e2eeToggle}</span>
            </label>
          </div>
        </div>
      )}

      {/* Selected File List */}
      {selectedFiles.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {t.send.selectedFiles} ({selectedFiles.length}) · {formatBytes(totalSize)}
            </span>
            {!senderSession && (
              <button
                type="button"
                onClick={clearFiles}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-red-500 dark:text-[#94A3B8] dark:hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.send.clearAll}</span>
              </button>
            )}
          </div>

          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {selectedFiles.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-[#0B1220]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <FilePreviewThumb file={item.file} mimeType={item.type} fileName={item.name} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                      {item.relativePath || item.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                      {formatBytes(item.size)}
                    </p>
                  </div>
                </div>
                {!senderSession && (
                  <button
                    type="button"
                    onClick={() => removeFile(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-red-500 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {senderError && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{senderError}</span>
        </div>
      )}

      {/* Primary Action */}
      {!senderSession && (
        <button
          type="button"
          disabled={selectedFiles.length === 0 || isCreatingSession}
          onClick={handleStartTransfer}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 dark:from-[#06B6D4] dark:to-[#2563EB] dark:text-white cursor-pointer"
        >
          <Lock className="h-4 w-4" />
          <span>{isCreatingSession ? t.send.creatingSession : t.send.startTransfer}</span>
        </button>
      )}
    </section>
  );
};
