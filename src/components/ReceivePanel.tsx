import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Download,
  KeyRound,
  Link2,
  Printer,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {useTransfer} from '../context/TransferContext';
import {extractSessionIdFromInput, formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {FilePreviewThumb} from './FilePreviewThumb';

import {QRScannerModal} from './QRScannerModal';

function openPdfPrintDialog(url: string, fileName: string): void {
  // Open the window synchronously from the click handler so popup blockers
  // do not treat the print window as an unsolicited popup.
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    window.open(url, '_blank');
    return;
  }

  printWindow.opener = null;
  printWindow.document.title = `Print - ${fileName}`;
  printWindow.document.body.style.margin = '0';
  printWindow.document.body.style.background = '#525659';

  const frame = printWindow.document.createElement('iframe');
  frame.title = fileName;
  frame.src = url;
  frame.style.border = '0';
  frame.style.width = '100vw';
  frame.style.height = '100vh';
  frame.onload = () => {
    // Give the browser PDF viewer a moment to finish rendering before
    // requesting its native print dialog.
    window.setTimeout(() => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch {
        // Some browsers isolate their built-in PDF viewer. The PDF remains
        // open in the new tab so the operator can use its Print control.
      }
    }, 500);
  };
  printWindow.document.body.appendChild(frame);
}

export const ReceivePanel: React.FC = () => {
  const {t} = useI18n();
  const {receiverState, joinSession, submitReceiverPassword, resetReceive, deviceName, setDeviceName} =
    useTransfer();

  const [codeInput, setCodeInput] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [notifyState, setNotifyState] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [printToken, setPrintToken] = useState(() => {
    try { return localStorage.getItem('dropx-print-token') || ''; } catch { return ''; }
  });
  const [autoPrint, setAutoPrint] = useState(() => {
    try { return localStorage.getItem('dropx-auto-print') === 'true'; } catch { return false; }
  });
  const [printCopies, setPrintCopies] = useState(1);
  const [printColor, setPrintColor] = useState<'color' | 'monochrome'>('monochrome');
  const [printPaper, setPrintPaper] = useState('A4');
  const [printDuplex, setPrintDuplex] = useState(false);
  const [printStatus, setPrintStatus] = useState('');
  const submittedPrintIds = useRef(new Set<string>());

  useEffect(() => {
    try {
      localStorage.setItem('dropx-print-token', printToken);
      localStorage.setItem('dropx-auto-print', String(autoPrint));
    } catch {}
  }, [printToken, autoPrint]);

  useEffect(() => {
    if (!autoPrint || !printToken.trim() || !receiverState) return;
    const ready = receiverState.receivedFiles.filter((file) =>
      file.verified && file.downloadUrl &&
      (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) &&
      !submittedPrintIds.current.has(file.id)
    );
    for (const file of ready) {
      submittedPrintIds.current.add(file.id);
      void (async () => {
        try {
          const pdf = await (await fetch(file.downloadUrl!)).blob();
          const response = await fetch('http://127.0.0.1:17321/print', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${printToken.trim()}`,
              'Content-Type': 'application/pdf',
              'X-File-Name': encodeURIComponent(file.name),
              'X-Print-Copies': String(printCopies),
              'X-Print-Color': printColor,
              'X-Print-Paper': printPaper,
              'X-Print-Duplex': String(printDuplex),
            },
            body: pdf,
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Print submission failed.');
          setPrintStatus(`Submitted ${file.name} to the printer queue.`);
        } catch (error) {
          submittedPrintIds.current.delete(file.id);
          setPrintStatus(error instanceof Error ? error.message : 'Could not reach the local print agent.');
        }
      })();
    }
  }, [autoPrint, printToken, receiverState, printCopies, printColor, printPaper, printDuplex]);

  const handleConnectCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = extractSessionIdFromInput(codeInput);
    if (!cleaned) return;
    joinSession(cleaned);
  };

  const handleOpenLink = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractSessionIdFromInput(linkInput);
    if (!extracted) return;
    setCodeInput(extracted);
    joinSession(extracted);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput) return;
    submitReceiverPassword(passwordInput);
  };

  const enableNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setNotifyState(result);
  };

  return (
    <section
      aria-label={t.receive.panelTitle}
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-[#2563EB]">
            <Download className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              {t.receive.panelTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Connect directly via code, link, or QR
            </p>
          </div>
        </div>

        {notifyState !== 'unsupported' && notifyState !== 'granted' && (
          <button
            type="button"
            onClick={() => void enableNotifications()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
          >
            <Bell className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
            <span>Alerts</span>
          </button>
        )}
      </div>

      {!receiverState ? (
        <div className="mt-5 space-y-4">
          {/* Code Entry */}
          <form onSubmit={handleConnectCode} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                Sharing Code
              </label>
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder={t.receive.enterCodePlaceholder}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal focus:border-cyan-500 focus:outline-none dark:border-slate-700/90 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="submit"
                disabled={!codeInput.trim()}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#2563EB] cursor-pointer"
              >
                <Wifi className="h-4 w-4" />
                <span>{t.receive.connectSender}</span>
              </button>

              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
              >
                <QrCode className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                <span>{t.receive.scanQr}</span>
              </button>
            </div>
          </form>

          {/* Sharing Link Paste */}
          <form onSubmit={handleOpenLink} className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              {t.receive.openLinkPlaceholder}
            </label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://.../session/DX7K9M2P"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700/90 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
              </div>
              <button
                type="submit"
                disabled={!linkInput.trim()}
                className="min-h-[44px] shrink-0 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-500/50 disabled:opacity-45 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
              >
                {t.receive.openLinkBtn}
              </button>
            </div>
          </form>

          {/* Device Identity */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Receiver Device Label
            </label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              maxLength={48}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700/90 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
            />
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Password Challenge */}
          {receiverState.status === 'password-required' && (
            <form
              onSubmit={handlePasswordSubmit}
              className="space-y-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                <KeyRound className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
                <span>{t.receive.passwordPrompt}</span>
              </div>
              {receiverState.error && (
                <p className="text-xs text-red-600 dark:text-red-400">{receiverState.error}</p>
              )}
              <div className="flex gap-2">
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter session password"
                  autoFocus
                  className="min-h-[42px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-cyan-600 px-4 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  Unlock
                </button>
              </div>
            </form>
          )}

          {/* Waiting / Pending Approval */}
          {receiverState.status === 'pending-approval' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-[#0B1220]">
              <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                {t.receive.waitingApproval}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                Connected to {receiverState.senderDeviceName}. Ask the sender to click Approve on their screen.
              </p>
            </div>
          )}

          {receiverState.storageWarning && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{receiverState.storageWarning}</span>
            </div>
          )}

          {receiverState.error && receiverState.status !== 'password-required' && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{receiverState.error}</span>
            </div>
          )}

          {/* Windows DropX Print settings */}
          <div className="space-y-3 rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">DropX Print · Windows CSC</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">Verified PDFs can be sent to the paired Windows computer automatically.</p>
            </div>
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Local agent pairing token
              <input type="password" value={printToken} onChange={(e) => setPrintToken(e.target.value)} placeholder="Paste token from agent-token.txt" autoComplete="off"
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-slate-600 dark:text-slate-300">Copies
                <select value={printCopies} onChange={(e) => setPrintCopies(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-[#0B1220]">
                  {[1,2,3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300">Colour
                <select value={printColor} onChange={(e) => setPrintColor(e.target.value as 'color' | 'monochrome')} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-[#0B1220]">
                  <option value="monochrome">Black &amp; white</option><option value="color">Colour</option>
                </select>
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300">Paper
                <select value={printPaper} onChange={(e) => setPrintPaper(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-[#0B1220]">
                  <option>A4</option><option>A5</option><option>Letter</option><option>Legal</option>
                </select>
              </label>
              <label className="flex items-center gap-2 self-end pb-2 text-xs text-slate-600 dark:text-slate-300">
                <input type="checkbox" checked={printDuplex} onChange={(e) => setPrintDuplex(e.target.checked)} /> Double-sided
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={autoPrint} onChange={(e) => setAutoPrint(e.target.checked)} disabled={!printToken.trim()} /> Auto-print verified PDFs
            </label>
            {printStatus && <p role="status" className="text-xs text-cyan-700 dark:text-cyan-300">{printStatus}</p>}
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">Keep the Windows DropX Print Agent running. Only verified PDFs are sent. Do not enable this on a public/shared receiver unless the agent is paired with the correct CSC station.</p>
          </div>

          {/* Incoming / Received Files List */}
          {receiverState.files.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                Session Files ({receiverState.files.length}) · {formatBytes(receiverState.totalBytes)}
              </p>
              <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {receiverState.files.map((f) => {
                  const completed = receiverState.receivedFiles.find((r) => r.id === f.id);
                  return (
                    <li
                      key={f.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-[#0B1220]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FilePreviewThumb mimeType={f.type} fileName={f.name} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                            {f.relativePath || f.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                            <span className="font-mono tabular-nums">{formatBytes(f.size)}</span>
                            {completed && (
                              <>
                                <span aria-hidden="true">·</span>
                                {completed.verified ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-[#22C55E]">
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    {t.receive.verifiedSha} ({completed.sha256Actual.slice(0, 8)})
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                    {t.receive.integrityFailed}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {completed?.downloadUrl ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          {completed.verified &&
                            (completed.type === 'application/pdf' || completed.name.toLowerCase().endsWith('.pdf')) && (
                              <button
                                type="button"
                                onClick={() => openPdfPrintDialog(completed.downloadUrl!, completed.name)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 dark:bg-[#2563EB] cursor-pointer"
                                aria-label={`Print ${completed.name}`}
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>Print</span>
                              </button>
                            )}
                          <a
                            href={completed.downloadUrl}
                            download={completed.name}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 dark:bg-[#22C55E] dark:text-[#070B14]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Save</span>
                          </a>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-slate-400">
                          {receiverState.currentFileName === f.name ? 'Active' : 'Queued'}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={resetReceive}
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-medium text-slate-700 hover:border-cyan-500/40 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300 cursor-pointer"
          >
            Leave / Connect to Another Session
          </button>
        </div>
      )}

      <QRScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(detectedId) => {
          setCodeInput(detectedId);
          joinSession(detectedId);
        }}
      />
    </section>
  );
};
