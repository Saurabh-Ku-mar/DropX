import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, BookOpen, Cpu, HardDrive, Lock, ShieldCheck, Wifi, Zap} from 'lucide-react';
import {HeroTransferGraphic} from '../components/HeroTransferGraphic';
import {ModeSelectorBanner} from '../components/ModeSelectorBanner';
import {ReceivePanel} from '../components/ReceivePanel';
import {SendPanel} from '../components/SendPanel';
import {TransferMonitor} from '../components/TransferMonitor';
import {BLOG_ARTICLES} from '../data/blogArticles';
import {useI18n} from '../lib/i18n';

const HOME_FAQS = [
  {
    q: 'Are my files uploaded to cloud storage when using DROPX?',
    a: 'No. DROPX establishes a direct WebRTC DataChannel between the sender and receiver browsers. Signaling servers handle only temporary session codes and handshake metadata—zero file contents touch server disk or cloud buckets.',
  },
  {
    q: 'Can I send 10GB+ files or uncompressed 4K videos?',
    a: 'Yes. DROPX streams files in 32–128 KB slices with backpressure control and writes incoming chunks directly to browser disk (OPFS) when supported, avoiding full-file memory crashes and preserving original quality.',
  },
  {
    q: 'Does DROPX work without mobile data?',
    a: 'When both devices share the same Wi-Fi network or mobile hotspot in Local Network Mode, file data flows directly over the local subnet. Cross-state or remote internet transfers consume sender upload and receiver download internet data.',
  },
  {
    q: 'Do I need to create an account or install an app?',
    a: 'No account is required. You can send and receive directly in Chrome, Firefox, Safari, or Edge, or install DROPX as a Progressive Web App (PWA) for quick access.',
  },
];

export const HomePage: React.FC = () => {
  const {localizePath, t} = useI18n();
  const featuredGuides = BLOG_ARTICLES.slice(0, 3);

  const scrollToDashboard = () => {
    document.getElementById('transfer-dashboard')?.scrollIntoView({behavior: 'smooth'});
  };

  return (
    <div className="space-y-16 py-8 sm:py-12">
      {/* HERO SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold tracking-wide text-cyan-600 dark:text-[#06B6D4]">
              DROPX · Share Directly. Stay Private.
            </p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl text-balance dark:text-[#F8FAFC]">
              {t.hero.heading}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-[#94A3B8]">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={scrollToDashboard}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <Link
                to={localizePath('/how-it-works')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              >
                <span>{t.hero.secondaryCta}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <span>No account required</span>
              <span aria-hidden="true">·</span>
              <span>No cloud file storage</span>
              <span aria-hidden="true">·</span>
              <span>SHA-256 verified chunks</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroTransferGraphic />
          </div>
        </div>
      </section>

      {/* MAIN TRANSFER DASHBOARD */}
      <section id="transfer-dashboard" className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <ModeSelectorBanner />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SendPanel />
          <ReceivePanel />
        </div>

        <TransferMonitor />
      </section>

      {/* CORE CAPABILITIES ARCHITECTURE */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Built for High-Speed Private Transfers
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-[#94A3B8]">
            Every layer of DROPX is engineered to keep file bytes strictly between sender and receiver browsers.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Zap className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                01. Direct WebRTC DataChannel
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                Bytes flow directly peer-to-peer over DTLS-encrypted SCTP channels with adaptive backpressure.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <HardDrive className="h-5 w-5 text-blue-600 dark:text-[#2563EB]" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                02. Multi-GB Streaming Architecture
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                Reads file slices incrementally and streams to OPFS disk storage so transfers stay gentle on device RAM.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-[#22C55E]" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                03. Incremental SHA-256 Verification
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                Computes streaming cryptographic hashes on both sides to verify every received file is byte-for-byte intact.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Lock className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                04. Optional App-Layer AES-256-GCM
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                Ephemeral ECDH P-256 key exchange encrypts each chunk before leaving the sender browser, plus password locks.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Wifi className="h-5 w-5 text-blue-600 dark:text-[#2563EB]" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                05. Local & Long-Distance Modes
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                Prefer direct LAN paths on the same Wi-Fi/hotspot or traverse state and national networks via STUN/TURN.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Cpu className="h-5 w-5 text-emerald-600 dark:text-[#22C55E]" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                06. Multi-Receiver Approval Queue
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                Approve or reject each joining device individually, set receiver caps, or issue one-time expiring links.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED GUIDES & INTERNAL LINKS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Peer-to-Peer File Sharing Guides
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
              Learn how to share large videos, transfer between Android and PC, and save mobile data.
            </p>
          </div>
          <Link
            to={localizePath('/blog')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4]"
          >
            <BookOpen className="h-4 w-4" />
            <span>Explore All 10 Guides</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {featuredGuides.map((guide) => (
            <Link
              key={guide.slug}
              to={localizePath(`/blog/${guide.slug}`)}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-cyan-500/40 dark:border-slate-800/90 dark:bg-[#101A2B]"
            >
              <div>
                <p className="text-xs font-medium text-cyan-600 dark:text-[#06B6D4]">
                  {guide.category} · {guide.readTime}
                </p>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {guide.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">{guide.excerpt}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-[#06B6D4]">
                Read Guide <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* CONCISE FAQ */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            Frequently Asked Questions
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {HOME_FAQS.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]"
              >
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {item.q}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
