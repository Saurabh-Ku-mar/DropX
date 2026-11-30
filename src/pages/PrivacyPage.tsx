import React from 'react';
import {ShieldCheck} from 'lucide-react';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Effective November 2026 · DROPX Peer-to-Peer File Sharing
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-sm leading-relaxed text-slate-600 dark:border-slate-800/90 dark:bg-[#101A2B] dark:text-[#94A3B8]">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            1. Zero Cloud File Storage
          </h2>
          <p>
            DROPX never uploads, stores, caches, or inspects your file contents on any cloud storage bucket or server disk. Transfers occur directly between the sender&apos;s browser and the receiver&apos;s browser via WebRTC DataChannels.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            2. Ephemeral Signaling Metadata
          </h2>
          <p>
            To establish a peer-to-peer WebRTC connection, our signaling server temporarily holds minimal in-memory session metadata: a randomly generated session ID, file names/sizes (for receiver display), optional salted scrypt password hashes, and WebRTC SDP/ICE handshake messages. All session state is purged immediately when the sender disconnects, revokes the link, or the session expires.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            3. Encryption & Password Protection
          </h2>
          <p>
            WebRTC DataChannels mandate DTLS 1.2+ transport encryption. When application-layer encryption is enabled, peers negotiate ephemeral ECDH P-256 keys directly over the DataChannel and encrypt file chunks with AES-256-GCM using the browser&apos;s Web Crypto API. Session passwords and encryption keys are never logged.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            4. Network & STUN/TURN Infrastructure
          </h2>
          <p>
            When connecting across different networks, STUN servers observe your public IP address and port solely to facilitate NAT traversal. If a direct P2P path is blocked by a strict firewall and a TURN relay is configured, encrypted WebRTC packets pass through the TURN relay without decryption keys.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            5. Local-Only Browser Storage
          </h2>
          <p>
            Preferences (theme, language, device label) and optional transfer history records (filename, size, timestamp, status—never file contents) are stored solely in your browser&apos;s localStorage. You can disable or clear history at any time.
          </p>
        </section>
      </div>
    </div>
  );
};
