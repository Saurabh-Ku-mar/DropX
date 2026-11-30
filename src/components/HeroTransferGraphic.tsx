import React from 'react';
import {Laptop, Lock, ShieldCheck, Smartphone, Wifi} from 'lucide-react';

export const HeroTransferGraphic: React.FC = () => {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm dark:border-slate-800/90 dark:bg-[#0B1220]/90">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
        <span>WebRTC DataChannel · DTLS 1.2 + Optional AES-256-GCM</span>
        <span className="font-mono text-cyan-600 dark:text-[#06B6D4]">Zero Cloud Storage</span>
      </div>

      {/* Direct Peer Diagram */}
      <div className="mt-6 flex flex-col items-center justify-between gap-6 sm:flex-row sm:gap-4">
        {/* Sender Node */}
        <div className="flex w-full flex-col items-center rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-center sm:w-40 dark:border-slate-800 dark:bg-[#101A2B]">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
            <Laptop className="h-5 w-5" />
          </div>
          <p className="mt-2.5 font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Sender Device
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">Chunked File Read</p>
        </div>

        {/* Encrypted Direct Stream */}
        <div className="relative flex flex-1 flex-col items-center justify-center py-2">
          <div className="relative flex w-full max-w-[240px] items-center justify-center">
            <div className="h-0.5 w-full bg-gradient-to-r from-cyan-500/30 via-blue-500/50 to-cyan-500/30" />
            <div className="animate-packet absolute left-0 h-2 w-5 rounded-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.7)]" />
            <div className="animate-packet-delayed absolute left-0 h-2 w-4 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(37,99,235,0.7)]" />
            <div className="relative z-10 flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-white px-2.5 py-1 text-xs font-medium text-cyan-700 shadow-xs dark:bg-[#070B14] dark:text-[#06B6D4]">
              <Lock className="h-3.5 w-3.5" />
              <span>Direct P2P</span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              SHA-256 Verified
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Wifi className="h-3.5 w-3.5 text-cyan-500" />
              Direct / NAT
            </span>
          </div>
        </div>

        {/* Receiver Node */}
        <div className="flex w-full flex-col items-center rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-center sm:w-40 dark:border-slate-800 dark:bg-[#101A2B]">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-[#2563EB]">
            <Smartphone className="h-5 w-5" />
          </div>
          <p className="mt-2.5 font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Receiver Device
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">Direct Disk Stream</p>
        </div>
      </div>

      {/* Signaling separation note */}
      <div className="mt-5 flex items-center justify-between border-t border-slate-200/80 pt-3.5 text-xs text-slate-500 dark:border-slate-800/80 dark:text-[#94A3B8]">
        <span>Signaling server relays handshake metadata only</span>
        <span className="font-mono text-slate-700 dark:text-slate-300">0 Bytes Stored</span>
      </div>
    </div>
  );
};
