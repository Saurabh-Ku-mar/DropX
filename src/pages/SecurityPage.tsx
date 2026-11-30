import React from 'react';
import {Link} from 'react-router-dom';
import {KeyRound, Lock, ShieldCheck, Server} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {useI18n} from '../lib/i18n';

export const SecurityPage: React.FC = () => {
  const {localizePath} = useI18n();

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'Security Information'}]} />

      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-[#06B6D4]">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Security Architecture
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            Defense-in-depth transport, application encryption, and session access controls.
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-sm leading-relaxed text-slate-600 dark:border-slate-800/90 dark:bg-[#101A2B] dark:text-[#94A3B8]">
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <span>1. Mandatory DTLS-SRTP + Optional AES-256-GCM</span>
          </h2>
          <p>
            Every WebRTC DataChannel enforces DTLS transport encryption between peers. When App-Layer Encryption is enabled, sender and receiver browsers perform an ephemeral ECDH P-256 key exchange inside the DataChannel, derive a 256-bit key via HKDF-SHA-256, and encrypt every binary file chunk with AES-256-GCM using a fresh 96-bit IV.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            <KeyRound className="h-5 w-5 text-cyan-500" />
            <span>2. Session Access Controls & Password Verification</span>
          </h2>
          <p>
            Sessions use cryptographically random 8-character IDs and a separate 48-character sender-only <code className="font-mono text-xs">hostToken</code> so third parties cannot spoof approvals or revoke sessions. Optional session passwords are salted and hashed with <code className="font-mono text-xs">scrypt</code> using constant-time comparison and brute-force attempt rate limiting.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            <Server className="h-5 w-5 text-blue-500" />
            <span>3. Honest Scope of Signaling & TURN Relay</span>
          </h2>
          <p>
            DROPX does not claim absolute anonymity. The signaling server observes your IP address and temporary session metadata during handshake, STUN servers observe public NAT mappings, and if a strict firewall requires an optional TURN relay, encrypted WebRTC packets pass through that relay without decryption keys.
          </p>
        </section>

        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <p>
            Found a security vulnerability? Report it responsibly via our{' '}
            <Link to={localizePath('/contact')} className="font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4]">
              Contact & Security Disclosure page
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
};
