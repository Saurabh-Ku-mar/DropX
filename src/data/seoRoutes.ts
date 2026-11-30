export interface RouteSeoMeta {
  path: string;
  title: string;
  description: string;
  hiTitle: string;
  hiDescription: string;
  robots: 'index, follow' | 'noindex, nofollow';
  breadcrumbLabel: string;
  hiBreadcrumbLabel: string;
  ogType?: 'website' | 'article';
}

export const PUBLIC_SEO_ROUTES: RouteSeoMeta[] = [
  {
    path: '/',
    title: 'DROPX – Free Private File Sharing & Direct P2P Transfers',
    description:
      'Share large files online for free with DROPX. Transfer files directly between devices using peer-to-peer technology, QR codes, and secure connections without cloud file storage.',
    hiTitle: 'DROPX – मुफ़्त और निजी पीयर-टू-पीयर फ़ाइल शेयरिंग',
    hiDescription:
      'DROPX के साथ ऑनलाइन बड़ी फ़ाइलें मुफ़्त में भेजें। बिना क्लाउड स्टोरेज के पीयर-टू-पीयर और QR कोड से सीधे डिवाइसों के बीच फ़ाइल ट्रांसफर करें।',
    robots: 'index, follow',
    breadcrumbLabel: 'Home',
    hiBreadcrumbLabel: 'होम',
  },
  {
    path: '/send',
    title: 'Send Large Files Online Free | DROPX',
    description:
      'Send large files directly from your browser without creating an account or uploading to cloud storage. Generate a QR code or private link and stream device-to-device.',
    hiTitle: 'ऑनलाइन बड़ी फ़ाइलें मुफ़्त भेजें | DROPX',
    hiDescription:
      'बिना अकाउंट बनाए या क्लाउड पर अपलोड किए सीधे ब्राउज़र से बड़ी फ़ाइलें भेजें। QR कोड या निजी लिंक बनाएं और सीधे ट्रांसफर करें।',
    robots: 'index, follow',
    breadcrumbLabel: 'Send Files',
    hiBreadcrumbLabel: 'फ़ाइल भेजें',
  },
  {
    path: '/receive',
    title: 'Receive Files Online Securely | DROPX',
    description:
      'Receive files directly from a sender using an 8-character DROPX code, sharing link, or QR scanner with SHA-256 verification and zero cloud intermediaries.',
    hiTitle: 'सुरक्षित रूप से फ़ाइलें प्राप्त करें | DROPX',
    hiDescription:
      '8-अक्षर के DROPX कोड, लिंक या QR स्कैनर से प्रेषक से सीधे फ़ाइलें प्राप्त करें, SHA-256 सत्यापन के साथ।',
    robots: 'index, follow',
    breadcrumbLabel: 'Receive Files',
    hiBreadcrumbLabel: 'फ़ाइल प्राप्त करें',
  },
  {
    path: '/how-it-works',
    title: 'How Peer-to-Peer File Sharing Works | DROPX',
    description:
      'Learn how DROPX uses WebRTC DataChannels, ephemeral WebSocket signaling, STUN/TURN NAT traversal, OPFS streaming, and SHA-256 hashing to transfer files directly.',
    hiTitle: 'पीयर-टू-पीयर फ़ाइल शेयरिंग कैसे काम करती है | DROPX',
    hiDescription:
      'जानें कि DROPX कैसे WebRTC, STUN/TURN, OPFS स्ट्रीमिंग और SHA-256 हैशिंग से सीधे फ़ाइलें ट्रांसफर करता है।',
    robots: 'index, follow',
    breadcrumbLabel: 'How It Works',
    hiBreadcrumbLabel: 'यह कैसे काम करता है',
  },
  {
    path: '/privacy',
    title: 'Private File Sharing Without Cloud Storage | DROPX',
    description:
      'Read the DROPX Privacy Policy. File contents are never uploaded to cloud servers, signaling metadata is strictly ephemeral, and transfer history stays local.',
    hiTitle: 'बिना क्लाउड स्टोरेज के निजी फ़ाइल शेयरिंग | DROPX',
    hiDescription:
      'DROPX गोपनीयता नीति पढ़ें। आपकी फ़ाइलें कभी क्लाउड सर्वर पर अपलोड नहीं होतीं और सेशन मेटाडेटा अस्थायी होता है।',
    robots: 'index, follow',
    breadcrumbLabel: 'Privacy Policy',
    hiBreadcrumbLabel: 'गोपनीयता नीति',
  },
  {
    path: '/security',
    title: 'Security Architecture & Encryption | DROPX',
    description:
      'Explore DROPX security safeguards: DTLS-SRTP transport encryption, optional ECDH P-256 + AES-256-GCM encryption, scrypt session passwords, and receiver approval.',
    hiTitle: 'सुरक्षा संरचना और एन्क्रिप्शन | DROPX',
    hiDescription:
      'DROPX सुरक्षा प्रणाली: DTLS एन्क्रिप्शन, वैकल्पिक AES-256-GCM, पासवर्ड सुरक्षा और प्राप्तकर्ता अनुमोदन।',
    robots: 'index, follow',
    breadcrumbLabel: 'Security',
    hiBreadcrumbLabel: 'सुरक्षा',
  },
  {
    path: '/file-handling',
    title: 'File Handling Policy & Streaming Architecture | DROPX',
    description:
      'Understand exactly how DROPX reads, chunks, hashes, and streams files between devices without server-side disk storage or third-party cloud buckets.',
    hiTitle: 'फ़ाइल हैंडलिंग नीति और स्ट्रीमिंग | DROPX',
    hiDescription:
      'समझें कि DROPX बिना सर्वर स्टोरेज के फ़ाइलों को कैसे चंक, हैश और सीधे डिवाइसों के बीच स्ट्रीम करता है।',
    robots: 'index, follow',
    breadcrumbLabel: 'File Handling Policy',
    hiBreadcrumbLabel: 'फ़ाइल हैंडलिंग नीति',
  },
  {
    path: '/terms',
    title: 'Terms of Service | DROPX',
    description:
      'Review the DROPX Terms of Service covering peer-to-peer transfer responsibilities, ephemeral session limits, rate limiting, and acceptable use.',
    hiTitle: 'सेवा की शर्तें | DROPX',
    hiDescription:
      'DROPX की सेवा की शर्तें पढ़ें, जिनमें पीयर-टू-पीयर ट्रांसफर और अस्थायी सेशन के नियम शामिल हैं।',
    robots: 'index, follow',
    breadcrumbLabel: 'Terms of Service',
    hiBreadcrumbLabel: 'सेवा की शर्तें',
  },
  {
    path: '/about',
    title: 'About DROPX – Direct File Sharing Technology',
    description:
      'Discover DROPX, founded by Saurabh Kumar. Built to provide fast, private peer-to-peer file sharing across Android, Windows, macOS, and iOS without cloud lockers.',
    hiTitle: 'DROPX के बारे में – डायरेक्ट फ़ाइल शेयरिंग तकनीक',
    hiDescription:
      'सौरभ कुमार द्वारा स्थापित DROPX के बारे में जानें—एंड्रॉइड, विंडोज़ और iOS पर तेज़ और निजी P2P फ़ाइल शेयरिंग।',
    robots: 'index, follow',
    breadcrumbLabel: 'About',
    hiBreadcrumbLabel: 'परिचय',
  },
  {
    path: '/contact',
    title: 'Contact DROPX Support & Security Team',
    description:
      'Contact the DROPX team for technical questions, security disclosures, partnership inquiries, or deployment feedback.',
    hiTitle: 'DROPX सहायता और सुरक्षा टीम से संपर्क करें',
    hiDescription:
      'तकनीकी सहायता, सुरक्षा जानकारी या प्रतिक्रिया के लिए DROPX टीम से संपर्क करें।',
    robots: 'index, follow',
    breadcrumbLabel: 'Contact',
    hiBreadcrumbLabel: 'संपर्क करें',
  },
  {
    path: '/blog',
    title: 'DROPX Guides – Peer-to-Peer & Private File Sharing Hub',
    description:
      'Practical guides on sending large files online, WebRTC P2P transfers, QR code sharing, Android-to-PC transfers, and saving mobile data on local Wi-Fi.',
    hiTitle: 'DROPX गाइड – पीयर-टू-पीयर और निजी फ़ाइल शेयरिंग ब्लॉग',
    hiDescription:
      'बड़ी फ़ाइलें ऑनलाइन भेजने, WebRTC, QR कोड शेयरिंग और लोकल वाई-फाई ट्रांसफर पर उपयोगी गाइड पढ़ें।',
    robots: 'index, follow',
    breadcrumbLabel: 'Blog',
    hiBreadcrumbLabel: 'ब्लॉग',
  },
];

export const PRIVATE_NOINDEX_PREFIXES = ['/session', '/history'];
