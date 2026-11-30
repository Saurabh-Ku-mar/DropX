import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {Check, Copy, RefreshCw, Share2, Trash2, Lock} from 'lucide-react';
import {useI18n} from '../lib/i18n';

interface QRCodeCardProps {
  sessionId: string;
  shareUrl: string;
  expiresAt: number;
  hasPassword: boolean;
  e2eeEnabled: boolean;
  onRegenerate: () => void;
  onRevoke: () => void;
}

export const QRCodeCard: React.FC<QRCodeCardProps> = ({
  sessionId,
  shareUrl,
  expiresAt,
  hasPassword,
  e2eeEnabled,
  onRegenerate,
  onRevoke,
}) => {
  const {t} = useI18n();
  const [qrSvgDataUrl, setQrSvgDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [remainingText, setRemainingText] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#070B14',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrSvgDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [shareUrl]);

  useEffect(() => {
    const updateTimer = () => {
      const diff = Math.max(0, expiresAt - Date.now());
      const mins = Math.floor(diff / 60_000);
      const secs = Math.floor((diff % 60_000) / 1000);
      setRemainingText(`${mins}m ${String(secs).padStart(2, '0')}s`);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'DROPX File Transfer',
          text: `Receive files directly via DROPX. Code: ${sessionId}`,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0B1220]">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs dark:border-slate-700">
          {qrSvgDataUrl ? (
            <img
              src={qrSvgDataUrl}
              alt={`QR code for session ${sessionId}`}
              className="h-40 w-40 sm:h-44 sm:w-44"
            />
          ) : (
            <div className="h-40 w-40 animate-pulse rounded-lg bg-slate-200 sm:h-44 sm:w-44" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              Sharing Code · Expires in <span className="font-mono tabular-nums">{remainingText}</span>
            </p>
            <div className="mt-1 flex items-center justify-center gap-2 sm:justify-start">
              <span className="font-mono text-2xl font-bold tracking-widest text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {sessionId}
              </span>
              {hasPassword && (
                <span title="Password protected" className="text-cyan-600 dark:text-[#06B6D4]">
                  <Lock className="h-4 w-4" />
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              {e2eeEnabled
                ? 'Transport DTLS + App-layer AES-256-GCM active'
                : 'WebRTC DTLS transport encryption active'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-700 truncate dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-300">
            {shareUrl}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t.send.copied : t.send.copyLink}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{t.send.share}</span>
            </button>

            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
              title={t.send.regenerateQr}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.send.regenerateQr}</span>
            </button>

            <button
              type="button"
              onClick={onRevoke}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/20 dark:text-red-400 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.send.revokeLink}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
