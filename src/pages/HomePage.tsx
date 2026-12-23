import React from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Globe,
  HardDrive,
  Lock,
  Printer,
  ShieldCheck,
  Smartphone,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import {HeroTransferGraphic} from '../components/HeroTransferGraphic';
import {ModeSelectorBanner} from '../components/ModeSelectorBanner';
import {ReceivePanel} from '../components/ReceivePanel';
import {SendPanel} from '../components/SendPanel';
import {TransferMonitor} from '../components/TransferMonitor';
import {BLOG_ARTICLES} from '../data/blogArticles';
import {HOME_FAQS_EN, HOME_FAQS_HI} from '../data/seoRoutes';
import {useI18n} from '../lib/i18n';

export const HomePage: React.FC = () => {
  const {lang, localizePath, t} = useI18n();
  const isHi = lang === 'hi';
  const featuredGuides = BLOG_ARTICLES.slice(0, 3);
  const homeFaqs = isHi ? HOME_FAQS_HI : HOME_FAQS_EN;

  const scrollToDashboard = () => {
    document.getElementById('transfer-dashboard')?.scrollIntoView({behavior: 'smooth'});
  };

  return (
    <div className="space-y-16 py-8 sm:py-12">
      {/* HERO SECTION */}
      <section aria-label="DropX overview" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold tracking-wide text-cyan-600 dark:text-[#06B6D4]">
              DropX · Share Directly. Stay Private.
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
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <Link
                to={localizePath('/print')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-3 text-sm font-semibold text-cyan-700 transition-colors hover:bg-cyan-500/15 dark:text-[#06B6D4]"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>{t.hero.printCta}</span>
              </Link>

              <Link
                to={localizePath('/documents')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
              >
                <Wrench className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" aria-hidden="true" />
                <span>{t.hero.docToolsCta}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-500 dark:text-[#94A3B8]">
              <span>{isHi ? 'अकाउंट की ज़रूरत नहीं' : 'No account required'}</span>
              <span aria-hidden="true">·</span>
              <span>{isHi ? 'क्लाउड फ़ाइल स्टोरेज नहीं' : 'No cloud file storage'}</span>
              <span aria-hidden="true">·</span>
              <span>{isHi ? 'SHA-256 सत्यापित चंक' : 'SHA-256 verified chunks'}</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroTransferGraphic />
          </div>
        </div>
      </section>

      {/* MAIN TRANSFER DASHBOARD */}
      <section
        id="transfer-dashboard"
        aria-label={isHi ? 'फ़ाइल ट्रांसफर डैशबोर्ड' : 'File transfer dashboard'}
        className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8"
      >
        <ModeSelectorBanner />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SendPanel />
          <ReceivePanel />
        </div>

        <TransferMonitor />
      </section>

      {/* CSC LOCAL + ONLINE PLATFORM STRIP */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-card flex flex-col gap-5 rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-500/8 via-white/90 to-blue-500/8 p-6 sm:flex-row sm:items-center sm:justify-between dark:from-[#06B6D4]/10 dark:via-[#101A2B]/90 dark:to-[#2563EB]/10">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-600 dark:text-[#06B6D4]">
              {t.hero.cscBadge}
            </p>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
              {t.csc.hubTitle}
            </h2>
            <p className="max-w-2xl text-sm text-slate-600 dark:text-[#94A3B8]">
              {t.csc.hubSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to={localizePath('/csc')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-600 px-5 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
            >
              <span>{t.nav.cscHub}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to={localizePath('/operator')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200"
            >
              <span>{t.csc.openOperator}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES ARCHITECTURE */}
      <section aria-labelledby="capabilities-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <h2 id="capabilities-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {isHi ? 'तेज़ और निजी ट्रांसफर के लिए बनाया गया' : 'Built for High-Speed Private Transfers'}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-[#94A3B8]">
            {isHi
              ? 'DropX की हर परत आपकी फ़ाइलों को केवल प्रेषक और प्राप्तकर्ता के ब्राउज़र के बीच सुरक्षित रखती है।'
              : 'Every layer of DropX is engineered to keep file bytes strictly between sender and receiver browsers.'}
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Zap className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                01. Direct WebRTC DataChannel
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'फ़ाइलें DTLS-एन्क्रिप्टेड SCTP चैनल के माध्यम से सीधे पीयर-टू-पीयर बहती हैं।'
                  : 'Bytes flow directly peer-to-peer over DTLS-encrypted SCTP channels with adaptive backpressure.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <HardDrive className="h-5 w-5 text-blue-600 dark:text-[#2563EB]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                02. Multi-GB Streaming Architecture
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'फ़ाइलें छोटे चंक में पढ़ी जाती हैं और OPFS डिस्क पर सेव होती हैं, जिससे डिवाइस RAM सुरक्षित रहती है।'
                  : 'Reads file slices incrementally and streams to OPFS disk storage so transfers stay gentle on device RAM.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-[#22C55E]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                03. Incremental SHA-256 Verification
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'दोनों ओर स्ट्रीमिंग हैश जांच से सुनिश्चित होता है कि प्राप्त फ़ाइल 100% सटीक है।'
                  : 'Computes streaming cryptographic hashes on both sides to verify every received file is byte-for-byte intact.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Lock className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                04. Optional App-Layer AES-256-GCM
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'ECDH P-256 की-एक्सचेंज और पासवर्ड लॉक से अतिरिक्त सुरक्षा परत।'
                  : 'Ephemeral ECDH P-256 key exchange encrypts each chunk before leaving the sender browser, plus password locks.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Wifi className="h-5 w-5 text-blue-600 dark:text-[#2563EB]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                05. Local &amp; Online Transfer Modes
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'एक ही वाई-फाई पर तेज़ लोकल ट्रांसफर या इंटरनेट पर STUN/TURN से ऑनलाइन ट्रांसफर।'
                  : 'Prefer direct LAN paths on the same Wi-Fi/hotspot or traverse state and national networks via STUN/TURN.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <Cpu className="h-5 w-5 text-emerald-600 dark:text-[#22C55E]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                06. Multi-Receiver Approval Queue
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'प्रत्येक जुड़ने वाले डिवाइस को अलग से मंज़ूरी दें और अस्थायी लिंक बनाएं।'
                  : 'Approve or reject each joining device individually, set receiver caps, or issue one-time expiring links.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SEO-FRIENDLY PRODUCT GUIDE & HOW TO USE DROPX */}
      <section aria-labelledby="about-dropx-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="space-y-8 border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 id="about-dropx-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                {isHi ? 'DropX क्या है?' : 'What is DropX?'}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'DropX एक मुफ़्त और तेज़ ब्राउज़र-आधारित फ़ाइल शेयरिंग प्लेटफ़ॉर्म है जो फ़ोन, लैपटॉप और डेस्कटॉप कंप्यूटर के बीच बिना केबल और बिना क्लाउड स्टोरेज के सीधे फ़ाइलें भेजता है। आप DropX का उपयोग घर के वाई-फाई नेटवर्क पर वायरलेस फ़ाइल शेयरिंग के लिए या अलग-अलग शहरों से ऑनलाइन फ़ाइल ट्रांसफर के लिए कर सकते हैं।'
                  : 'DropX is a free, browser-based file sharing platform built to transfer files directly between phones, tablets, laptops, and desktop computers without cables or cloud storage uploads. Whether you need quick wireless file sharing on a home Wi-Fi network or long-distance online file transfer between separate networks, DropX opens straight in any modern browser.'}
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                {isHi ? 'DropX कैसे काम करता है?' : 'How does DropX work?'}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'जब आप फ़ाइल चुनते हैं, तो DropX एक अस्थायी 8-अक्षर का कोड और QR कोड बनाता है। जैसे ही दूसरा डिवाइस कोड डालता है या QR स्कैन करता है, दोनों ब्राउज़र एक सीधा WebRTC कनेक्शन स्थापित करते हैं और एन्क्रिप्टेड चंक में फ़ाइलें भेजते हैं।'
                  : 'When you choose files to send, DropX generates a temporary 8-character session code and QR code. Once the receiving device scans the QR code or enters the code, both browsers negotiate a direct WebRTC DataChannel via lightweight signaling and stream encrypted file chunks straight from sender to receiver.'}
              </p>
              <Link
                to={localizePath('/how-it-works')}
                className="inline-flex items-center gap-1 text-sm font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4]"
              >
                <span>{isHi ? 'तकनीकी प्रक्रिया विस्तार से देखें' : 'Read the full technical walkthrough'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Step-by-Step Transfer Guides */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <div className="flex items-center gap-2.5 text-cyan-600 dark:text-[#06B6D4]">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {isHi
                    ? 'फ़ोन से कंप्यूटर पर फ़ाइल कैसे भेजें'
                    : 'How to transfer files from phone to computer'}
                </h3>
              </div>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi ? (
                  <>
                    <li>अपने फ़ोन और PC दोनों के ब्राउज़र में DropX खोलें।</li>
                    <li>फ़ोन पर <strong>Send Files</strong> चुनें और फोटो, वीडियो या दस्तावेज़ जोड़ें।</li>
                    <li>PC पर <strong>Receive Files</strong> में 8-अक्षर का कोड डालें या QR लिंक खोलें।</li>
                    <li>कनेक्शन को मंज़ूरी दें और पूरी गुणवत्ता वाली फ़ाइल सीधे PC पर सेव करें।</li>
                  </>
                ) : (
                  <>
                    <li>Open DropX in the browser on both your phone and computer.</li>
                    <li>On your phone, select files in <strong>Send Files</strong> and start the session.</li>
                    <li>On your PC, open <strong>Receive Files</strong> and enter the 8-character code or link.</li>
                    <li>Approve the connection on your phone to stream original-quality files directly.</li>
                  </>
                )}
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <div className="flex items-center gap-2.5 text-blue-600 dark:text-[#2563EB]">
                <Zap className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {isHi
                    ? 'दो फ़ोन के बीच फ़ाइल कैसे भेजें'
                    : 'How to transfer files between two phones'}
                </h3>
              </div>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi ? (
                  <>
                    <li>यदि दोनों फ़ोन एक ही वाई-फाई या हॉटस्पॉट पर हैं तो <strong>Local Mode</strong> चुनें।</li>
                    <li>पहले फ़ोन से फ़ाइल चुनें और QR कोड दिखाएं।</li>
                    <li>दूसरे फ़ोन के कैमरे या DropX QR स्कैनर से कोड स्कैन करें।</li>
                    <li>दोनों टैब खुले रखें जब तक ट्रांसफर 100% और SHA-256 सत्यापित न हो जाए।</li>
                  </>
                ) : (
                  <>
                    <li>Switch to <strong>Local Mode</strong> if both phones share Wi-Fi or a hotspot, or keep <strong>Online Mode</strong> for separate networks.</li>
                    <li>Pick your photos, videos, or APKs on the sending phone to generate a QR code.</li>
                    <li>Scan the QR code with the receiving phone&apos;s camera or built-in DropX scanner.</li>
                    <li>Keep both browser tabs open until progress reaches 100% and SHA-256 verifies.</li>
                  </>
                )}
              </ol>
            </div>
          </div>

          {/* Local Mode vs Online Mode */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
              {isHi ? 'लोकल मोड बनाम ऑनलाइन मोड' : 'Local mode vs Online mode'}
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="flex items-center gap-2 text-cyan-600 dark:text-[#06B6D4]">
                  <Wifi className="h-4 w-4" aria-hidden="true" />
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {isHi ? 'लोकल नेटवर्क मोड (Wi-Fi / हॉटस्पॉट)' : 'Local Network Mode (Wi-Fi / Hotspot)'}
                  </h4>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                  {isHi
                    ? 'एक ही राउटर या मोबाइल हॉटस्पॉट से जुड़े डिवाइसों के लिए सर्वोत्तम। फ़ाइल डेटा सीधे लोकल LAN से जाता है जिससे मोबाइल डेटा खर्च नहीं होता और गति तेज़ मिलती है।'
                    : 'Best when both devices are connected to the same Wi-Fi router or personal hotspot. File payloads travel over your local subnet, avoiding cellular mobile data usage and offering low-latency speeds.'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1220]">
                <div className="flex items-center gap-2 text-blue-600 dark:text-[#2563EB]">
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {isHi ? 'ऑनलाइन मोड (लॉन्ग-डिस्टेंस P2P)' : 'Online Mode (Long-Distance P2P)'}
                  </h4>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                  {isHi
                    ? 'अलग-अलग शहरों, घरों या मोबाइल नेटवर्क के बीच फ़ाइल भेजने के लिए। STUN और वैकल्पिक TURN के माध्यम से इंटरनेट द्वारा सुरक्षित ट्रांसफर।'
                    : 'Best when sender and receiver are on different broadband or 4G/5G networks across cities. Uses STUN NAT traversal and optional encrypted TURN fallback over the internet.'}
                </p>
              </div>
            </div>
          </div>

          {/* Is DropX free? & Is DropX secure? */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                {isHi ? 'क्या DropX मुफ़्त है?' : 'Is DropX free?'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'हाँ। DropX फ़ाइल ट्रांसफर, QR शेयरिंग और ब्राउज़र PDF टूल्स पूरी तरह मुफ़्त हैं। इसमें किसी लॉगिन, पेड प्लान या क्लाउड स्टोरेज शुल्क की आवश्यकता नहीं है।'
                  : 'Yes. DropX file transfer, QR code sharing, and browser-based PDF tools are completely free to use with no account registration, no paid subscription wall, and no cloud upload quota.'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/90 dark:bg-[#101A2B]">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                {isHi ? 'क्या DropX सुरक्षित है?' : 'Is DropX secure?'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                {isHi
                  ? 'हाँ। हर WebRTC ट्रांसफर DTLS से एन्क्रिप्टेड रहता है। संवेदनशील फ़ाइलों के लिए आप वैकल्पिक AES-256-GCM एन्क्रिप्शन, सेशन पासवर्ड और प्रेषक अनुमोदन चालू कर सकते हैं।'
                  : 'Yes. Every WebRTC DataChannel is encrypted in transit with DTLS. For sensitive documents, you can also enable optional ECDH P-256 + AES-256-GCM encryption, session passwords, and sender approval controls.'}
              </p>
              <Link
                to={localizePath('/security')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4]"
              >
                <span>{isHi ? 'सुरक्षा विवरण पढ़ें' : 'Explore DropX security architecture'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
          {/* Explore DropX Public Pages */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-[#0B1220]">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              {isHi ? 'DropX की प्रमुख सुविधाएं एक्सप्लोर करें' : 'Explore DropX Workflows'}
            </h3>
            <nav
              aria-label={isHi ? 'DropX प्रमुख पेज' : 'DropX feature pages'}
              className="mt-3.5 flex flex-wrap gap-2.5"
            >
              {[
                {to: '/file-sharing', label: isHi ? 'मुफ़्त फ़ाइल शेयरिंग' : 'Free File Sharing'},
                {to: '/qr-file-transfer', label: isHi ? 'QR कोड ट्रांसफर' : 'QR File Transfer'},
                {to: '/local-wifi-file-transfer', label: isHi ? 'लोकल वाई-फाई ट्रांसफर' : 'Local Wi-Fi Transfer'},
                {to: '/csc-printing', label: isHi ? 'CSC दस्तावेज़ प्रिंटिंग' : 'CSC Printing'},
                {to: '/pdf-tools', label: isHi ? 'ब्राउज़र PDF टूल्स' : 'PDF Tools'},
                {to: '/how-it-works', label: isHi ? 'यह कैसे काम करता है' : 'How It Works'},
              ].map((item) => (
                <Link
                  key={item.to}
                  to={localizePath(item.to)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-cyan-500/50 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-200 dark:hover:text-[#06B6D4]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      {/* FEATURED GUIDES & INTERNAL LINKS */}
      <section aria-labelledby="guides-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <div>
            <h2 id="guides-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              {isHi ? 'पीयर-टू-पीयर फ़ाइल शेयरिंग गाइड' : 'Peer-to-Peer File Sharing Guides'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
              {isHi
                ? 'बड़े वीडियो भेजने, Android से PC ट्रांसफर और मोबाइल डेटा बचाने के तरीके जानें।'
                : 'Learn how to share large videos, transfer between Android and PC, and save mobile data.'}
            </p>
          </div>
          <Link
            to={localizePath('/blog')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-600 hover:underline dark:text-[#06B6D4]"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>{isHi ? 'सभी 10 गाइड देखें' : 'Explore All 10 Guides'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
                {isHi ? 'गाइड पढ़ें' : 'Read Guide'} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* EXPANDED FAQ (Synced with FAQPage JSON-LD) */}
      <section aria-labelledby="faq-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="border-t border-slate-200 pt-12 dark:border-slate-800/80">
          <h2 id="faq-heading" className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {isHi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQ)' : 'Frequently Asked Questions'}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {homeFaqs.map((item) => (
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
