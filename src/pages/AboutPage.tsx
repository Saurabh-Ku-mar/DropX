import React from 'react';
import {CheckSquare, Server, Shield} from 'lucide-react';

const TEST_CHECKLIST = [
  '1. Android to Android transfer',
  '2. Android to Windows transfer',
  '3. Windows to Android transfer',
  '4. Same Wi-Fi network (Direct Host ICE)',
  '5. Mobile hotspot direct connection',
  '6. Different ISPs (STUN NAT traversal)',
  '7. Different Indian states (cross-region transfer)',
  '8. Direct WebRTC connection verification via stats',
  '9. TURN relay fallback under symmetric NAT',
  '10. Multi-GB large file streaming (low RAM)',
  '11. Multiple files & folder upload preservation',
  '12. Interrupted connection detection & recovery',
  '13. Byte-for-byte SHA-256 integrity verification',
  '14. Expired / revoked session rejection',
  '15. Unauthorized receiver / bad password rejection',
  '16. Mobile viewport responsiveness (zero overflow)',
];

export const AboutPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          About DROPX
        </h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600 dark:text-[#94A3B8]">
          DROPX — Share Directly. Stay Private. Founded by Saurabh Kumar as a free, open-architecture alternative to cloud file lockers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <Shield className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            Privacy-First Design Philosophy
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            Traditional file-sharing sites force your private documents, videos, and backups onto third-party cloud buckets before the recipient even opens the link. DROPX eliminates the middleman storage layer entirely.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
          <Server className="h-5 w-5 text-blue-600 dark:text-[#2563EB]" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            Infrastructure Cost & Bandwidth Model
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            Because file payloads move directly peer-to-peer, the signaling server handles only lightweight JSON handshakes (~2 KB per session). Direct STUN transfers incur zero server bandwidth cost. Bandwidth costs only apply if you self-host an optional TURN relay for strict enterprise/carrier symmetric NATs.
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
        <div className="flex items-center gap-2.5">
          <CheckSquare className="h-5 w-5 text-emerald-600 dark:text-[#22C55E]" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            Cross-Device & Cross-Network Verification Matrix
          </h2>
        </div>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
          Use two physical devices across local Wi-Fi, hotspots, and separate ISPs to validate every scenario end-to-end:
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TEST_CHECKLIST.map((item) => (
            <div
              key={item}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-300"
            >
              {item}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
