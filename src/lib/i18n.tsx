import React, {createContext, useContext, useState, useEffect, useCallback} from 'react';

export type Language = 'en' | 'hi';

const translations = {
  en: {
    nav: {
      home: 'Home',
      send: 'Send Files',
      receive: 'Receive Files',
      howItWorks: 'How It Works',
      privacy: 'Privacy',
      blog: 'Guides',
      history: 'History',
      about: 'About',
      startSharing: 'Start Sharing',
    },
    hero: {
      heading: 'Transfer Files. Not Your Privacy.',
      subtitle:
        'Send large files directly between devices. No cloud storage. No unnecessary uploads.',
      primaryCta: 'Start Sharing',
      secondaryCta: 'How It Works',
    },
    modes: {
      localLabel: 'LOCAL NETWORK — INTERNET NOT REQUIRED',
      longDistanceLabel: 'LONG-DISTANCE P2P — INTERNET REQUIRED',
      localTitle: 'Local Wi-Fi / Hotspot',
      localDesc: 'Direct subnet transfer between devices on the same Wi-Fi or mobile hotspot.',
      longTitle: 'Long-Distance P2P',
      longDesc:
        'Cross-state & international transfer via WebRTC, STUN, and optional TURN relay. Uses internet data.',
    },
    send: {
      panelTitle: 'Send Files',
      dropTitle: 'Drop your files here',
      dropSub: 'or browse your device',
      selectFiles: 'Select Files',
      selectFolder: 'Select Folder',
      selectedFiles: 'Selected Files',
      clearAll: 'Clear All',
      startTransfer: 'Start Transfer',
      creatingSession: 'Creating Session...',
      deviceName: 'Your Device Name',
      optionsTitle: 'Session Security & Limits',
      requireApproval: 'Require sender approval before transfer',
      oneTimeAccess: 'One-time access link',
      e2eeToggle: 'App-layer AES-256-GCM encryption (on top of DTLS)',
      passwordPlaceholder: 'Optional session password',
      maxReceivers: 'Max receivers',
      expiresIn: 'Expires in',
      copyLink: 'Copy Link',
      copied: 'Copied',
      share: 'Share',
      regenerateQr: 'Regenerate QR',
      revokeLink: 'Revoke Link',
      waitingReceivers: 'Waiting for receivers to join using your code or QR...',
      approve: 'Approve',
      reject: 'Reject',
      disconnect: 'Disconnect',
    },
    receive: {
      panelTitle: 'Receive Files',
      enterCodePlaceholder: 'Enter 8-character code (e.g. DX7K9M2P)',
      connectSender: 'Connect to Sender',
      scanQr: 'Scan QR',
      openLinkPlaceholder: 'Or paste a DROPX sharing link...',
      openLinkBtn: 'Open Link',
      passwordPrompt: 'This session requires a password',
      waitingApproval: 'Waiting for sender approval...',
      readyTitle: 'Ready to Receive',
      readyDesc: 'Enter a sharing code, paste a link, or scan a QR code from the sender.',
      downloadFile: 'Download File',
      verifiedSha: 'SHA-256 Verified',
      integrityFailed: 'Integrity Check Failed',
    },
    telemetry: {
      title: 'Live Transfer Monitor',
      idleTitle: 'No active peer transfer',
      idleDesc: 'Select files to host a session or enter a sender code to start a direct transfer.',
      status: 'Connection Status',
      peer: 'Connected Device',
      speed: 'Transfer Speed',
      transferred: 'Data Transferred',
      remaining: 'Remaining',
      eta: 'Estimated Time',
      connType: 'Connection Path',
      pause: 'Pause',
      resume: 'Resume',
      cancel: 'Cancel',
    },
    footer: {
      tagline: 'DROPX — Share Directly. Stay Private.',
      founder: 'Founded by Saurabh Kumar',
    },
  },
  hi: {
    nav: {
      home: 'होम',
      send: 'फ़ाइल भेजें',
      receive: 'फ़ाइल प्राप्त करें',
      howItWorks: 'यह कैसे काम करता है',
      privacy: 'गोपनीयता',
      blog: 'गाइड',
      history: 'इतिहास',
      about: 'परिचय',
      startSharing: 'शेयरिंग शुरू करें',
    },
    hero: {
      heading: 'फ़ाइलें भेजें। अपनी गोपनीयता नहीं।',
      subtitle:
        'डिवाइसों के बीच सीधे बड़ी फ़ाइलें भेजें। कोई क्लाउड स्टोरेज नहीं। कोई अनावश्यक अपलोड नहीं।',
      primaryCta: 'शेयरिंग शुरू करें',
      secondaryCta: 'यह कैसे काम करता है',
    },
    modes: {
      localLabel: 'LOCAL NETWORK — INTERNET NOT REQUIRED',
      longDistanceLabel: 'LONG-DISTANCE P2P — INTERNET REQUIRED',
      localTitle: 'लोकल वाई-फाई / हॉटस्पॉट',
      localDesc: 'एक ही वाई-फाई या मोबाइल हॉटस्पॉट पर डिवाइसों के बीच सीधा ट्रांसफर।',
      longTitle: 'लॉन्ग-डिस्टेंस P2P',
      longDesc:
        'WebRTC, STUN और वैकल्पिक TURN के माध्यम से राज्यों और देशों के बीच ट्रांसफर। इंटरनेट डेटा का उपयोग होता है।',
    },
    send: {
      panelTitle: 'फ़ाइल भेजें',
      dropTitle: 'अपनी फ़ाइलें यहाँ छोड़ें',
      dropSub: 'या अपने डिवाइस से चुनें',
      selectFiles: 'फ़ाइलें चुनें',
      selectFolder: 'फ़ोल्डर चुनें',
      selectedFiles: 'चयनित फ़ाइलें',
      clearAll: 'सभी हटाएं',
      startTransfer: 'ट्रांसफर शुरू करें',
      creatingSession: 'सेशन बन रहा है...',
      deviceName: 'आपके डिवाइस का नाम',
      optionsTitle: 'सेशन सुरक्षा और सीमाएं',
      requireApproval: 'ट्रांसफर से पहले आपकी अनुमति आवश्यक',
      oneTimeAccess: 'वन-टाइम एक्सेस लिंक',
      e2eeToggle: 'ऐप-लेयर AES-256-GCM एन्क्रिप्शन (DTLS के अतिरिक्त)',
      passwordPlaceholder: 'वैकल्पिक सेशन पासवर्ड',
      maxReceivers: 'अधिकतम प्राप्तकर्ता',
      expiresIn: 'समाप्ति समय',
      copyLink: 'लिंक कॉपी करें',
      copied: 'कॉपी हो गया',
      share: 'शेयर करें',
      regenerateQr: 'नया QR बनाएं',
      revokeLink: 'लिंक रद्द करें',
      waitingReceivers: 'आपके कोड या QR से प्राप्तकर्ता के जुड़ने की प्रतीक्षा...',
      approve: 'स्वीकार करें',
      reject: 'अस्वीकार करें',
      disconnect: 'डिस्कनेक्ट करें',
    },
    receive: {
      panelTitle: 'फ़ाइल प्राप्त करें',
      enterCodePlaceholder: '8-अक्षर का कोड दर्ज करें (उदा. DX7K9M2P)',
      connectSender: 'प्रेषक से जुड़ें',
      scanQr: 'QR स्कैन करें',
      openLinkPlaceholder: 'या DROPX शेयरिंग लिंक पेस्ट करें...',
      openLinkBtn: 'लिंक खोलें',
      passwordPrompt: 'इस सेशन के लिए पासवर्ड आवश्यक है',
      waitingApproval: 'प्रेषक की अनुमति की प्रतीक्षा है...',
      readyTitle: 'प्राप्त करने के लिए तैयार',
      readyDesc: 'प्रेषक का कोड दर्ज करें, लिंक पेस्ट करें, या QR कोड स्कैन करें।',
      downloadFile: 'फ़ाइल डाउनलोड करें',
      verifiedSha: 'SHA-256 सत्यापित',
      integrityFailed: 'फ़ाइल सत्यापन विफल',
    },
    telemetry: {
      title: 'लाइव ट्रांसफर मॉनिटर',
      idleTitle: 'कोई सक्रिय ट्रांसफर नहीं',
      idleDesc: 'सीधा ट्रांसफर शुरू करने के लिए फ़ाइलें चुनें या प्रेषक का कोड दर्ज करें।',
      status: 'कनेक्शन स्थिति',
      peer: 'जुड़ा हुआ डिवाइस',
      speed: 'ट्रांसफर गति',
      transferred: 'ट्रांसफर डेटा',
      remaining: 'शेष डेटा',
      eta: 'अनुमानित समय',
      connType: 'कनेक्शन पथ',
      pause: 'रोकें',
      resume: 'जारी रखें',
      cancel: 'रद्द करें',
    },
    footer: {
      tagline: 'DROPX — Share Directly. Stay Private.',
      founder: 'सौरभ कुमार द्वारा स्थापित (Founded by Saurabh Kumar)',
    },
  },
} as const;

type Dictionary = typeof translations.en;

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  localizePath: (path: string, targetLang?: Language) => string;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  localizePath: (p) => p,
  t: translations.en,
});

export const I18nProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'en';
    if (window.location.pathname === '/hi' || window.location.pathname.startsWith('/hi/')) {
      return 'hi';
    }
    const saved = window.localStorage.getItem('dropx_lang');
    return saved === 'hi' ? 'hi' : 'en';
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('dropx_lang', next);
    }
  }, []);

  const localizePath = useCallback(
    (path: string, targetLang?: Language) => {
      const effectiveLang = targetLang ?? lang;
      const clean = path.startsWith('/hi/') ? path.slice(3) : path === '/hi' ? '/' : path;
      if (effectiveLang === 'hi') {
        if (clean.startsWith('/session/')) return clean;
        return clean === '/' ? '/hi' : `/hi${clean}`;
      }
      return clean || '/';
    },
    [lang]
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nContext.Provider value={{lang, setLang, localizePath, t: translations[lang] as Dictionary}}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  return useContext(I18nContext);
}
