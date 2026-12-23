import React, {useEffect, useState} from 'react';
import {motion} from 'motion/react';
import QRCode from 'qrcode';
import {Check, Copy, Download, QrCode, Wifi} from 'lucide-react';
import {useI18n} from '../lib/i18n';

interface LocalQrBannerProps {
  targetUrl: string;
  label?: string;
}

export const LocalQrBanner: React.FC<LocalQrBannerProps> = ({targetUrl, label}) => {
  const {t} = useI18n();
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!targetUrl) return;
    let active = true;
    QRCode.toDataURL(targetUrl, {
      width: 260,
      margin: 2,
      color: {dark: '#070B14', light: '#FFFFFF'},
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [targetUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownload = () => {
    if (!qrUrl) return;
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = 'DROPX-CSC-WiFi-QR.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <motion.div
      initial={{opacity: 0, y: 12}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.35}}
      className="glass-card rounded-2xl border border-cyan-500/30 bg-white/90 p-5 sm:p-6 dark:border-[#06B6D4]/30 dark:bg-[#101A2B]/90"
    >
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700">
          {qrUrl ? (
            <motion.img
              key={qrUrl}
              initial={{scale: 0.9, opacity: 0}}
              animate={{scale: 1, opacity: 1}}
              src={qrUrl}
              alt="Local CSC Wi-Fi QR Code"
              className="h-44 w-44"
            />
          ) : (
            <div className="flex h-44 w-44 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
              <QrCode className="h-10 w-10" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-[#06B6D4]">
            <Wifi className="h-4 w-4" />
            <span>{label || t.csc.localQrTitle}</span>
          </div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            {t.csc.localQrTitle}
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            {t.csc.localQrDesc}
          </p>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 truncate dark:border-slate-800 dark:bg-[#0B1220] dark:text-cyan-200">
            {targetUrl}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t.send.copied : t.send.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PNG</span>
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
