import React, {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {AlertCircle, Check, Copy, IndianRupee, ShieldCheck} from 'lucide-react';
import {buildUpiPaymentUri, type PaymentStatus} from '../lib/cscApi';
import {useI18n} from '../lib/i18n';

interface UpiPaymentCardProps {
  upiId: string;
  payeeName: string;
  amount: number;
  tokenNumber: string;
  paymentStatus: PaymentStatus;
  onClaimPayment?: (paymentRef: string) => Promise<void>;
}

export const UpiPaymentCard: React.FC<UpiPaymentCardProps> = ({
  upiId,
  payeeName,
  amount,
  tokenNumber,
  paymentStatus,
  onClaimPayment,
}) => {
  const {t} = useI18n();
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [utrRef, setUtrRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const uri = upiId
    ? buildUpiPaymentUri({
        upiId,
        payeeName,
        amount,
        note: `DROPX CSC Print ${tokenNumber}`,
      })
    : '';

  useEffect(() => {
    if (!uri) {
      setQrUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(uri, {
      width: 220,
      margin: 2,
      color: {dark: '#070B14', light: '#FFFFFF'},
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [uri]);

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onClaimPayment) return;
    setSubmitting(true);
    try {
      await onClaimPayment(utrRef.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0B1220]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <IndianRupee className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            {t.print.upiTitle}
          </h4>
        </div>
        <span className="font-mono text-base font-bold text-cyan-600 dark:text-[#06B6D4] tabular-nums">
          ₹{amount.toFixed(2)}
        </span>
      </div>

      {paymentStatus === 'paid' ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Payment verified by CSC operator.</span>
        </div>
      ) : !upiId ? (
        <p className="mt-3 flex items-start gap-2 text-xs text-slate-600 dark:text-[#94A3B8]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>{t.print.upiNotConfigured}</span>
        </p>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={`UPI QR for ${tokenNumber}`}
              className="h-36 w-36 shrink-0 rounded-xl border border-slate-200 bg-white p-1.5"
            />
          ) : (
            <div className="h-36 w-36 shrink-0 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          )}

          <div className="w-full min-w-0 flex-1 space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-800 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200">
              <span className="truncate">{upiId}</span>
              <button
                type="button"
                onClick={() => void handleCopyUpi()}
                className="inline-flex shrink-0 items-center gap-1 text-cyan-600 hover:underline dark:text-[#06B6D4] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? t.send.copied : 'Copy'}</span>
              </button>
            </div>

            {onClaimPayment && paymentStatus !== 'pending_verification' && (
              <form onSubmit={handleClaim} className="space-y-2">
                <input
                  type="text"
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value)}
                  maxLength={40}
                  placeholder={t.print.upiRefPlaceholder}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] w-full rounded-xl bg-cyan-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  {t.print.upiClaimBtn}
                </button>
              </form>
            )}

            {paymentStatus === 'pending_verification' && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                Payment claimed — awaiting operator verification.
              </p>
            )}

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-[#94A3B8]">
              {t.print.upiVerifyNotice}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
