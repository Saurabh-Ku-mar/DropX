import React from 'react';
import {FileText} from 'lucide-react';

export const TermsPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-[#2563EB]">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Terms of Service
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            DROPX Peer-to-Peer File Sharing Platform
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-sm leading-relaxed text-slate-600 dark:border-slate-800/90 dark:bg-[#101A2B] dark:text-[#94A3B8]">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            1. Direct Peer-to-Peer Responsibility
          </h2>
          <p>
            DROPX provides peer-to-peer signaling software enabling users to transfer files directly between devices. Users are solely responsible for the legality, copyright compliance, and security of files they choose to transmit or accept.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            2. No Persistent Hosting or Recovery
          </h2>
          <p>
            Because DROPX does not store files on servers, closing the sender&apos;s browser tab or revoking a session immediately terminates active availability. DROPX cannot recover lost, interrupted, or expired transfers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            3. Acceptable Use & Rate Limits
          </h2>
          <p>
            Automated abuse, denial-of-service attempts against the signaling server, or distribution of malware is strictly prohibited. Signaling connections are rate-limited to protect service availability for all peers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            4. Warranty Disclaimer
          </h2>
          <p>
            DROPX is provided &quot;as is&quot; without warranties of uninterrupted connectivity across every carrier firewall or symmetric NAT. Always verify critical transfers using the built-in SHA-256 verification status.
          </p>
        </section>
      </div>
    </div>
  );
};
