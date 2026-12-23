import type {FaqEntry} from './seoRoutes.ts';

export type LandingSlug =
  | 'file-sharing'
  | 'qr-file-transfer'
  | 'local-wifi-file-transfer'
  | 'csc-printing'
  | 'pdf-tools';

export interface LandingLocaleContent {
  eyebrow: string;
  h1: string;
  intro: string;
  primaryCta: string;
  secondaryCta: string;
  stepsHeading: string;
  steps: {title: string; body: string}[];
  highlightsHeading: string;
  highlights: {title: string; body: string}[];
  availabilityHeading: string;
  availableNow: string[];
  plannedOrLimits: string[];
  faqHeading: string;
  faqs: FaqEntry[];
  relatedHeading: string;
}

export interface LandingPageData {
  slug: LandingSlug;
  path: string;
  primaryTo: string;
  secondaryTo: string;
  illustrationSrc: string;
  illustrationAltEn: string;
  illustrationAltHi: string;
  relatedPaths: {path: string; labelEn: string; labelHi: string}[];
  en: LandingLocaleContent;
  hi: LandingLocaleContent;
}

export const SEO_LANDING_PAGES: Record<LandingSlug, LandingPageData> = {
  'file-sharing': {
    slug: 'file-sharing',
    path: '/file-sharing',
    primaryTo: '/send',
    secondaryTo: '/receive',
    illustrationSrc: '/og-dropx.jpg',
    illustrationAltEn: 'DropX browser-to-browser encrypted peer-to-peer file sharing diagram',
    illustrationAltHi: 'DropX ब्राउज़र से ब्राउज़र एन्क्रिप्टेड पीयर-टू-पीयर फ़ाइल शेयरिंग आरेख',
    relatedPaths: [
      {path: '/qr-file-transfer', labelEn: 'QR Code File Transfer', labelHi: 'QR कोड फ़ाइल ट्रांसफर'},
      {path: '/local-wifi-file-transfer', labelEn: 'Local Wi-Fi Transfer', labelHi: 'लोकल वाई-फाई ट्रांसफर'},
      {path: '/how-it-works', labelEn: 'How DropX Works', labelHi: 'DropX कैसे काम करता है'},
      {path: '/security', labelEn: 'Security Architecture', labelHi: 'सुरक्षा संरचना'},
    ],
    en: {
      eyebrow: 'Free Online File Sharing',
      h1: 'Browser-to-Browser File Sharing Without Cloud Uploads',
      intro:
        'DropX sends files directly between phones, tablets, laptops, and desktops using WebRTC DataChannels. Because file bytes stream peer-to-peer, there is no cloud storage queue, no account signup, and no re-encoding of photos or videos.',
      primaryCta: 'Start Sending Files',
      secondaryCta: 'Receive With a Code',
      stepsHeading: 'How Free Online File Sharing Works',
      steps: [
        {title: '1. Select your files', body: 'Open Send Files on your device and pick documents, photos, archives, or large videos.'},
        {title: '2. Share the code or QR', body: 'DropX creates a temporary 8-character code, shareable link, and QR code.'},
        {title: '3. Approve & stream directly', body: 'When your recipient joins, approve the connection and watch encrypted chunks stream directly.'},
        {title: '4. Verify with SHA-256', body: 'Both browsers compute streaming SHA-256 checksums to confirm every byte arrived intact.'},
      ],
      highlightsHeading: 'Built for Speed, Privacy, and Large Files',
      highlights: [
        {title: 'Zero cloud file storage', body: 'Signaling servers relay temporary session metadata only—file contents never touch server disks.'},
        {title: 'Multi-GB streaming', body: 'Files are read in 32–128 KB slices with backpressure control and written to OPFS disk storage when supported.'},
        {title: 'DTLS + optional AES-256-GCM', body: 'WebRTC encrypts transport automatically; enable optional ECDH P-256 + AES-256-GCM and session passwords.'},
        {title: 'No account required', body: 'Works directly in Chrome, Edge, Firefox, and Safari on Android, iOS, Windows, macOS, and Linux.'},
      ],
      availabilityHeading: 'Current Status & Limitations',
      availableNow: [
        'Direct WebRTC DataChannel transfers (single and multiple files)',
        'Optional AES-256-GCM application-layer encryption & scrypt password protection',
        'Sender approval queue, receiver limit controls, and expiring one-time links',
        'Streaming SHA-256 integrity verification and OPFS large-file saving on Chromium',
      ],
      plannedOrLimits: [
        'Both sender and receiver browser tabs must remain open until the transfer finishes (no cloud holding box).',
        'Cross-network transfers consume sender upload and receiver download internet data.',
      ],
      faqHeading: 'File Sharing FAQs',
      faqs: [
        {
          q: 'Is DropX file sharing free with no account?',
          a: 'Yes. You can send and receive files directly in your browser without signing up or paying for cloud storage.',
        },
        {
          q: 'Does DropX limit file size to 2 GB?',
          a: 'No artificial server storage cap exists. Practical size limits depend on the receiving device’s free disk space and browser/network stability.',
        },
        {
          q: 'What happens if the sender closes the tab mid-transfer?',
          a: 'Because DropX does not store files on a server, closing the sender tab stops the active peer-to-peer stream immediately.',
        },
      ],
      relatedHeading: 'Explore More DropX Features',
    },
    hi: {
      eyebrow: 'मुफ़्त ऑनलाइन फ़ाइल शेयरिंग',
      h1: 'बिना क्लाउड अपलोड के ब्राउज़र से ब्राउज़र फ़ाइल शेयरिंग',
      intro:
        'DropX WebRTC DataChannel का उपयोग करके फ़ोन, टैबलेट, लैपटॉप और कंप्यूटर के बीच सीधे फ़ाइलें भेजता है। कोई क्लाउड स्टोरेज, कोई अकाउंट और फोटो/वीडियो का कोई कम्प्रेशन नहीं।',
      primaryCta: 'फ़ाइल भेजना शुरू करें',
      secondaryCta: 'कोड से फ़ाइल प्राप्त करें',
      stepsHeading: 'ऑनलाइन फ़ाइल शेयरिंग कैसे काम करती है',
      steps: [
        {title: '1. फ़ाइलें चुनें', body: 'अपने डिवाइस पर Send Files खोलें और दस्तावेज़, फोटो या बड़े वीडियो चुनें।'},
        {title: '2. कोड या QR शेयर करें', body: 'DropX एक अस्थायी 8-अक्षर का कोड, लिंक और QR कोड बनाता है।'},
        {title: '3. मंज़ूरी दें और सीधे भेजें', body: 'प्राप्तकर्ता के जुड़ते ही उसे मंज़ूरी दें और सीधा एन्क्रिप्टेड ट्रांसफर देखें।'},
        {title: '4. SHA-256 सत्यापन', body: 'दोनों ब्राउज़र स्ट्रीमिंग हैश से पुष्टि करते हैं कि पूरी फ़ाइल सही पहुँची।'},
      ],
      highlightsHeading: 'तेज़ी, गोपनीयता और बड़ी फ़ाइलों के लिए निर्मित',
      highlights: [
        {title: 'शून्य क्लाउड फ़ाइल स्टोरेज', body: 'सिग्नलिंग सर्वर केवल अस्थायी मेटाडेटा संभालता है—फ़ाइलें सर्वर पर सेव नहीं होतीं।'},
        {title: 'मल्टी-GB स्ट्रीमिंग', body: 'फ़ाइलें 32–128 KB चंक में पढ़ी जाती हैं और समर्थित ब्राउज़रों में सीधे OPFS डिस्क पर सेव होती हैं।'},
        {title: 'DTLS + वैकल्पिक AES-256-GCM', body: 'WebRTC स्वतः एन्क्रिप्टेड रहता है; आप अतिरिक्त पासवर्ड और AES-256-GCM भी चालू कर सकते हैं।'},
        {title: 'अकाउंट की ज़रूरत नहीं', body: 'Android, iOS, Windows, macOS और Linux पर आधुनिक ब्राउज़रों में सीधे काम करता है।'},
      ],
      availabilityHeading: 'उपलब्ध सुविधाएं और सीमाएं',
      availableNow: [
        'सीधे WebRTC DataChannel से एकल या अनेक फ़ाइलों का ट्रांसफर',
        'वैकल्पिक AES-256-GCM एन्क्रिप्शन और पासवर्ड सुरक्षा',
        'प्रेषक अनुमोदन कतार और अस्थायी एक-बार के लिंक',
        'स्ट्रीमिंग SHA-256 अखंडता सत्यापन',
      ],
      plannedOrLimits: [
        'ट्रांसफर पूरा होने तक प्रेषक और प्राप्तकर्ता दोनों के ब्राउज़र टैब खुले रहने चाहिए।',
        'अलग-अलग इंटरनेट नेटवर्क के बीच ट्रांसफर में अपलोड/डाउनलोड डेटा खर्च होता है।',
      ],
      faqHeading: 'फ़ाइल शेयरिंग से जुड़े प्रश्न',
      faqs: [
        {
          q: 'क्या DropX फ़ाइल शेयरिंग पूरी तरह मुफ़्त है?',
          a: 'हाँ। बिना किसी अकाउंट या सब्सक्रिप्शन के सीधे ब्राउज़र से फ़ाइलें भेजें और प्राप्त करें।',
        },
        {
          q: 'क्या 2 GB से बड़ी फ़ाइलें भेज सकते हैं?',
          a: 'DropX सर्वर पर कोई कृत्रिम साइज सीमा नहीं है; सीमा केवल रिसीविंग डिवाइस के खाली स्टोरेज पर निर्भर करती है।',
        },
        {
          q: 'ट्रांसफर के बीच टैब बंद होने पर क्या होगा?',
          a: 'क्लाउड स्टोरेज न होने के कारण प्रेषक टैब बंद करते ही ट्रांसफर रुक जाता है।',
        },
      ],
      relatedHeading: 'DropX की अन्य सुविधाएं देखें',
    },
  },

  'qr-file-transfer': {
    slug: 'qr-file-transfer',
    path: '/qr-file-transfer',
    primaryTo: '/send',
    secondaryTo: '/receive',
    illustrationSrc: '/og-dropx.jpg',
    illustrationAltEn: 'DropX QR code document transfer between smartphone and desktop browser',
    illustrationAltHi: 'स्मार्टफ़ोन और डेस्कटॉप ब्राउज़र के बीच DropX QR कोड दस्तावेज़ ट्रांसफर',
    relatedPaths: [
      {path: '/file-sharing', labelEn: 'Online File Sharing', labelHi: 'ऑनलाइन फ़ाइल शेयरिंग'},
      {path: '/local-wifi-file-transfer', labelEn: 'Local Wi-Fi Transfer', labelHi: 'लोकल वाई-फाई ट्रांसफर'},
      {path: '/csc-printing', labelEn: 'CSC Document Printing', labelHi: 'CSC दस्तावेज़ प्रिंटिंग'},
      {path: '/blog/how-to-share-files-using-qr-code', labelEn: 'QR Transfer Guide', labelHi: 'QR ट्रांसफर गाइड'},
    ],
    en: {
      eyebrow: 'QR Code File Transfer',
      h1: 'Transfer Documents Instantly Using a QR Code',
      intro:
        'Skip typing long links or signing into messaging apps on shared computers. DropX creates a temporary QR code for every transfer session so any smartphone camera—or desktop webcam/screenshot scanner—connects straight to the sender.',
      primaryCta: 'Generate Transfer QR',
      secondaryCta: 'Open QR Scanner',
      stepsHeading: 'Send Phone-to-PC or PC-to-Phone via QR',
      steps: [
        {title: '1. Pick documents or photos', body: 'Choose one or more files in the DropX Send panel on either device.'},
        {title: '2. Display the session QR', body: 'A dynamic QR code holds only the temporary session URL—never your file data or password.'},
        {title: '3. Scan to join immediately', body: 'Use your phone’s native Camera app or DropX’s built-in QR scanner (camera or uploaded image).'},
        {title: '4. Approve & download', body: 'Confirm the joining device on screen and save the original files with SHA-256 verification.'},
      ],
      highlightsHeading: 'Why QR Transfer Beats Email & Chat Apps',
      highlights: [
        {title: 'No account exposure', body: 'Never log into personal email or WhatsApp Web on a cyber café or office PC.'},
        {title: 'Revocable session URLs', body: 'Close the tab, expire the link, or rotate the session code whenever you finish.'},
        {title: 'Built-in image QR decoder', body: 'Desktops without webcams can upload or paste a QR screenshot directly in Receive Files.'},
        {title: 'Works for CSC counters', body: 'Print shops and CSC centres can display a persistent local Wi-Fi QR code for walk-in customers.'},
      ],
      availabilityHeading: 'Current Status & Limitations',
      availableNow: [
        'Instant dynamic QR generation for every P2P session',
        'Built-in camera QR scanner and QR screenshot upload decoder (jsQR)',
        'Local Wi-Fi QR onboarding banner for CSC operator workstations',
      ],
      plannedOrLimits: [
        'Camera scanning requires HTTPS (or localhost) and browser camera permission.',
        'QR codes expire automatically when the sender closes the session tab.',
      ],
      faqHeading: 'QR File Transfer FAQs',
      faqs: [
        {
          q: 'Is my actual file stored inside the QR code?',
          a: 'No. The QR code only encodes a short temporary session URL. File bytes transfer directly between browsers once connected.',
        },
        {
          q: 'Can I scan a DropX QR code with a laptop that has no camera?',
          a: 'Yes. Open Receive Files and upload a screenshot or image of the QR code, or paste the 8-character session code.',
        },
        {
          q: 'Do I need to install a separate QR scanner app?',
          a: 'No. Modern Android and iPhone cameras open DropX session URLs natively, and DropX includes its own browser scanner.',
        },
      ],
      relatedHeading: 'Explore More DropX Features',
    },
    hi: {
      eyebrow: 'QR कोड फ़ाइल ट्रांसफर',
      h1: 'QR कोड स्कैन करके तुरंत दस्तावेज़ ट्रांसफर करें',
      intro:
        'लंबे लिंक टाइप करने या साझा कंप्यूटर पर चैट ऐप में लॉगिन करने की ज़रूरत नहीं। DropX हर सेशन के लिए एक अस्थायी QR कोड बनाता है जिससे फ़ोन और PC तुरंत जुड़ जाते हैं।',
      primaryCta: 'ट्रांसफर QR बनाएं',
      secondaryCta: 'QR स्कैनर खोलें',
      stepsHeading: 'QR से फ़ोन-टू-PC या PC-टू-फ़ोन ट्रांसफर',
      steps: [
        {title: '1. दस्तावेज़ या फोटो चुनें', body: 'किसी भी डिवाइस पर DropX Send पैनल में फ़ाइलें चुनें।'},
        {title: '2. सेशन QR कोड दिखाएं', body: 'QR कोड में केवल अस्थायी सेशन URL होता है—फ़ाइल डेटा या पासवर्ड नहीं।'},
        {title: '3. स्कैन करके जुड़ें', body: 'फ़ोन के कैमरा ऐप या DropX के इनबिल्ट QR स्कैनर से तुरंत जुड़ें।'},
        {title: '4. मंज़ूरी दें और सेव करें', body: 'जुड़ने वाले डिवाइस की पुष्टि करें और मूल गुणवत्ता में फ़ाइल डाउनलोड करें।'},
      ],
      highlightsHeading: 'ईमेल और चैट ऐप से बेहतर क्यों है',
      highlights: [
        {title: 'अकाउंट लॉगिन का जोखिम नहीं', body: 'साइबर कैफ़े या ऑफिस PC पर पर्सनल ईमेल या व्हाट्सएप खोलने से बचें।'},
        {title: 'तुरंत समाप्त होने वाले लिंक', body: 'काम पूरा होते ही टैब बंद करें या सेशन कोड बदल दें।'},
        {title: 'QR इमेज डिकोडर शामिल', body: 'बिना वेबकैम वाले डेस्कटॉप पर QR स्क्रीनशॉट अपलोड करके भी कोड पढ़ा जा सकता है।'},
        {title: 'CSC काउंटर के लिए उपयुक्त', body: 'CSC और प्रिंट शॉप ग्राहक लोकल वाई-फाई QR स्कैन कर तुरंत फ़ाइल भेज सकते हैं।'},
      ],
      availabilityHeading: 'उपलब्ध सुविधाएं और सीमाएं',
      availableNow: [
        'हर P2P सेशन के लिए तुरंत QR कोड जनरेशन',
        'इनबिल्ट कैमरा QR स्कैनर और QR स्क्रीनशॉट डिकोडर',
        'CSC ऑपरेटर कंप्यूटर के लिए लोकल वाई-फाई QR बैनर',
      ],
      plannedOrLimits: [
        'कैमरा स्कैन करने के लिए HTTPS और ब्राउज़र कैमरा अनुमति ज़रूरी है।',
        'प्रेषक द्वारा टैब बंद करते ही QR लिंक निष्क्रिय हो जाता है।',
      ],
      faqHeading: 'QR फ़ाइल ट्रांसफर प्रश्न',
      faqs: [
        {
          q: 'क्या मेरी फ़ाइल QR कोड के अंदर सेव होती है?',
          a: 'नहीं। QR कोड में केवल एक अस्थायी सेशन लिंक होता है; फ़ाइलें सीधे ब्राउज़र से ब्राउज़र ट्रांसफर होती हैं।',
        },
        {
          q: 'क्या बिना कैमरे वाले लैपटॉप पर QR उपयोग हो सकता है?',
          a: 'हाँ। Receive Files में QR की इमेज अपलोड करें या 8-अक्षर का कोड डालें।',
        },
        {
          q: 'क्या अलग QR ऐप डाउनलोड करना होगा?',
          a: 'नहीं। फ़ोन का सामान्य कैमरा और DropX का इनबिल्ट स्कैनर दोनों काम करते हैं।',
        },
      ],
      relatedHeading: 'DropX की अन्य सुविधाएं देखें',
    },
  },

  'local-wifi-file-transfer': {
    slug: 'local-wifi-file-transfer',
    path: '/local-wifi-file-transfer',
    primaryTo: '/send',
    secondaryTo: '/csc',
    illustrationSrc: '/og-dropx.jpg',
    illustrationAltEn: 'DropX Local Wi-Fi LAN file transfer diagram avoiding mobile data usage',
    illustrationAltHi: 'बिना मोबाइल डेटा खर्च के DropX लोकल वाई-फाई LAN फ़ाइल ट्रांसफर आरेख',
    relatedPaths: [
      {path: '/file-sharing', labelEn: 'Online File Sharing', labelHi: 'ऑनलाइन फ़ाइल शेयरिंग'},
      {path: '/csc-printing', labelEn: 'CSC Document Printing', labelHi: 'CSC दस्तावेज़ प्रिंटिंग'},
      {path: '/how-it-works', labelEn: 'How DropX Works', labelHi: 'DropX कैसे काम करता है'},
      {path: '/blog/transfer-files-without-using-mobile-data', labelEn: 'Local vs Mobile Data Guide', labelHi: 'लोकल बनाम मोबाइल डेटा गाइड'},
    ],
    en: {
      eyebrow: 'Local Wi-Fi File Transfer',
      h1: 'Share Files on Local Wi-Fi Without Spending Mobile Data',
      intro:
        'When both devices join the same Wi-Fi router or mobile hotspot, DropX Local Mode keeps file payloads on your local subnet (LAN) instead of routing gigabytes through cellular mobile data.',
      primaryCta: 'Start Local Transfer',
      secondaryCta: 'Open CSC Local Hub',
      stepsHeading: 'How to Run a Local Wi-Fi Transfer',
      steps: [
        {title: '1. Connect to the same Wi-Fi', body: 'Join both devices to your home/office Wi-Fi router or a phone hotspot (5 GHz recommended).'},
        {title: '2. Choose Local Mode in DropX', body: 'Toggle Local Wi-Fi / Hotspot Mode in the transfer banner to prefer direct LAN candidates.'},
        {title: '3. Open or scan the link', body: 'Connect using the 8-character code, QR code, or local CSC LAN IP URL shown on the host screen.'},
        {title: '4. Confirm direct host path', body: 'Check the Live Transfer Monitor to see when WebRTC negotiates a Direct Local Network (Host) link.'},
      ],
      highlightsHeading: 'Practical Benefits & Honest Networking Limits',
      highlights: [
        {title: 'Saves cellular data packs', body: 'Large photo sets, PDFs, and videos flow over your Wi-Fi radio rather than your 4G/5G allowance.'},
        {title: 'Low-latency LAN speeds', body: 'Local subnet transfers typically achieve 1–5 ms latency on a 5 GHz router with client isolation disabled.'},
        {title: 'Ideal for CSC centres', body: 'Customers connect to shop Wi-Fi, scan the LAN QR code, and upload print documents locally.'},
        {title: 'Seamless Online fallback', body: 'If a public café or office router blocks device-to-device traffic, switch to Online Mode immediately.'},
      ],
      availabilityHeading: 'Current Status vs Planned Native Features',
      availableNow: [
        'Local Wi-Fi / Hotspot transfer mode preferring direct WebRTC host candidates',
        'Local LAN IP detection & QR URL generation for self-hosted CSC Express server',
        'Automatic fallback guidance when router AP/Client Isolation blocks direct peers',
      ],
      plannedOrLimits: [
        'Browser security boundaries prevent web pages from controlling Android native WifiP2pManager (Wi-Fi Direct) directly.',
        'A native Android companion app for zero-internet Wi-Fi Direct discovery is planned, not yet released.',
        'Long-distance transfers across separate cities or ISPs always consume internet data.',
      ],
      faqHeading: 'Local Wi-Fi File Transfer FAQs',
      faqs: [
        {
          q: 'Does Local Mode work on a mobile hotspot?',
          a: 'Yes. Turn on a hotspot on one phone, connect the second phone or laptop to it, and enable Local Mode in DropX.',
        },
        {
          q: 'Why can’t two devices connect on café or college Wi-Fi?',
          a: 'Public routers often enable AP/Client Isolation, which blocks LAN peer traffic. Use a personal hotspot or switch to Online Mode.',
        },
        {
          q: 'Is true offline Wi-Fi Direct available in the browser?',
          a: 'No. Standard browsers require HTTP/WebSocket signaling reachability and cannot invoke Android Wi-Fi Direct APIs natively.',
        },
      ],
      relatedHeading: 'Explore More DropX Features',
    },
    hi: {
      eyebrow: 'लोकल वाई-फाई फ़ाइल ट्रांसफर',
      h1: 'मोबाइल डेटा खर्च किए बिना लोकल वाई-फाई पर फ़ाइलें शेयर करें',
      intro:
        'जब दोनों डिवाइस एक ही वाई-फाई राउटर या मोबाइल हॉटस्पॉट से जुड़े हों, तो DropX लोकल मोड फ़ाइल डेटा को सीधे लोकल नेटवर्क (LAN) पर भेजता है—मोबाइल डेटा पैक की बचत होती है।',
      primaryCta: 'लोकल ट्रांसफर शुरू करें',
      secondaryCta: 'CSC लोकल हब खोलें',
      stepsHeading: 'लोकल वाई-फाई ट्रांसफर कैसे करें',
      steps: [
        {title: '1. एक ही वाई-फाई से जुड़ें', body: 'दोनों डिवाइसों को घर/ऑफिस के वाई-फाई या मोबाइल हॉटस्पॉट से जोड़ें।'},
        {title: '2. Local Mode चुनें', body: 'DropX बैनर में लोकल वाई-फाई / हॉटस्पॉट मोड सक्रिय करें।'},
        {title: '3. QR स्कैन करें या कोड डालें', body: '8-अक्षर का कोड, QR कोड या लोकल LAN लिंक खोलें।'},
        {title: '4. डायरेक्ट LAN पथ जांचें', body: 'Live Transfer Monitor में Direct Local Network (Host) स्थिति देखें।'},
      ],
      highlightsHeading: 'व्यावहारिक लाभ और तकनीकी जानकारी',
      highlights: [
        {title: 'मोबाइल डेटा की बचत', body: 'बड़े फोटो, PDF और वीडियो 4G/5G डेटा की बजाय सीधे वाई-फाई से ट्रांसफर होते हैं।'},
        {title: 'कम लेटेंसी और तेज़ गति', body: '5 GHz राउटर पर लोकल ट्रांसफर बेहद कम लेटेंसी के साथ चलता है।'},
        {title: 'CSC दुकानों के लिए बेहतरीन', body: 'ग्राहक दुकान के वाई-फाई पर QR स्कैन करके सीधे प्रिंट फ़ाइलें भेज सकते हैं।'},
        {title: 'ऑनलाइन मोड विकल्प', body: 'यदि किसी राउटर में AP Isolation चालू हो, तो तुरंत Online Mode पर स्विच करें।'},
      ],
      availabilityHeading: 'उपलब्ध सुविधाएं और भविष्य की योजना',
      availableNow: [
        'डायरेक्ट LAN होस्ट कनेक्शन को प्राथमिकता देने वाला लोकल मोड',
        'सेल्फ-होस्टेड CSC सर्वर पर LAN IP पहचान और लोकल QR जनरेशन',
        'क्लाइंट आइसोलेशन ब्लॉक होने पर ऑनलाइन मोड सुझाव',
      ],
      plannedOrLimits: [
        'ब्राउज़र सीधे Android के नेटिव Wi-Fi Direct (WifiP2pManager) API तक नहीं पहुँच सकते।',
        'पूरी तरह ऑफ़लाइन Wi-Fi Direct के लिए नेटिव Android ऐप योजना में है (अभी जारी नहीं हुआ)।',
        'अलग-अलग शहरों के बीच ट्रांसफर में इंटरनेट डेटा हमेशा उपयोग होता है।',
      ],
      faqHeading: 'लोकल वाई-फाई ट्रांसफर प्रश्न',
      faqs: [
        {
          q: 'क्या यह मोबाइल हॉटस्पॉट पर काम करता है?',
          a: 'हाँ। एक फ़ोन का हॉटस्पॉट चालू करें, दूसरा डिवाइस उससे जोड़ें और DropX में Local Mode चुनें।',
        },
        {
          q: 'कैफ़े या कॉलेज वाई-फाई पर कनेक्शन क्यों रुकता है?',
          a: 'पब्लिक वाई-फाई अक्सर AP/Client Isolation लगाते हैं। अपना हॉटस्पॉट या Online Mode उपयोग करें।',
        },
        {
          q: 'क्या ब्राउज़र में नेटिव Wi-Fi Direct उपलब्ध है?',
          a: 'नहीं। वेब ब्राउज़र Android Wi-Fi Direct APIs का सीधा उपयोग नहीं कर सकते।',
        },
      ],
      relatedHeading: 'DropX की अन्य सुविधाएं देखें',
    },
  },

  'csc-printing': {
    slug: 'csc-printing',
    path: '/csc-printing',
    primaryTo: '/print',
    secondaryTo: '/csc',
    illustrationSrc: '/og-dropx.jpg',
    illustrationAltEn: 'DropX CSC document upload, digital token queue, and Print Agent workflow',
    illustrationAltHi: 'DropX CSC दस्तावेज़ अपलोड, डिजिटल टोकन कतार और प्रिंट एजेंट कार्यप्रणाली',
    relatedPaths: [
      {path: '/pdf-tools', labelEn: 'PDF Document Tools', labelHi: 'PDF दस्तावेज़ टूल्स'},
      {path: '/local-wifi-file-transfer', labelEn: 'Local Wi-Fi Transfer', labelHi: 'लोकल वाई-फाई ट्रांसफर'},
      {path: '/qr-file-transfer', labelEn: 'QR Code File Transfer', labelHi: 'QR कोड फ़ाइल ट्रांसफर'},
      {path: '/csc', labelEn: 'Open CSC Hub', labelHi: 'CSC हब खोलें'},
    ],
    en: {
      eyebrow: 'CSC Document Printing',
      h1: 'Streamlined Upload, Token Queue & Printing for CSC Centres',
      intro:
        'Replace chaotic WhatsApp and email print desks with a clean browser-based workflow. Walk-in customers scan your Local Wi-Fi QR code (or upload remotely), pick print options with live cost estimates, receive a digital token number, and pay via UPI QR.',
      primaryCta: 'Open Smart Print',
      secondaryCta: 'Visit CSC Hub',
      stepsHeading: 'End-to-End CSC Print Shop Workflow',
      steps: [
        {title: '1. Customer scans QR code', body: 'On shop Wi-Fi (Local Mode) or remotely online, customers open your upload page in seconds.'},
        {title: '2. Configure print job', body: 'Choose copies, B&W or color, duplex, page range, and paper size with instant transparent pricing.'},
        {title: '3. Token & UPI QR billing', body: 'Each order gets a unique digital token, PDF receipt option, and configurable UPI QR payment.'},
        {title: '4. Queue & Windows Print Agent', body: 'Operators manage live status updates and dispatch verified jobs via the companion Node Print Agent.'},
      ],
      highlightsHeading: 'Designed for Real Cyber Cafés & CSC Operators',
      highlights: [
        {title: 'Private operator controls', body: 'Operator and customer dashboards require auth/tokens and are marked noindex, nofollow.'},
        {title: 'Automatic file cleanup', body: 'Temporary uploaded print files are scheduled for automatic retention deletion (configurable hours).'},
        {title: 'Zero WhatsApp clutter', body: 'Keep customer IDs and PDFs out of personal phone galleries and chat backups.'},
        {title: 'Formula-safe CSV reporting', body: 'Export daily queue totals safely without storing customer secrets in browser source code.'},
      ],
      availabilityHeading: 'Current Status & Requirements',
      availableNow: [
        'Customer Smart Print submission, live cost calculator, token numbers, and UPI QR generator',
        'Real-time SSE operator print queue with passcode-protected authentication (scrypt)',
        'Companion Windows Node.js Print Agent (SumatraPDF/PowerShell spooler dispatch) with SHA-256 verification',
        'Printable PDF receipt generation and configurable upload retention cleanup',
      ],
      plannedOrLimits: [
        'Automated physical printing requires running the Windows DropX Print Agent on the shop computer connected to your printer.',
        'UPI QR codes display standard payment intents; operators manually verify payment receipt in their UPI app (no automated bank webhook).',
      ],
      faqHeading: 'CSC Printing FAQs',
      faqs: [
        {
          q: 'Are customer uploaded documents indexed by Google?',
          a: 'No. Customer dashboards, operator dashboards, and API endpoints are protected with authentication/tokens, robots.txt rules, and X-Robots-Tag: noindex, nofollow.',
        },
        {
          q: 'Can CSC centres run this without customers spending mobile data?',
          a: 'Yes. Run DropX locally on the shop Windows computer and let customers scan the LAN Wi-Fi QR code.',
        },
        {
          q: 'Does it automatically detect when a customer pays via UPI?',
          a: 'No. The UPI QR helps customers pay the exact bill quickly, and the operator confirms payment inside the queue dashboard.',
        },
      ],
      relatedHeading: 'Explore More DropX Features',
    },
    hi: {
      eyebrow: 'CSC दस्तावेज़ प्रिंटिंग',
      h1: 'CSC केंद्रों के लिए आसान अपलोड, डिजिटल टोकन और प्रिंटिंग',
      intro:
        'व्हाट्सएप और ईमेल की भीड़ हटाकर एक साफ़ ब्राउज़र-आधारित प्रिंटिंग सिस्टम अपनाएं। ग्राहक दुकान का लोकल वाई-फाई QR स्कैन कर दस्तावेज़ अपलोड करें, प्रिंट विकल्प चुनें, डिजिटल टोकन पाएं और UPI QR से भुगतान करें।',
      primaryCta: 'स्मार्ट प्रिंट खोलें',
      secondaryCta: 'CSC हब खोलें',
      stepsHeading: 'CSC प्रिंट शॉप की पूरी प्रक्रिया',
      steps: [
        {title: '1. ग्राहक QR स्कैन करता है', body: 'दुकान के वाई-फाई (लोकल मोड) या ऑनलाइन लिंक से तुरंत अपलोड पेज खुलता है।'},
        {title: '2. प्रिंट विकल्प चुनें', body: 'कॉपी, ब्लैक-एंड-व्हाइट/रंगीन, डुप्लेक्स, पेज रेंज और पेपर साइज के साथ लाइव खर्च देखें।'},
        {title: '3. टोकन और UPI QR बिलिंग', body: 'हर ऑर्डर को अलग डिजिटल टोकन नंबर, PDF रसीद और UPI QR भुगतान सुविधा मिलती है।'},
        {title: '4. कतार और Windows प्रिंट एजेंट', body: 'ऑपरेटर लाइव कतार नियंत्रित करते हैं और Windows प्रिंट एजेंट से सत्यापित प्रिंट भेजते हैं।'},
      ],
      highlightsHeading: 'साइबर कैफ़े और CSC ऑपरेटरों के लिए निर्मित',
      highlights: [
        {title: 'निजी ऑपरेटर सुरक्षा', body: 'ऑपरेटर और ग्राहक डैशबोर्ड सुरक्षित हैं और Google इंडेक्स से बाहर (noindex) रखे जाते हैं।'},
        {title: 'स्वचालित फ़ाइल डिलीशन', body: 'अस्थायी प्रिंट फ़ाइलें निर्धारित समय के बाद स्वतः साफ़ हो जाती हैं।'},
        {title: 'व्हाट्सएप झंझट से मुक्ति', body: 'ग्राहकों के दस्तावेज़ व्यक्तिगत फ़ोन गैलरी या चैट बैकअप में जमा नहीं होते।'},
        {title: 'सुरक्षित CSV एक्सपोर्ट', body: 'दैनिक प्रिंट रिकॉर्ड को सुरक्षित रूप से एक्सपोर्ट करें।'},
      ],
      availabilityHeading: 'उपलब्ध सुविधाएं और आवश्यक शर्तें',
      availableNow: [
        'ग्राहक स्मार्ट प्रिंट फॉर्म, लाइव कीमत गणना, टोकन नंबर और UPI QR',
        'सुरक्षित ऑपरेटर कतार (SSE लाइव अपडेट और scrypt पासवर्ड)',
        'SHA-256 सत्यापन के साथ Windows Node.js प्रिंट एजेंट',
        'PDF रसीद और अस्थायी फ़ाइलों की स्वतः सफाई',
      ],
      plannedOrLimits: [
        'स्वचालित प्रिंटिंग के लिए दुकान के प्रिंटर वाले Windows कंप्यूटर पर DropX Print Agent चलाना आवश्यक है।',
        'UPI QR भुगतान की पुष्टि ऑपरेटर को अपने UPI ऐप में देखकर मैन्युअल रूप से करनी होती है।',
      ],
      faqHeading: 'CSC प्रिंटिंग प्रश्न',
      faqs: [
        {
          q: 'क्या ग्राहकों के दस्तावेज़ Google में दिख सकते हैं?',
          a: 'नहीं। ग्राहक और ऑपरेटर डैशबोर्ड तथा API पर प्रमाणीकरण और noindex, nofollow नियम लागू रहते हैं।',
        },
        {
          q: 'क्या ग्राहक बिना मोबाइल डेटा के दस्तावेज़ भेज सकते हैं?',
          a: 'हाँ। दुकान के Windows कंप्यूटर पर DropX लोकल सेवा चलाकर ग्राहकों को LAN QR स्कैन करने दें।',
        },
        {
          q: 'क्या UPI भुगतान स्वतः कन्फ़र्म होता है?',
          a: 'नहीं। QR सटीक राशि दिखाता है; भुगतान की पुष्टि ऑपरेटर अपने UPI ऐप में देखकर करते हैं।',
        },
      ],
      relatedHeading: 'DropX की अन्य सुविधाएं देखें',
    },
  },

  'pdf-tools': {
    slug: 'pdf-tools',
    path: '/pdf-tools',
    primaryTo: '/documents',
    secondaryTo: '/print',
    illustrationSrc: '/og-dropx.jpg',
    illustrationAltEn: 'DropX browser-based PDF editing tools for merge, split, rotate, and compress',
    illustrationAltHi: 'मर्ज, स्प्लिट, रोटेट और कम्प्रेस के लिए DropX ब्राउज़र PDF टूल्स',
    relatedPaths: [
      {path: '/csc-printing', labelEn: 'CSC Document Printing', labelHi: 'CSC दस्तावेज़ प्रिंटिंग'},
      {path: '/file-sharing', labelEn: 'Online File Sharing', labelHi: 'ऑनलाइन फ़ाइल शेयरिंग'},
      {path: '/qr-file-transfer', labelEn: 'QR Code File Transfer', labelHi: 'QR कोड फ़ाइल ट्रांसफर'},
      {path: '/documents', labelEn: 'Launch PDF Tools', labelHi: 'PDF टूल्स खोलें'},
    ],
    en: {
      eyebrow: 'Browser PDF Tools',
      h1: 'Free PDF Editing Tools That Run Privately in Your Browser',
      intro:
        'Prepare ID scans, forms, and print-ready PDFs without uploading sensitive documents to third-party web converters. DropX Document Tools process pages locally in your browser using pdf-lib and PDF.js.',
      primaryCta: 'Open PDF Tools',
      secondaryCta: 'Send to Smart Print',
      stepsHeading: 'Edit & Prepare PDFs in Seconds',
      steps: [
        {title: '1. Drop PDFs or images', body: 'Load one or multiple PDF files, JPG/PNG photos, or scanned pages directly from your device.'},
        {title: '2. Choose your editing action', body: 'Merge files, split pages, rotate, reorder, crop, adjust margins, unlock passwords, or convert images to PDF.'},
        {title: '3. Preview before saving', body: 'Inspect rendered thumbnails directly inside the browser before generating the final file.'},
        {title: '4. Download, share, or print', body: 'Save the processed PDF, send it via DropX P2P, or submit it directly to Smart Print.'},
      ],
      highlightsHeading: 'Client-Side Privacy & Practical Speed',
      highlights: [
        {title: 'Processed inside your browser', body: 'Editing operations run locally in JavaScript/WebAssembly—no cloud PDF conversion server required.'},
        {title: 'Offline-capable after load', body: 'Bundled PDF.js worker assets keep tools responsive even on slow shop internet connections.'},
        {title: 'Built for CSC document desks', body: 'Quickly combine Aadhaar/form photos into clean print-ready A4 PDFs.'},
        {title: 'Free & watermark-free', body: 'Export clean PDFs with zero forced watermarks, signup walls, or page quotas.'},
      ],
      availabilityHeading: 'Current Status & Limitations',
      availableNow: [
        'Merge, split, rotate, reorder, delete, and crop PDF pages',
        'Image-to-PDF conversion (JPG/PNG) with page sizing options',
        'PDF compression and password-protected PDF unlocking (when you supply the password)',
        'Client-side page thumbnail preview via bundled PDF.js',
      ],
      plannedOrLimits: [
        'Optical Character Recognition (OCR) and full free-text PDF editing are not currently included.',
        'Very large high-DPI PDFs depend on your device’s available browser memory.',
      ],
      faqHeading: 'PDF Tools FAQs',
      faqs: [
        {
          q: 'Are my PDFs uploaded to a server when editing?',
          a: 'No. DropX Document Tools process PDFs locally inside your browser using pdf-lib and PDF.js.',
        },
        {
          q: 'Does DropX add a watermark to exported PDFs?',
          a: 'No. All downloaded PDFs remain completely clean and watermark-free.',
        },
        {
          q: 'Can I unlock a PDF without knowing its password?',
          a: 'No. Password removal only unlocks protected PDFs after you enter the correct owner/user password.',
        },
      ],
      relatedHeading: 'Explore More DropX Features',
    },
    hi: {
      eyebrow: 'ब्राउज़र PDF टूल्स',
      h1: 'सीधे ब्राउज़र में निजी और मुफ़्त PDF एडिटिंग टूल्स',
      intro:
        'किसी बाहरी वेबसाइट पर संवेदनशील दस्तावेज़ अपलोड किए बिना फॉर्म, स्कैन और प्रिंट-रेडी PDF तैयार करें। DropX Document Tools आपके ब्राउज़र में ही pdf-lib और PDF.js से काम करते हैं।',
      primaryCta: 'PDF टूल्स खोलें',
      secondaryCta: 'स्मार्ट प्रिंट में भेजें',
      stepsHeading: 'कुछ सेकंड में PDF एडिट करें',
      steps: [
        {title: '1. PDF या इमेज चुनें', body: 'अपने डिवाइस से एक या अधिक PDF, JPG/PNG फोटो या स्कैन पेज जोड़ें।'},
        {title: '2. एडिट विकल्प चुनें', body: 'मर्ज, स्प्लिट, रोटेट, रीऑर्डर, क्रॉप, कम्प्रेस, पासवर्ड अनलॉक या इमेज से PDF बनाएं।'},
        {title: '3. सेव करने से पहले देखें', body: 'फाइनल PDF बनाने से पहले ब्राउज़र में थंबनेल प्रीव्यू जांचें।'},
        {title: '4. डाउनलोड, शेयर या प्रिंट करें', body: 'तैयार PDF को डाउनलोड करें, DropX से भेजें या सीधे स्मार्ट प्रिंट में जोड़ें।'},
      ],
      highlightsHeading: 'लोकल गोपनीयता और तेज़ गति',
      highlights: [
        {title: 'ब्राउज़र में ही प्रोसेसिंग', body: 'सभी एडिटिंग काम आपके डिवाइस पर होते हैं—किसी बाहरी कन्वर्जन सर्वर की ज़रूरत नहीं।'},
        {title: 'धीमे इंटरनेट पर भी तेज़', body: 'बंडल्ड PDF.js वर्कर से टूल्स बिना बार-बार डाउनलोड हुए चलते हैं।'},
        {title: 'CSC काउंटर के लिए उपयोगी', body: 'आवेदन फोटो और स्कैन दस्तावेज़ को तुरंत साफ़ A4 PDF में जोड़ें।'},
        {title: 'मुफ़्त और वॉटरमार्क-रहित', body: 'बिना किसी लॉगिन या वॉटरमार्क के साफ़ PDF एक्सपोर्ट करें।'},
      ],
      availabilityHeading: 'उपलब्ध सुविधाएं और सीमाएं',
      availableNow: [
        'PDF मर्ज, स्प्लिट, रोटेट, रीऑर्डर, डिलीट और क्रॉप',
        'JPG/PNG इमेज से PDF कन्वर्जन',
        'PDF कम्प्रेशन और पासवर्ड ज्ञात होने पर पासवर्ड अनलॉक',
        'बंडल्ड PDF.js से लोकल थंबनेल प्रीव्यू',
      ],
      plannedOrLimits: [
        'OCR टेक्स्ट पहचान और पूर्ण टेक्स्ट एडिटिंग अभी शामिल नहीं हैं।',
        'अत्यधिक बड़े PDF का प्रदर्शन डिवाइस की उपलब्ध ब्राउज़र मेमोरी पर निर्भर करता है।',
      ],
      faqHeading: 'PDF टूल्स प्रश्न',
      faqs: [
        {
          q: 'क्या एडिट करते समय मेरी PDF सर्वर पर जाती है?',
          a: 'नहीं। DropX Document Tools पूरी प्रोसेसिंग सीधे आपके ब्राउज़र में करते हैं।',
        },
        {
          q: 'क्या तैयार PDF पर कोई वॉटरमार्क लगता है?',
          a: 'नहीं। डाउनलोड की गई सभी फ़ाइलें पूरी तरह साफ़ और वॉटरमार्क-रहित होती हैं।',
        },
        {
          q: 'क्या बिना पासवर्ड जाने लॉक PDF खुल सकती है?',
          a: 'नहीं। पासवर्ड हटाने के लिए सही पासवर्ड दर्ज करना अनिवार्य है।',
        },
      ],
      relatedHeading: 'DropX की अन्य सुविधाएं देखें',
    },
  },
};
