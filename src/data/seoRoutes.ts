export interface RouteSeoMeta {
  path: string;
  title: string;
  description: string;
  keywords: string;
  hiTitle: string;
  hiDescription: string;
  hiKeywords: string;
  robots: 'index, follow' | 'noindex, nofollow';
  breadcrumbLabel: string;
  hiBreadcrumbLabel: string;
  ogType?: 'website' | 'article';
}

export interface FaqEntry {
  q: string;
  a: string;
}

export const SITE_DEFAULT_ORIGIN = 'https://dropx-six.vercel.app';
export const OG_IMAGE_PATH = '/og-dropx.jpg';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT_EN = 'DropX – Free File Sharing, QR Transfer & CSC Printing';
export const OG_IMAGE_ALT_HI = 'DropX – मुफ़्त फ़ाइल शेयरिंग, QR ट्रांसफर और CSC प्रिंटिंग';

export const HOME_FAQS_EN: FaqEntry[] = [
  {
    q: 'What is DropX?',
    a: 'DropX is a free, browser-based file sharing platform built for direct peer-to-peer transfers between phones, tablets, laptops, and desktop computers—plus optional local Wi-Fi and CSC document/printing workflows—without uploading file contents to cloud storage.',
  },
  {
    q: 'Are my files uploaded to cloud storage when using DropX?',
    a: 'No. DropX establishes a direct WebRTC DataChannel between the sender and receiver browsers. Signaling servers handle only temporary session codes and handshake metadata—zero file contents are written to server disks or cloud buckets.',
  },
  {
    q: 'Is DropX free to use?',
    a: 'Yes. DropX file transfer and browser-based document tools are completely free with no account signup, no subscription, and no artificial file-size cap imposed by a cloud storage server.',
  },
  {
    q: 'Is DropX secure?',
    a: 'Yes. Transfers are encrypted in transit with WebRTC DTLS-SRTP, with optional application-layer ECDH P-256 + AES-256-GCM encryption, scrypt-hashed session passwords, sender approval controls, and incremental SHA-256 integrity checks.',
  },
  {
    q: 'Can I transfer files between a phone and a computer wirelessly?',
    a: 'Yes. Open DropX in the browser on both devices, select files on your phone or PC, and scan the QR code or enter the 8-character code on the receiving device to transfer originals directly without cables.',
  },
  {
    q: 'What is the difference between Local Mode and Online Mode?',
    a: 'Local Mode connects devices on the same Wi-Fi network or mobile hotspot directly over your LAN, avoiding cellular mobile data for file payloads. Online Mode (Long-Distance P2P) connects devices across different networks or cities using STUN and optional TURN relays over the internet.',
  },
  {
    q: 'Can I send 10GB+ files or uncompressed 4K videos?',
    a: 'Yes. DropX streams files in 32–128 KB slices with backpressure control and writes incoming chunks directly to browser disk storage (OPFS) when supported, avoiding full-file memory crashes and preserving original quality.',
  },
  {
    q: 'Do I need to create an account or install an app?',
    a: 'No account or app installation is required. DropX works in modern Chrome, Edge, Firefox, and Safari browsers, and can optionally be installed as a Progressive Web App (PWA) for faster access.',
  },
];

export const HOME_FAQS_HI: FaqEntry[] = [
  {
    q: 'DropX क्या है?',
    a: 'DropX एक मुफ़्त, ब्राउज़र-आधारित फ़ाइल शेयरिंग प्लेटफ़ॉर्म है जो फ़ोन, टैबलेट और कंप्यूटर के बीच बिना क्लाउड स्टोरेज के सीधे पीयर-टू-पीयर फ़ाइल ट्रांसफर, लोकल वाई-फाई ट्रांसफर और CSC दस्तावेज़/प्रिंटिंग सुविधा देता है।',
  },
  {
    q: 'क्या DropX में मेरी फ़ाइलें क्लाउड स्टोरेज पर अपलोड होती हैं?',
    a: 'नहीं। DropX प्रेषक और प्राप्तकर्ता के ब्राउज़र के बीच सीधा WebRTC DataChannel बनाता है। सिग्नलिंग सर्वर केवल अस्थायी सेशन कोड और हैंडशेक मेटाडेटा संभालता है—फ़ाइल का कंटेंट सर्वर पर सेव नहीं होता।',
  },
  {
    q: 'क्या DropX का उपयोग मुफ़्त है?',
    a: 'हाँ। DropX फ़ाइल ट्रांसफर और ब्राउज़र-आधारित दस्तावेज़ टूल्स पूरी तरह मुफ़्त हैं। इसमें किसी अकाउंट, साइनअप या सब्सक्रिप्शन की आवश्यकता नहीं है।',
  },
  {
    q: 'क्या DropX सुरक्षित है?',
    a: 'हाँ। ट्रांसफर के दौरान DTLS-SRTP एन्क्रिप्शन लागू रहता है, साथ ही वैकल्पिक ECDH P-256 + AES-256-GCM एन्क्रिप्शन, सेशन पासवर्ड, प्रेषक अनुमोदन और SHA-256 अखंडता सत्यापन उपलब्ध हैं।',
  },
  {
    q: 'क्या मैं बिना केबल के फ़ोन से कंप्यूटर में फ़ाइल भेज सकता हूँ?',
    a: 'हाँ। दोनों डिवाइसों के ब्राउज़र में DropX खोलें, फ़ाइलें चुनें और दूसरे डिवाइस से QR कोड स्कैन करें या 8-अक्षर का कोड डालें—मूल गुणवत्ता वाली फ़ाइलें सीधे ट्रांसफर हो जाएंगी।',
  },
  {
    q: 'लोकल मोड और ऑनलाइन मोड में क्या अंतर है?',
    a: 'लोकल मोड एक ही वाई-फाई या हॉटस्पॉट पर मौजूद डिवाइसों को सीधे LAN पर जोड़ता है जिससे फ़ाइल डेटा के लिए मोबाइल डेटा खर्च नहीं होता। ऑनलाइन मोड अलग-अलग नेटवर्क या शहरों के डिवाइसों को इंटरनेट के माध्यम से STUN/TURN से जोड़ता है।',
  },
  {
    q: 'क्या मैं बड़ी फ़ाइलें (10GB+) या 4K वीडियो बिना कम्प्रेस किए भेज सकता हूँ?',
    a: 'हाँ। DropX फ़ाइलों को 32–128 KB चंक में स्ट्रीम करता है और समर्थित ब्राउज़रों में सीधे OPFS डिस्क पर सेव करता है, जिससे ब्राउज़र मेमोरी सुरक्षित रहती है और गुणवत्ता नहीं घटती।',
  },
  {
    q: 'क्या मुझे अकाउंट बनाना या ऐप इंस्टॉल करना होगा?',
    a: 'नहीं। DropX सीधे Chrome, Edge, Firefox और Safari में काम करता है। आप चाहें तो इसे PWA (Progressive Web App) के रूप में इंस्टॉल कर सकते हैं।',
  },
];

export const PUBLIC_SEO_ROUTES: RouteSeoMeta[] = [
  {
    path: '/',
    title: 'DropX – Free File Sharing, QR Transfer & CSC Printing',
    description:
      'Share files instantly with DropX. Transfer documents using QR codes, edit PDFs, use local Wi-Fi file sharing and print documents through a simple browser-based platform.',
    keywords:
      'DropX, DropX file sharing, DropX file transfer, DropX document sharing, free online file sharing, QR code file transfer, browser to browser file sharing, WebRTC file transfer, CSC document printing, local WiFi file transfer, online PDF sharing, secure document transfer',
    hiTitle: 'DropX – मुफ़्त फ़ाइल शेयरिंग, QR ट्रांसफर और CSC प्रिंटिंग',
    hiDescription:
      'DropX के साथ तुरंत फ़ाइलें शेयर करें। QR कोड से दस्तावेज़ ट्रांसफर करें, PDF एडिट करें, लोकल वाई-फाई शेयरिंग का उपयोग करें और आसान ब्राउज़र प्लेटफ़ॉर्म से प्रिंट करें।',
    hiKeywords:
      'DropX, DropX फ़ाइल शेयरिंग, DropX फ़ाइल ट्रांसफर, QR कोड फ़ाइल ट्रांसफर, CSC दस्तावेज़ प्रिंटिंग, लोकल वाई-फाई फ़ाइल ट्रांसफर, PDF टूल्स',
    robots: 'index, follow',
    breadcrumbLabel: 'Home',
    hiBreadcrumbLabel: 'होम',
  },
  {
    path: '/file-sharing',
    title: 'Free Online File Sharing – Browser-to-Browser Transfer | DropX',
    description:
      'Share files and large documents directly from browser to browser with DropX. WebRTC peer-to-peer transfers, SHA-256 checks, and no cloud storage uploads.',
    keywords:
      'DropX file sharing, free online file sharing, browser to browser file sharing, WebRTC file transfer, secure document transfer, direct file sharing',
    hiTitle: 'मुफ़्त ऑनलाइन फ़ाइल शेयरिंग – ब्राउज़र से ब्राउज़र ट्रांसफर | DropX',
    hiDescription:
      'DropX के साथ बिना क्लाउड स्टोरेज के सीधे ब्राउज़र से ब्राउज़र फ़ाइलें और दस्तावेज़ शेयर करें—WebRTC और SHA-256 सत्यापन के साथ।',
    hiKeywords: 'मुफ़्त ऑनलाइन फ़ाइल शेयरिंग, DropX फ़ाइल शेयरिंग, WebRTC फ़ाइल ट्रांसफर',
    robots: 'index, follow',
    breadcrumbLabel: 'File Sharing',
    hiBreadcrumbLabel: 'फ़ाइल शेयरिंग',
  },
  {
    path: '/qr-file-transfer',
    title: 'QR Code File Transfer – Phone to PC Document Sharing | DropX',
    description:
      'Transfer documents, photos, and PDFs instantly by scanning a QR code in your browser. Works across Android, iPhone, Windows, and Mac with no account required.',
    keywords:
      'QR code file transfer, DropX document sharing, phone to PC QR transfer, scan QR to share files, instant document sharing',
    hiTitle: 'QR कोड फ़ाइल ट्रांसफर – फ़ोन से PC दस्तावेज़ शेयरिंग | DropX',
    hiDescription:
      'अपने ब्राउज़र में QR कोड स्कैन करके तुरंत दस्तावेज़, फोटो और PDF ट्रांसफर करें—बिना अकाउंट के Android, iPhone, Windows और Mac पर।',
    hiKeywords: 'QR कोड फ़ाइल ट्रांसफर, फ़ोन से PC फ़ाइल भेजें, DropX QR शेयरिंग',
    robots: 'index, follow',
    breadcrumbLabel: 'QR File Transfer',
    hiBreadcrumbLabel: 'QR फ़ाइल ट्रांसफर',
  },
  {
    path: '/local-wifi-file-transfer',
    title: 'Local Wi-Fi File Transfer Without Mobile Data | DropX',
    description:
      'Share files across devices on the same Wi-Fi router or hotspot with DropX Local Mode. Direct LAN transfers avoid mobile internet data for file payloads.',
    keywords:
      'local WiFi file transfer, LAN file sharing browser, share files without mobile data, hotspot file transfer, DropX local mode',
    hiTitle: 'बिना मोबाइल डेटा के लोकल वाई-फाई फ़ाइल ट्रांसफर | DropX',
    hiDescription:
      'DropX लोकल मोड से एक ही वाई-फाई राउटर या हॉटस्पॉट पर मौजूद डिवाइसों के बीच तेज़ी से फ़ाइलें शेयर करें—फ़ाइल डेटा पर मोबाइल डेटा खर्च नहीं।',
    hiKeywords: 'लोकल वाई-फाई फ़ाइल ट्रांसफर, बिना मोबाइल डेटा फ़ाइल शेयरिंग, DropX लोकल मोड',
    robots: 'index, follow',
    breadcrumbLabel: 'Local Wi-Fi Transfer',
    hiBreadcrumbLabel: 'लोकल वाई-फाई ट्रांसफर',
  },
  {
    path: '/csc-printing',
    title: 'CSC Document Printing – Customer Upload & Token Queue | DropX',
    description:
      'Streamline CSC centre document uploads, local Wi-Fi QR onboarding, cost calculation, digital token queues, UPI QR billing, and Windows Print Agent dispatch.',
    keywords:
      'CSC document printing, CSC customer upload software, digital token print queue, DropX print agent, local Wi-Fi print shop',
    hiTitle: 'CSC दस्तावेज़ प्रिंटिंग – ग्राहक अपलोड और डिजिटल टोकन | DropX',
    hiDescription:
      'CSC केंद्रों के लिए आसान ग्राहक दस्तावेज़ अपलोड, लोकल वाई-फाई QR, मूल्य गणना, डिजिटल टोकन कतार, UPI QR बिलिंग और Windows प्रिंट एजेंट।',
    hiKeywords: 'CSC दस्तावेज़ प्रिंटिंग, डिजिटल टोकन कतार, DropX CSC प्रिंटिंग',
    robots: 'index, follow',
    breadcrumbLabel: 'CSC Printing',
    hiBreadcrumbLabel: 'CSC प्रिंटिंग',
  },
  {
    path: '/pdf-tools',
    title: 'Free PDF Tools – Merge, Split, Rotate & Edit in Browser | DropX',
    description:
      'Edit PDFs directly in your browser with DropX PDF Tools: merge, split, rotate, reorder, crop, compress, password unlock, and convert images to PDF privately.',
    keywords:
      'online PDF sharing, browser PDF tools, merge split PDF free, CSC PDF editor, image to PDF converter, DropX PDF tools',
    hiTitle: 'मुफ़्त PDF टूल्स – ब्राउज़र में मर्ज, स्प्लिट और एडिट | DropX',
    hiDescription:
      'DropX PDF टूल्स से सीधे ब्राउज़र में PDF मर्ज, स्प्लिट, रोटेट, रीऑर्डर, क्रॉप, कम्प्रेस और इमेज से PDF बनाएं—निजी और तेज़।',
    hiKeywords: 'PDF टूल्स, ऑनलाइन PDF एडिट, इमेज से PDF, DropX PDF टूल्स',
    robots: 'index, follow',
    breadcrumbLabel: 'PDF Tools',
    hiBreadcrumbLabel: 'PDF टूल्स',
  },
  {
    path: '/send',
    title: 'Send Files Online Free – Phone to PC & Device Transfer | DropX',
    description:
      'Send files from phone to PC or between devices directly in your browser. Generate a QR code or 8-character code with zero cloud storage and no account required.',
    keywords:
      'send files online free, send files from phone to PC, transfer files between devices, browser-based file sharing, QR code file transfer, DropX send',
    hiTitle: 'ऑनलाइन फ़ाइलें मुफ़्त भेजें – फ़ोन से PC ट्रांसफर | DropX',
    hiDescription:
      'बिना अकाउंट बनाए या क्लाउड पर अपलोड किए सीधे ब्राउज़र से फ़ाइलें भेजें। QR कोड या 8-अक्षर का कोड बनाएं और डिवाइसों के बीच सीधे ट्रांसफर करें।',
    hiKeywords: 'ऑनलाइन फ़ाइल भेजें, फ़ोन से PC फ़ाइल भेजें, QR कोड फ़ाइल शेयरिंग, DropX',
    robots: 'index, follow',
    breadcrumbLabel: 'Send Files',
    hiBreadcrumbLabel: 'फ़ाइल भेजें',
  },
  {
    path: '/receive',
    title: 'Receive Files Online Securely via Code or QR | DropX',
    description:
      'Receive files directly from any phone or computer using an 8-character DropX code, sharing link, or QR scanner with SHA-256 verification and no cloud storage.',
    keywords:
      'receive files online, wireless file sharing, phone to computer file transfer, QR code file receiver, DropX receive',
    hiTitle: 'कोड या QR से सुरक्षित रूप से फ़ाइलें प्राप्त करें | DropX',
    hiDescription:
      '8-अक्षर के DropX कोड, लिंक या QR स्कैनर से सीधे किसी भी फ़ोन या कंप्यूटर से फ़ाइलें प्राप्त करें, SHA-256 सत्यापन के साथ।',
    hiKeywords: 'फ़ाइल प्राप्त करें, QR कोड से फ़ाइल रिसीव, सुरक्षित फ़ाइल ट्रांसफर, DropX',
    robots: 'index, follow',
    breadcrumbLabel: 'Receive Files',
    hiBreadcrumbLabel: 'फ़ाइल प्राप्त करें',
  },
  {
    path: '/how-it-works',
    title: 'How DropX Works – Local Wi-Fi & Online P2P File Transfer',
    description:
      'Learn how DropX transfers files directly between devices using WebRTC DataChannels, ephemeral signaling, local network paths, STUN/TURN, and SHA-256 verification.',
    keywords:
      'how DropX works, peer-to-peer file sharing, WebRTC file transfer, local network file transfer, online file transfer, browser-based file sharing',
    hiTitle: 'DropX कैसे काम करता है – लोकल वाई-फाई और ऑनलाइन P2P ट्रांसफर',
    hiDescription:
      'जानें कि DropX कैसे WebRTC, लोकल नेटवर्क, STUN/TURN, OPFS स्ट्रीमिंग और SHA-256 हैशिंग से सीधे फ़ाइलें ट्रांसफर करता है।',
    hiKeywords: 'DropX कैसे काम करता है, WebRTC फ़ाइल शेयरिंग, पीयर-टू-पीयर ट्रांसफर',
    robots: 'index, follow',
    breadcrumbLabel: 'How It Works',
    hiBreadcrumbLabel: 'यह कैसे काम करता है',
  },
  {
    path: '/privacy',
    title: 'Privacy Policy – File Sharing Without Cloud Storage | DropX',
    description:
      'Read the DropX Privacy Policy. File contents are never uploaded to cloud storage, signaling metadata is strictly ephemeral, and transfer history stays local on your device.',
    keywords: 'DropX privacy policy, private file sharing, no cloud storage file transfer, browser-based file sharing privacy',
    hiTitle: 'गोपनीयता नीति – बिना क्लाउड स्टोरेज के फ़ाइल शेयरिंग | DropX',
    hiDescription:
      'DropX गोपनीयता नीति पढ़ें। आपकी फ़ाइलें कभी क्लाउड सर्वर पर अपलोड नहीं होतीं और सेशन मेटाडेटा अस्थायी होता है।',
    hiKeywords: 'DropX गोपनीयता नीति, निजी फ़ाइल शेयरिंग, सुरक्षित फ़ाइल ट्रांसफर',
    robots: 'index, follow',
    breadcrumbLabel: 'Privacy Policy',
    hiBreadcrumbLabel: 'गोपनीयता नीति',
  },
  {
    path: '/security',
    title: 'Security Architecture & Encryption Safeguards | DropX',
    description:
      'Explore DropX security protections: WebRTC DTLS-SRTP encryption, optional ECDH P-256 + AES-256-GCM encryption, password-protected sessions, and receiver approval.',
    keywords: 'DropX security, encrypted file transfer, AES-256-GCM file sharing, DTLS WebRTC security, secure online file transfer',
    hiTitle: 'सुरक्षा संरचना और एन्क्रिप्शन | DropX',
    hiDescription:
      'DropX सुरक्षा प्रणाली: DTLS एन्क्रिप्शन, वैकल्पिक AES-256-GCM, पासवर्ड सुरक्षा और प्राप्तकर्ता अनुमोदन।',
    hiKeywords: 'DropX सुरक्षा, एन्क्रिप्टेड फ़ाइल ट्रांसफर, सुरक्षित फ़ाइल शेयरिंग',
    robots: 'index, follow',
    breadcrumbLabel: 'Security',
    hiBreadcrumbLabel: 'सुरक्षा',
  },
  {
    path: '/file-handling',
    title: 'File Handling Policy & Streaming Architecture | DropX',
    description:
      'Understand how DropX reads, chunks, verifies, and streams files directly between devices without server-side disk storage or third-party cloud buckets.',
    keywords: 'DropX file handling, chunked file transfer, OPFS browser streaming, SHA-256 file verification',
    hiTitle: 'फ़ाइल हैंडलिंग नीति और स्ट्रीमिंग | DropX',
    hiDescription:
      'समझें कि DropX बिना सर्वर स्टोरेज के फ़ाइलों को कैसे चंक, हैश और सीधे डिवाइसों के बीच स्ट्रीम करता है।',
    hiKeywords: 'DropX फ़ाइल हैंडलिंग, स्ट्रीमिंग ट्रांसफर, SHA-256 सत्यापन',
    robots: 'index, follow',
    breadcrumbLabel: 'File Handling Policy',
    hiBreadcrumbLabel: 'फ़ाइल हैंडलिंग नीति',
  },
  {
    path: '/terms',
    title: 'Terms of Service | DropX',
    description:
      'Review the DropX Terms of Service covering peer-to-peer transfer responsibilities, ephemeral session limits, rate limiting, and acceptable use.',
    keywords: 'DropX terms of service, file sharing terms, acceptable use policy',
    hiTitle: 'सेवा की शर्तें | DropX',
    hiDescription:
      'DropX की सेवा की शर्तें पढ़ें, जिनमें पीयर-टू-पीयर ट्रांसफर और अस्थायी सेशन के नियम शामिल हैं।',
    hiKeywords: 'DropX सेवा की शर्तें, उपयोग नियम',
    robots: 'index, follow',
    breadcrumbLabel: 'Terms of Service',
    hiBreadcrumbLabel: 'सेवा की शर्तें',
  },
  {
    path: '/about',
    title: 'About DropX – Fast Direct File Transfer Platform',
    description:
      'Learn about DropX, founded by Saurabh Kumar. Built for fast, private, browser-based file transfer across Android, iOS, Windows, macOS, and Linux.',
    keywords: 'about DropX, Saurabh Kumar DropX, DropX file transfer, wireless file sharing platform',
    hiTitle: 'DropX के बारे में – डायरेक्ट फ़ाइल शेयरिंग प्लेटफ़ॉर्म',
    hiDescription:
      'सौरभ कुमार द्वारा स्थापित DropX के बारे में जानें—एंड्रॉइड, विंडोज़ और iOS पर तेज़ और निजी P2P फ़ाइल शेयरिंग।',
    hiKeywords: 'DropX परिचय, सौरभ कुमार DropX, फ़ाइल शेयरिंग प्लेटफ़ॉर्म',
    robots: 'index, follow',
    breadcrumbLabel: 'About',
    hiBreadcrumbLabel: 'परिचय',
  },
  {
    path: '/contact',
    title: 'Contact DropX Support & Security Team',
    description:
      'Reach the DropX team for technical questions, security disclosures, partnership inquiries, or deployment feedback.',
    keywords: 'contact DropX, DropX support, DropX feedback, security disclosure',
    hiTitle: 'DropX सहायता और सुरक्षा टीम से संपर्क करें',
    hiDescription:
      'तकनीकी सहायता, सुरक्षा जानकारी या प्रतिक्रिया के लिए DropX टीम से संपर्क करें।',
    hiKeywords: 'DropX संपर्क, DropX सहायता',
    robots: 'index, follow',
    breadcrumbLabel: 'Contact',
    hiBreadcrumbLabel: 'संपर्क करें',
  },
  {
    path: '/blog',
    title: 'DropX Guides – File Transfer Tips, Wi-Fi & P2P Tutorials',
    description:
      'Practical tutorials on sending files from phone to PC, sharing large videos online, QR code transfers, WebRTC security, and saving mobile data on local Wi-Fi.',
    keywords:
      'DropX guides, send files from phone to PC guide, wireless file sharing tutorial, local network file transfer guide, free file transfer online',
    hiTitle: 'DropX गाइड – फ़ाइल ट्रांसफर, वाई-फाई और P2P ट्यूटोरियल',
    hiDescription:
      'फ़ोन से कंप्यूटर पर फ़ाइल भेजने, बड़ी वीडियो शेयर करने, QR कोड ट्रांसफर और लोकल वाई-फाई पर मोबाइल डेटा बचाने के आसान गाइड पढ़ें।',
    hiKeywords: 'DropX गाइड, फ़ाइल ट्रांसफर ट्यूटोरियल, लोकल वाई-फाई गाइड',
    robots: 'index, follow',
    breadcrumbLabel: 'Blog',
    hiBreadcrumbLabel: 'ब्लॉग',
  },
  {
    path: '/documents',
    title: 'Free PDF & Document Tools – Merge, Split, Compress | DropX',
    description:
      'Free browser-based PDF and image tools for quick document editing: merge, split, rotate, reorder, crop, compress, password unlock, and convert images to PDF.',
    keywords:
      'DropX document tools, free PDF merge split compress, browser PDF editor, CSC document tools, image to PDF converter',
    hiTitle: 'मुफ़्त PDF और दस्तावेज़ टूल्स – मर्ज, स्प्लिट, कम्प्रेस | DropX',
    hiDescription:
      'ब्राउज़र में मुफ़्त PDF और इमेज टूल्स: PDF मर्ज, स्प्लिट, रोटेट, रीऑर्डर, क्रॉप, कम्प्रेस और इमेज से PDF बनाएं।',
    hiKeywords: 'PDF टूल्स, PDF मर्ज स्प्लिट कम्प्रेस, CSC दस्तावेज़ टूल्स, DropX',
    robots: 'index, follow',
    breadcrumbLabel: 'Document Tools',
    hiBreadcrumbLabel: 'दस्तावेज़ टूल्स',
  },
  {
    path: '/pdf-editor',
    title: 'DropX PDF Editor – Edit, Sign, Redact, Fill Forms & Encrypt PDFs',
    description:
      'Private browser-based PDF editor to add text overlays, cover and replace, sign, annotate, fill forms, merge, split, redact, AES-256 encrypt, compress, and convert PDFs offline.',
    keywords:
      'DropX PDF editor, online PDF editor, edit PDF free, sign PDF browser, redact PDF locally, AES-256 encrypt PDF, PDF form filler, Hindi PDF editor',
    hiTitle: 'DropX PDF एडिटर – एडिट, साइन, रिडैक्ट, फॉर्म व AES-256 सुरक्षा',
    hiDescription:
      'ब्राउज़र में निजी रूप से PDF एडिट करें, हस्ताक्षर करें, फॉर्म भरें, पेज व्यवस्थित करें, रिडैक्ट करें, AES-256 पासवर्ड लगाएं, कम्प्रेस करें और इमेज से PDF बनाएं।',
    hiKeywords:
      'DropX PDF एडिटर, ऑनलाइन PDF एडिटर, PDF साइन करें, PDF रिडैक्ट, PDF पासवर्ड सुरक्षा, PDF फॉर्म भरें',
    robots: 'index, follow',
    breadcrumbLabel: 'PDF Editor',
    hiBreadcrumbLabel: 'PDF एडिटर',
  },
  {
    path: '/print',
    title: 'Smart Printing & Digital Token Queue | DropX',
    description:
      'Submit PDF or photo print jobs with live cost estimation, duplex and paper-size options, digital token numbers, UPI QR billing, and automated Print Agent support.',
    keywords:
      'DropX smart print, CSC printing software, digital token print queue, local Wi-Fi print upload, UPI print billing',
    hiTitle: 'स्मार्ट प्रिंटिंग और डिजिटल टोकन कतार | DropX',
    hiDescription:
      'लाइव मूल्य गणना, पेपर साइज, रंग/ब्लैक-एंड-व्हाइट विकल्प, डिजिटल टोकन नंबर और UPI QR भुगतान के साथ प्रिंट ऑर्डर दें।',
    hiKeywords: 'स्मार्ट प्रिंट, CSC प्रिंटिंग, डिजिटल टोकन कतार, DropX',
    robots: 'index, follow',
    breadcrumbLabel: 'Smart Print',
    hiBreadcrumbLabel: 'स्मार्ट प्रिंट',
  },
  {
    path: '/csc',
    title: 'DropX CSC Hub – Local Wi-Fi & Online Document Transfer',
    description:
      'Connect customers over local Wi-Fi QR code without mobile data or remotely online. Manage uploads, PDF editing, smart printing, UPI billing, and scan-to-phone.',
    keywords:
      'DropX CSC hub, local network file transfer, CSC customer file upload, Wi-Fi QR file sharing, online print shop workflow',
    hiTitle: 'DropX CSC हब – लोकल वाई-फाई और ऑनलाइन दस्तावेज़ ट्रांसफर',
    hiDescription:
      'बिना मोबाइल डेटा के लोकल वाई-फाई QR कोड या ऑनलाइन इंटरनेट से ग्राहक दस्तावेज़ अपलोड, एडिटिंग, प्रिंटिंग और स्कैन-टू-फोन सेवा पाएं।',
    hiKeywords: 'DropX CSC हब, लोकल वाई-फाई फ़ाइल ट्रांसफर, CSC ग्राहक अपलोड',
    robots: 'index, follow',
    breadcrumbLabel: 'CSC Hub',
    hiBreadcrumbLabel: 'CSC हब',
  },
  {
    path: '/csc/workspace',
    title: 'CSC Document & Image Studio – Desktop PDF, Passport Photo & Print Workspace | DropX',
    description:
      'Windows-style browser workspace for CSC centers: edit PDFs, crop & enhance images, create multi-copy A4 passport photo sheets, preview print settings (A4, A3, Legal, duplex, margins), and send edited jobs to the Windows Print Agent.',
    keywords:
      'CSC document studio, CSC photo editor, passport photo maker A4 sheet, CSC print preview, DropX workspace, Windows print agent studio',
    hiTitle: 'CSC डॉक्यूमेंट व इमेज स्टूडियो – PDF, पासपोर्ट फोटो और प्रिंट वर्कस्पेस | DropX',
    hiDescription:
      'CSC केंद्रों के लिए कंप्यूटर-स्टाइल वर्कस्पेस: PDF एडिट करें, फोटो सुधारें, A4 पासपोर्ट फोटो शीट बनाएं, एडवांस्ड प्रिंट प्रीव्यू देखें और एडिटेड जॉब Windows प्रिंट एजेंट पर भेजें।',
    hiKeywords:
      'CSC डॉक्यूमेंट स्टूडियो, पासपोर्ट फोटो मेकर A4, CSC प्रिंट प्रीव्यू, DropX वर्कस्पेस',
    robots: 'index, follow',
    breadcrumbLabel: 'CSC Studio',
    hiBreadcrumbLabel: 'CSC स्टूडियो',
  },
];

export const PRIVATE_NOINDEX_PREFIXES = ['/session', '/history', '/operator', '/customer', '/upi'];
