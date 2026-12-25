export interface PdfEditorCopy {
  title: string;
  subtitle: string;
  privacyLine: string;
  dropTitle: string;
  dropDesc: string;
  choosePdf: string;
  limitsNote: string;
  quickImagesToPdf: string;
  quickMerge: string;
  quickCompare: string;
  passwordTitle: string;
  passwordDesc: string;
  passwordPlaceholder: string;
  unlockBtn: string;
  cancelBtn: string;
  modes: {
    edit: string;
    pages: string;
    forms: string;
    security: string;
    convert: string;
    compare: string;
  };
  toolbar: {
    undo: string;
    redo: string;
    fitWidth: string;
    saveApply: string;
    download: string;
    downloadPdf: string;
    downloadSelected: string;
    downloadZip: string;
    sendToPrint: string;
    sendP2p: string;
    openAnother: string;
    unsavedTag: string;
    savedTag: string;
  };
  tools: {
    select: string;
    text: string;
    cover_replace: string;
    image: string;
    signature: string;
    highlight: string;
    underline: string;
    strikethrough: string;
    draw: string;
    note: string;
    rect: string;
    circle: string;
    line: string;
    arrow: string;
    whiteout: string;
    redact: string;
    form_text: string;
    form_checkbox: string;
  };
  honestNotices: {
    overlayText: string;
    whiteoutVsRedact: string;
    redactPermanent: string;
    officeUnavailable: string;
    encryptAesNote: string;
    compareNote: string;
  };
  left: {
    thumbnails: string;
    outline: string;
    addBlank: string;
    duplicate: string;
    delete: string;
    rotate: string;
    noOutline: string;
    dragHint: string;
  };
  right: {
    inspector: string;
    noSelection: string;
    textContent: string;
    font: string;
    size: string;
    color: string;
    bgColor: string;
    opacity: string;
    rotation: string;
    stroke: string;
    fill: string;
    strokeWidth: string;
    aspectLock: string;
    deleteObj: string;
    pageSettings: string;
    cropMargins: string;
    applyCropAll: string;
    findTitle: string;
    findPlaceholder: string;
    replacePlaceholder: string;
    findBtn: string;
    replaceSelected: string;
    matchesFound: string;
  };
  sig: {
    title: string;
    drawTab: string;
    typeTab: string;
    uploadTab: string;
    clear: string;
    typePlaceholder: string;
    uploadBtn: string;
    insert: string;
  };
  pagesPanel: {
    title: string;
    mergeTitle: string;
    mergeBtn: string;
    splitTitle: string;
    splitAllBtn: string;
    splitSelectedBtn: string;
    extractSelectedBtn: string;
    pageNumbersTitle: string;
    enableNumbers: string;
  };
  formsPanel: {
    title: string;
    noFields: string;
    addCustomHint: string;
    placeTextField: string;
    placeCheckbox: string;
    saveFilled: string;
  };
  securityPanel: {
    protectTitle: string;
    protectDesc: string;
    newPassword: string;
    confirmPassword: string;
    protectDownload: string;
    unlockTitle: string;
    unlockDesc: string;
    unlockCurrent: string;
    watermarkTitle: string;
    enableWatermark: string;
    watermarkText: string;
    metadataTitle: string;
    cleanupTitle: string;
    removeAnnotations: string;
    flattenAnnotations: string;
    compressTitle: string;
    compressBtn: string;
    repairTitle: string;
    repairBtn: string;
  };
  convertPanel: {
    title: string;
    pdfToJpg: string;
    pdfToPng: string;
    pdfToText: string;
    pdfToCsv: string;
    imgToPdf: string;
    wordToPdf: string;
    pdfToWord: string;
    pdfToPpt: string;
    comingSoonServer: string;
  };
  comparePanel: {
    title: string;
    pickSecond: string;
    summaryHeading: string;
    pageCountDiff: string;
    textDiffHeading: string;
    sameText: string;
  };
  warnings: {
    unsavedLeave: string;
    fileTooLarge: string;
    invalidFileType: string;
    tooManyPages: string;
    wrongPassword: string;
    passwordMismatch: string;
    minPasswordLen: string;
  };
}

const EN: PdfEditorCopy = {
  title: 'DropX PDF Editor',
  subtitle:
    'Edit, annotate, sign, fill forms, organize pages, redact, encrypt, compress, and convert PDFs privately in your browser.',
  privacyLine: 'Processed 100% locally in your browser — files never leave your device.',
  dropTitle: 'Open a PDF to start editing',
  dropDesc: 'Drag and drop a PDF here, or choose from your Android phone or Windows computer.',
  choosePdf: 'Choose PDF File',
  limitsNote: 'Supports PDFs up to 100 MB · 200 pages · works offline once loaded.',
  quickImagesToPdf: 'Images to PDF',
  quickMerge: 'Merge PDFs',
  quickCompare: 'Compare Two PDFs',
  passwordTitle: 'Password-protected PDF',
  passwordDesc: 'Enter the authorized password to open this document locally in your browser.',
  passwordPlaceholder: 'Enter PDF password',
  unlockBtn: 'Unlock & Open',
  cancelBtn: 'Cancel',
  modes: {
    edit: 'Edit',
    pages: 'Pages',
    forms: 'Forms',
    security: 'Security',
    convert: 'Convert',
    compare: 'Compare',
  },
  toolbar: {
    undo: 'Undo',
    redo: 'Redo',
    fitWidth: 'Fit',
    saveApply: 'Apply',
    download: 'Download',
    downloadPdf: 'Download Edited PDF',
    downloadSelected: 'Download Selected Pages',
    downloadZip: 'Split Selected as ZIP',
    sendToPrint: 'Send to Smart Print',
    sendP2p: 'Share via P2P',
    openAnother: 'Open PDF',
    unsavedTag: 'Unsaved changes',
    savedTag: 'Ready',
  },
  tools: {
    select: 'Select',
    text: 'Add Text',
    cover_replace: 'Cover & Replace',
    image: 'Image',
    signature: 'Sign',
    highlight: 'Highlight',
    underline: 'Underline',
    strikethrough: 'Strike',
    draw: 'Draw',
    note: 'Note',
    rect: 'Rectangle',
    circle: 'Circle',
    line: 'Line',
    arrow: 'Arrow',
    whiteout: 'Whiteout',
    redact: 'Redact',
    form_text: 'Text Field',
    form_checkbox: 'Checkbox',
  },
  honestNotices: {
    overlayText:
      'Added text and Cover & Replace create editable overlay layers. They do not rewrite the original embedded PDF font stream.',
    whiteoutVsRedact:
      'Whiteout only visually covers content and is reversible. Use Redact to permanently remove underlying text and pixels on export.',
    redactPermanent:
      'Pages containing Redact boxes are rasterized and burned-in on export so underlying text cannot be copied or extracted.',
    officeUnavailable:
      'Word → PDF, PDF → Word, and PDF → PowerPoint require a server document engine (such as LibreOffice) not enabled on this browser-only editor.',
    encryptAesNote:
      'Uses Web Crypto AES-256 (PDF 2.0 /V5 /R6) directly in your browser. One password protects opening the exported PDF.',
    compareNote:
      'Compares page dimensions, page count, and extracted text side-by-side locally. Visual formatting differences appear in side-by-side page preview.',
  },
  left: {
    thumbnails: 'Pages',
    outline: 'Outline',
    addBlank: 'Add Blank',
    duplicate: 'Duplicate',
    delete: 'Delete',
    rotate: 'Rotate',
    noOutline: 'No bookmarks/outline found in this PDF.',
    dragHint: 'Drag pages to reorder',
  },
  right: {
    inspector: 'Properties',
    noSelection: 'Select an object on the page to edit its style, or choose a tool above.',
    textContent: 'Text',
    font: 'Font',
    size: 'Size',
    color: 'Color',
    bgColor: 'Background',
    opacity: 'Opacity',
    rotation: 'Rotation',
    stroke: 'Stroke',
    fill: 'Fill',
    strokeWidth: 'Width',
    aspectLock: 'Lock aspect ratio',
    deleteObj: 'Delete Object',
    pageSettings: 'Active Page',
    cropMargins: 'Crop Margins (%)',
    applyCropAll: 'Apply crop to all pages',
    findTitle: 'Find & Cover/Replace',
    findPlaceholder: 'Find text…',
    replacePlaceholder: 'Replacement overlay…',
    findBtn: 'Find',
    replaceSelected: 'Cover & Replace All Matches',
    matchesFound: 'matches found',
  },
  sig: {
    title: 'Add Signature',
    drawTab: 'Draw',
    typeTab: 'Type',
    uploadTab: 'Upload',
    clear: 'Clear',
    typePlaceholder: 'Type your full name',
    uploadBtn: 'Upload Signature Image (PNG/JPG/WebP)',
    insert: 'Place Signature',
  },
  pagesPanel: {
    title: 'Page Management',
    mergeTitle: 'Merge Additional PDFs',
    mergeBtn: 'Append PDFs to Document',
    splitTitle: 'Split & Extract',
    splitAllBtn: 'Split Every Page into ZIP',
    splitSelectedBtn: 'Split Selected Pages into ZIP',
    extractSelectedBtn: 'Export Selected as One PDF',
    pageNumbersTitle: 'Add Page Numbers on Export',
    enableNumbers: 'Include page numbers',
  },
  formsPanel: {
    title: 'Interactive PDF Forms',
    noFields: 'No existing interactive AcroForm fields were detected in this PDF.',
    addCustomHint: 'You can still place new text fields or checkboxes directly onto any page.',
    placeTextField: 'Place Text Field',
    placeCheckbox: 'Place Checkbox',
    saveFilled: 'Download Filled Form PDF',
  },
  securityPanel: {
    protectTitle: 'Password Protect (AES-256)',
    protectDesc: 'Export an encrypted copy that requires this password to open in modern PDF readers.',
    newPassword: 'Password',
    confirmPassword: 'Confirm password',
    protectDownload: 'Encrypt & Download PDF',
    unlockTitle: 'Unlock Authorized PDF',
    unlockDesc: 'Remove password protection from the currently loaded document when you know its password.',
    unlockCurrent: 'Export Unlocked PDF',
    watermarkTitle: 'Add Watermark on Export',
    enableWatermark: 'Enable watermark',
    watermarkText: 'Watermark text',
    metadataTitle: 'PDF Metadata Editor',
    cleanupTitle: 'Annotations & Cleanup',
    removeAnnotations: 'Remove existing PDF annotations on export',
    flattenAnnotations: 'Flatten forms & annotations (non-editable)',
    compressTitle: 'Compress & Optimize PDF',
    compressBtn: 'Compress & Download',
    repairTitle: 'Repair / Rebuild Structure',
    repairBtn: 'Rebuild & Download PDF',
  },
  convertPanel: {
    title: 'Conversion Tools',
    pdfToJpg: 'PDF to JPG (ZIP)',
    pdfToPng: 'PDF to PNG (ZIP)',
    pdfToText: 'PDF to Text (.txt)',
    pdfToCsv: 'Extract Tables to CSV (Excel)',
    imgToPdf: 'Images / JPG / PNG to PDF',
    wordToPdf: 'Word to PDF',
    pdfToWord: 'PDF to Word',
    pdfToPpt: 'PDF to PowerPoint',
    comingSoonServer: 'Coming soon — requires server engine',
  },
  comparePanel: {
    title: 'Compare Two PDFs',
    pickSecond: 'Choose Second PDF to Compare',
    summaryHeading: 'Comparison Summary',
    pageCountDiff: 'Pages',
    textDiffHeading: 'Extracted Text Differences',
    sameText: 'No extracted text differences detected on this page.',
  },
  warnings: {
    unsavedLeave: 'You have unsaved edits in DropX PDF Editor. Are you sure you want to leave?',
    fileTooLarge: 'File exceeds the 100 MB browser editing guardrail.',
    invalidFileType: 'Please select a valid PDF file.',
    tooManyPages: 'PDF exceeds the 200-page soft limit for smooth mobile editing.',
    wrongPassword: 'Incorrect password. Please check and try again.',
    passwordMismatch: 'Passwords do not match.',
    minPasswordLen: 'Please enter a password of at least 4 characters.',
  },
};

const HI: PdfEditorCopy = {
  title: 'DropX PDF एडिटर',
  subtitle:
    'अपने ब्राउज़र में निजी रूप से PDF एडिट करें, एनोटेशन लगाएं, हस्ताक्षर करें, फॉर्म भरें, पेज व्यवस्थित करें, रिडैक्ट करें, एन्क्रिप्ट करें और कन्वर्ट करें।',
  privacyLine: '100% आपके ब्राउज़र में प्रोसेस होता है — फ़ाइलें कभी सर्वर पर अपलोड नहीं होतीं।',
  dropTitle: 'एडिट करने के लिए PDF खोलें',
  dropDesc: 'PDF यहाँ ड्रैग-एंड-ड्रॉप करें, या अपने Android फ़ोन / Windows कंप्यूटर से चुनें।',
  choosePdf: 'PDF फ़ाइल चुनें',
  limitsNote: '100 MB · 200 पेज तक समर्थित · लोड होने के बाद ऑफ़लाइन भी चलता है।',
  quickImagesToPdf: 'इमेज से PDF',
  quickMerge: 'PDF मर्ज करें',
  quickCompare: 'दो PDF की तुलना',
  passwordTitle: 'पासवर्ड-सुरक्षित PDF',
  passwordDesc: 'इस दस्तावेज़ को ब्राउज़र में खोलने के लिए अधिकृत पासवर्ड दर्ज करें।',
  passwordPlaceholder: 'PDF पासवर्ड दर्ज करें',
  unlockBtn: 'अनलॉक कर खोलें',
  cancelBtn: 'रद्द करें',
  modes: {
    edit: 'एडिट',
    pages: 'पेज',
    forms: 'फॉर्म',
    security: 'सुरक्षा',
    convert: 'कन्वर्ट',
    compare: 'तुलना',
  },
  toolbar: {
    undo: 'पूर्ववत',
    redo: 'फिर से',
    fitWidth: 'फिट',
    saveApply: 'लागू करें',
    download: 'डाउनलोड',
    downloadPdf: 'एडिटेड PDF डाउनलोड',
    downloadSelected: 'चुने हुए पेज डाउनलोड',
    downloadZip: 'चुने पेज ZIP में',
    sendToPrint: 'स्मार्ट प्रिंट में भेजें',
    sendP2p: 'P2P से शेयर करें',
    openAnother: 'दूसरा PDF खोलें',
    unsavedTag: 'असहेजे बदलाव',
    savedTag: 'तैयार',
  },
  tools: {
    select: 'चुनें',
    text: 'टेक्स्ट जोड़ें',
    cover_replace: 'कवर और बदलें',
    image: 'इमेज',
    signature: 'हस्ताक्षर',
    highlight: 'हाइलाइट',
    underline: 'अंडरलाइन',
    strikethrough: 'स्ट्राइक',
    draw: 'ड्रॉ',
    note: 'नोट',
    rect: 'आयत',
    circle: 'वृत्त',
    line: 'रेखा',
    arrow: 'तीर',
    whiteout: 'व्हाइटआउट',
    redact: 'रिडैक्ट',
    form_text: 'टेक्स्ट फ़ील्ड',
    form_checkbox: 'चेकबॉक्स',
  },
  honestNotices: {
    overlayText:
      'जोड़ा गया टेक्स्ट और कवर-व-बदलें एडिटेबल ओवरले लेयर हैं। ये मूल एम्बेडेड फ़ॉन्ट स्ट्रीम को सीधे नहीं बदलते।',
    whiteoutVsRedact:
      'व्हाइटआउट केवल ऊपर से सफ़ेद कवर लगाता है। डेटा को स्थायी रूप से हटाने के लिए रिडैक्ट टूल उपयोग करें।',
    redactPermanent:
      'रिडैक्ट किए गए पेज एक्सपोर्ट पर इमेज में बर्न होकर स्थायी रूप से सुरक्षित किए जाते हैं ताकि छिपा टेक्स्ट कॉपी न हो सके।',
    officeUnavailable:
      'Word → PDF, PDF → Word और PDF → PowerPoint के लिए सर्वर इंजन (जैसे LibreOffice) चाहिए, जो इस ब्राउज़र-ओनली एडिटर में उपलब्ध नहीं है।',
    encryptAesNote:
      'ब्राउज़र में सीधे Web Crypto AES-256 (PDF 2.0 /V5 /R6) उपयोग होता है। एक पासवर्ड PDF खोलने को सुरक्षित करता है।',
    compareNote:
      'पेज संख्या, आकार और निकाले गए टेक्स्ट की लोकल तुलना होती है। विज़ुअल अंतर साइड-बाय-साइड प्रीव्यू में दिखता है।',
  },
  left: {
    thumbnails: 'पेज',
    outline: 'आउटलाइन',
    addBlank: 'खाली पेज',
    duplicate: 'डुप्लिकेट',
    delete: 'हटाएं',
    rotate: 'घुमाएं',
    noOutline: 'इस PDF में कोई बुकमार्क नहीं मिला।',
    dragHint: 'क्रम बदलने को पेज ड्रैग करें',
  },
  right: {
    inspector: 'गुण',
    noSelection: 'स्टाइल बदलने के लिए पेज पर कोई ऑब्जेक्ट चुनें या ऊपर से टूल चुनें।',
    textContent: 'टेक्स्ट',
    font: 'फ़ॉन्ट',
    size: 'आकार',
    color: 'रंग',
    bgColor: 'पृष्ठभूमि',
    opacity: 'अपारदर्शिता',
    rotation: 'घुमाव',
    stroke: 'बॉर्डर',
    fill: 'भरण',
    strokeWidth: 'मोटाई',
    aspectLock: 'अनुपात लॉक रखें',
    deleteObj: 'ऑब्जेक्ट हटाएं',
    pageSettings: 'सक्रिय पेज',
    cropMargins: 'क्रॉप मार्जिन (%)',
    applyCropAll: 'सभी पेजों पर लागू करें',
    findTitle: 'खोजें और बदलें (ओवरले)',
    findPlaceholder: 'टेक्स्ट खोजें…',
    replacePlaceholder: 'नया ओवरले टेक्स्ट…',
    findBtn: 'खोजें',
    replaceSelected: 'सभी मिलान कवर व बदलें',
    matchesFound: 'मिलान मिले',
  },
  sig: {
    title: 'हस्ताक्षर जोड़ें',
    drawTab: 'ड्रॉ करें',
    typeTab: 'टाइप करें',
    uploadTab: 'अपलोड करें',
    clear: 'साफ़ करें',
    typePlaceholder: 'अपना पूरा नाम लिखें',
    uploadBtn: 'हस्ताक्षर इमेज अपलोड करें (PNG/JPG/WebP)',
    insert: 'हस्ताक्षर लगाएं',
  },
  pagesPanel: {
    title: 'पेज प्रबंधन',
    mergeTitle: 'अतिरिक्त PDF मर्ज करें',
    mergeBtn: 'PDF दस्तावेज़ जोड़ें',
    splitTitle: 'विभाजित और निकालें',
    splitAllBtn: 'सभी पेज ZIP में बांटें',
    splitSelectedBtn: 'चुने हुए पेज ZIP में',
    extractSelectedBtn: 'चुने हुए पेज एक PDF में',
    pageNumbersTitle: 'एक्सपोर्ट पर पेज नंबर जोड़ें',
    enableNumbers: 'पेज नंबर शामिल करें',
  },
  formsPanel: {
    title: 'इंटरैक्टिव PDF फॉर्म',
    noFields: 'इस PDF में कोई मौजूदा AcroForm फ़ील्ड नहीं मिला।',
    addCustomHint: 'आप किसी भी पेज पर नया टेक्स्ट फ़ील्ड या चेकबॉक्स रख सकते हैं।',
    placeTextField: 'टेक्स्ट फ़ील्ड जोड़ें',
    placeCheckbox: 'चेकबॉक्स जोड़ें',
    saveFilled: 'भरा हुआ फॉर्म PDF डाउनलोड करें',
  },
  securityPanel: {
    protectTitle: 'पासवर्ड सुरक्षा (AES-256)',
    protectDesc: 'ऐसी एन्क्रिप्टेड कॉपी बनाएं जो खुलने पर पासवर्ड मांगेगी।',
    newPassword: 'पासवर्ड',
    confirmPassword: 'पासवर्ड की पुष्टि करें',
    protectDownload: 'एन्क्रिप्ट कर डाउनलोड करें',
    unlockTitle: 'अधिकृत PDF अनलॉक करें',
    unlockDesc: 'यदि पासवर्ड पता है तो मौजूदा दस्तावेज़ से सुरक्षा हटाएं।',
    unlockCurrent: 'अनलॉक PDF डाउनलोड करें',
    watermarkTitle: 'एक्सपोर्ट पर वॉटरमार्क जोड़ें',
    enableWatermark: 'वॉटरमार्क चालू करें',
    watermarkText: 'वॉटरमार्क टेक्स्ट',
    metadataTitle: 'PDF मेटाडेटा एडिटर',
    cleanupTitle: 'एनोटेशन और सफाई',
    removeAnnotations: 'एक्सपोर्ट पर मौजूदा एनोटेशन हटाएं',
    flattenAnnotations: 'फॉर्म व एनोटेशन फ्लैटन करें',
    compressTitle: 'PDF कम्प्रेस व ऑप्टिमाइज़',
    compressBtn: 'कम्प्रेस कर डाउनलोड करें',
    repairTitle: 'संरचना रिपेयर / रीबिल्ड',
    repairBtn: 'रीबिल्ड कर डाउनलोड करें',
  },
  convertPanel: {
    title: 'कन्वर्ज़न टूल्स',
    pdfToJpg: 'PDF से JPG (ZIP)',
    pdfToPng: 'PDF से PNG (ZIP)',
    pdfToText: 'PDF से टेक्स्ट (.txt)',
    pdfToCsv: 'टेबल निकालें CSV (Excel)',
    imgToPdf: 'इमेज / JPG / PNG से PDF',
    wordToPdf: 'Word से PDF',
    pdfToWord: 'PDF से Word',
    pdfToPpt: 'PDF से PowerPoint',
    comingSoonServer: 'जल्द उपलब्ध — सर्वर इंजन आवश्यक',
  },
  comparePanel: {
    title: 'दो PDF की तुलना',
    pickSecond: 'तुलना के लिए दूसरा PDF चुनें',
    summaryHeading: 'तुलना सारांश',
    pageCountDiff: 'पेज',
    textDiffHeading: 'टेक्स्ट अंतर',
    sameText: 'इस पेज के टेक्स्ट में कोई अंतर नहीं मिला।',
  },
  warnings: {
    unsavedLeave: 'DropX PDF एडिटर में असहेजे बदलाव हैं। क्या आप वाकई बाहर जाना चाहते हैं?',
    fileTooLarge: 'फ़ाइल 100 MB सीमा से बड़ी है।',
    invalidFileType: 'कृपया एक मान्य PDF फ़ाइल चुनें।',
    tooManyPages: 'मोबाइल सुरक्षा के लिए यह PDF 200 पेजों की सीमा से अधिक है।',
    wrongPassword: 'गलत पासवर्ड। कृपया फिर से जांचें।',
    passwordMismatch: 'दोनों पासवर्ड मेल नहीं खाते।',
    minPasswordLen: 'कम से कम 4 अक्षरों का पासवर्ड दर्ज करें।',
  },
};

export function getPdfEditorCopy(lang: 'en' | 'hi'): PdfEditorCopy {
  return lang === 'hi' ? HI : EN;
}
