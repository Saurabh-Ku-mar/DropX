import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, Globe, HardDrive, Lock, Server, Smartphone, Wifi} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {DiagnosticsCard} from '../components/DiagnosticsCard';

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'How It Works'}]} />
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          How DROPX Works
        </h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600 dark:text-[#94A3B8]">
          Technical transparency: how devices find each other, negotiate encrypted channels, stream multi-GB files, and verify integrity.
        </p>
      </div>

      {/* 5-Step Architecture */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <Server className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            01. Ephemeral WebSocket Signaling
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            When you click Start Transfer, DROPX registers a temporary session ID in memory on the signaling server. Only session metadata (file names, sizes, SDP offers, and ICE candidates) passes through signaling—file bytes never touch the server.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <Wifi className="h-5 w-5 text-blue-600 dark:text-[#2563EB]" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            02. ICE Path Selection (Local → STUN → TURN)
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            WebRTC prioritizes direct local host connections on the same Wi-Fi or hotspot first. For cross-state or international networks, STUN discovers public NAT mappings. Only when symmetric NATs or strict firewalls block direct P2P does an optional TURN relay forward encrypted packets.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <Lock className="h-5 w-5 text-emerald-600 dark:text-[#22C55E]" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            03. DTLS + Optional App-Layer AES-256-GCM
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            Every WebRTC DataChannel enforces DTLS transport encryption. When app-layer E2EE is enabled, both peers run an ephemeral ECDH P-256 key exchange directly over the DataChannel and encrypt every chunk with AES-256-GCM before transmission.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <HardDrive className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            04. Chunked Streaming & SHA-256 Verification
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            The sender reads 32–128 KB slices incrementally via File.slice() with DataChannel bufferedAmount backpressure. The receiver writes chunks into OPFS disk storage and computes an incremental SHA-256 digest to confirm byte-for-byte integrity.
          </p>
        </div>
      </section>

      {/* Honest Browser vs Native Android Wi-Fi Direct Note */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
        <div className="flex items-start gap-3">
          <Smartphone className="mt-1 h-5 w-5 shrink-0 text-cyan-600 dark:text-[#06B6D4]" />
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              Local Network Mode & Android Wi-Fi Direct Architecture
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
              In <strong>Local Network Mode</strong>, once peers complete initial signaling on a shared Wi-Fi router or mobile hotspot, WebRTC transfers file bytes directly across the local subnet (<code className="font-mono text-xs">typ host</code> candidates) without routing file data over the internet.
            </p>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
              <strong>Browser Platform Boundary:</strong> Standard web browsers cannot access Android&apos;s native <code className="font-mono text-xs">WifiP2pManager</code> (Wi-Fi Direct) or raw LAN mDNS broadcast sockets for zero-infrastructure offline discovery. For full offline Wi-Fi Direct and hotspot orchestration without a signaling server, DROPX is designed to pair with a future native Android Kotlin companion app exposing a local WebSocket signaling bridge and Wi-Fi Direct group owner sockets.
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              <Globe className="h-4 w-4 text-blue-500" />
              <span>
                Note: Long-Distance P2P transfers between different states or ISPs consume sender upload and receiver download internet data.
              </span>
            </div>
          </div>
        </div>
      </section>

      <DiagnosticsCard />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-[#0B1220]">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Ready to test a direct transfer?
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            Open Send Files on one device and Receive Files on another.
          </p>
        </div>
        <Link
          to="/send"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
        >
          <span>Start Sharing</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};
