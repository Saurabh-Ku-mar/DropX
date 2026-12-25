export interface CscWorkspaceCopy {
  title: string;
  subtitle: string;
  menus: {
    file: string;
    edit: string;
    view: string;
    pages: string;
    print: string;
  };
  fileMenu: {
    openFile: string;
    mergePdfs: string;
    saveCopy: string;
    exportPassportPdf: string;
    sendSmartPrint: string;
    clearWorkspace: string;
  };
  editMenu: {
    undo: string;
    redo: string;
    addText: string;
    addImage: string;
    addSignature: string;
    resetAdjust: string;
  };
  viewMenu: {
    zoomIn: string;
    zoomOut: string;
    fitScreen: string;
    actualSize: string;
    toggleLeft: string;
    toggleRight: string;
    fullScreen: string;
  };
  pagesMenu: {
    addBlank: string;
    duplicate: string;
    rotate90: string;
    deletePage: string;
    splitZip: string;
  };
  printMenu: {
    openPreview: string;
    browserPrint: string;
  };
  tabs: {
    editor: string;
    passport: string;
    printPreview: string;
  };
  empty: {
    heading: string;
    desc: string;
    openBtn: string;
    sampleNote: string;
    pdfHint: string;
    imgHint: string;
  };
  statusBar: {
    originalSafe: string;
    customerJob: string;
    pageLabel: string;
    agentOnline: string;
    agentOffline: string;
    localMode: string;
    onlineMode: string;
  };
  printPanel: {
    title: string;
    paperSize: string;
    customWidth: string;
    customHeight: string;
    orientation: string;
    portrait: string;
    landscape: string;
    colorMode: string;
    color: string;
    grayscale: string;
    sides: string;
    singleSided: string;
    duplex: string;
    copies: string;
    pageRange: string;
    allPages: string;
    rangePages: string;
    margins: string;
    scaling: string;
    fitToPage: string;
    actualSize: string;
    quality: string;
    printer: string;
    confirmAndPrint: string;
    sendToQueue: string;
    browserPrintBtn: string;
    confirmTitle: string;
    confirmDesc: string;
    confirmAction: string;
    cancel: string;
  };
  imagePanel: {
    cropRotate: string;
    resize: string;
    adjustments: string;
    brightness: string;
    contrast: string;
    saturation: string;
    grayscale: string;
    background: string;
    bgNote: string;
    tolerance: string;
    formatExport: string;
    saveImage: string;
    convertToPdf: string;
    passportMaker: string;
    enablePassport: string;
    exportPassportPdf: string;
    exportPassportPng: string;
  };
}

const EN: CscWorkspaceCopy = {
  title: 'CSC Document & Image Studio',
  subtitle: 'Desktop-style PDF editing, photo & passport sheet maker, and print preparation.',
  menus: {
    file: 'File',
    edit: 'Edit',
    view: 'View',
    pages: 'Pages',
    print: 'Print',
  },
  fileMenu: {
    openFile: 'Open PDF or Image…',
    mergePdfs: 'Merge Additional PDFs…',
    saveCopy: 'Save Edited Copy',
    exportPassportPdf: 'Export Passport Sheet PDF',
    sendSmartPrint: 'Hand off to Smart Print',
    clearWorkspace: 'Close Document',
  },
  editMenu: {
    undo: 'Undo',
    redo: 'Redo',
    addText: 'Add Text Overlay',
    addImage: 'Insert Image',
    addSignature: 'Insert Signature',
    resetAdjust: 'Reset Image Adjustments',
  },
  viewMenu: {
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    fitScreen: 'Fit to Screen',
    actualSize: 'Actual Size (100%)',
    toggleLeft: 'Toggle Thumbnails Panel',
    toggleRight: 'Toggle Properties Panel',
    fullScreen: 'Toggle Full Screen',
  },
  pagesMenu: {
    addBlank: 'Insert Blank Page',
    duplicate: 'Duplicate Active Page',
    rotate90: 'Rotate Page 90°',
    deletePage: 'Delete Active Page',
    splitZip: 'Split All Pages (ZIP)',
  },
  printMenu: {
    openPreview: 'Open Print Preview',
    browserPrint: 'Print via Browser Dialog',
  },
  tabs: {
    editor: 'Edit',
    passport: 'Passport Sheet',
    printPreview: 'Print Preview',
  },
  empty: {
    heading: 'Drop a customer PDF or photo to begin',
    desc: 'Supports PDF documents, JPG, PNG, and WebP images. Original customer files are never overwritten.',
    openBtn: 'Open PDF or Image',
    sampleNote: '100% browser-local processing · works in both Local Wi-Fi and Online modes.',
    pdfHint: 'PDF Editor: thumbnails, text, images, signatures, merge, split, crop, rotate & print prep.',
    imgHint: 'Image Studio: crop, resize, brightness, contrast, background tools, format convert & A4 passport sheets.',
  },
  statusBar: {
    originalSafe: 'Original preserved · separate edited output',
    customerJob: 'Customer Job',
    pageLabel: 'Page',
    agentOnline: 'Print Agent Connected',
    agentOffline: 'Print Agent Standby',
    localMode: 'Local Wi-Fi',
    onlineMode: 'Online P2P',
  },
  printPanel: {
    title: 'Advanced Print Preparation',
    paperSize: 'Paper Size',
    customWidth: 'Width (mm)',
    customHeight: 'Height (mm)',
    orientation: 'Orientation',
    portrait: 'Portrait',
    landscape: 'Landscape',
    colorMode: 'Color',
    color: 'Color',
    grayscale: 'Grayscale / B&W',
    sides: 'Sides',
    singleSided: 'Single-sided',
    duplex: 'Duplex (Double-sided)',
    copies: 'Copies',
    pageRange: 'Pages',
    allPages: 'All Pages',
    rangePages: 'Range (e.g. 1-3, 5)',
    margins: 'Margins (mm)',
    scaling: 'Scaling',
    fitToPage: 'Fit to Page',
    actualSize: 'Actual Size (100%)',
    quality: 'Print Quality',
    printer: 'Target Windows Printer',
    confirmAndPrint: 'Confirm & Queue Print Job',
    sendToQueue: 'Prepare for Smart Print',
    browserPrintBtn: 'Browser Print',
    confirmTitle: 'Confirm Print Dispatch',
    confirmDesc:
      'Please verify all printer settings below. A separate edited output file will be queued while preserving the customer’s original file untouched.',
    confirmAction: 'Confirm & Send to Printer',
    cancel: 'Cancel',
  },
  imagePanel: {
    cropRotate: 'Crop & Rotate',
    resize: 'Resize Dimensions (px)',
    adjustments: 'Brightness, Contrast & Color',
    brightness: 'Brightness',
    contrast: 'Contrast',
    saturation: 'Saturation',
    grayscale: 'Grayscale',
    background: 'Background Tool',
    bgNote: 'Edge flood-fill works best on clean, uniform studio photo backgrounds (100% local).',
    tolerance: 'Color Tolerance',
    formatExport: 'Format & Save Edited Copy',
    saveImage: 'Save Edited Image',
    convertToPdf: 'Save as PDF',
    passportMaker: 'Passport Photo Maker',
    enablePassport: 'Layout multiple passport photos on sheet',
    exportPassportPdf: 'Save Passport Sheet PDF',
    exportPassportPng: 'Save Sheet Image',
  },
};

const HI: CscWorkspaceCopy = {
  title: 'CSC डॉक्यूमेंट व इमेज स्टूडियो',
  subtitle: 'कंप्यूटर-स्टाइल PDF एडिटिंग, फोटो व पासपोर्ट शीट मेकर और एडवांस्ड प्रिंट प्रीव्यू।',
  menus: {
    file: 'फ़ाइल',
    edit: 'एडिट',
    view: 'व्यू',
    pages: 'पेज',
    print: 'प्रिंट',
  },
  fileMenu: {
    openFile: 'PDF या इमेज खोलें…',
    mergePdfs: 'अतिरिक्त PDF मर्ज करें…',
    saveCopy: 'एडिटेड कॉपी सेव करें',
    exportPassportPdf: 'पासपोर्ट शीट PDF सेव करें',
    sendSmartPrint: 'स्मार्ट प्रिंट में भेजें',
    clearWorkspace: 'दस्तावेज़ बंद करें',
  },
  editMenu: {
    undo: 'पूर्ववत (Undo)',
    redo: 'फिर से (Redo)',
    addText: 'टेक्स्ट जोड़ें',
    addImage: 'इमेज जोड़ें',
    addSignature: 'हस्ताक्षर जोड़ें',
    resetAdjust: 'इमेज सेटिंग रीसेट',
  },
  viewMenu: {
    zoomIn: 'ज़ूम इन',
    zoomOut: 'ज़ूम आउट',
    fitScreen: 'स्क्रीन पर फिट',
    actualSize: 'असली आकार (100%)',
    toggleLeft: 'थंबनेल पैनल दिखाएं/छिपाएं',
    toggleRight: 'प्रॉपर्टीज़ पैनल दिखाएं/छिपाएं',
    fullScreen: 'फुल स्क्रीन',
  },
  pagesMenu: {
    addBlank: 'खाली पेज जोड़ें',
    duplicate: 'पेज डुप्लिकेट करें',
    rotate90: '90° घुमाएं',
    deletePage: 'पेज हटाएं',
    splitZip: 'सभी पेज ZIP में बांटें',
  },
  printMenu: {
    openPreview: 'प्रिंट प्रीव्यू खोलें',
    browserPrint: 'ब्राउज़र से प्रिंट करें',
  },
  tabs: {
    editor: 'एडिट',
    passport: 'पासपोर्ट शीट',
    printPreview: 'प्रिंट प्रीव्यू',
  },
  empty: {
    heading: 'शुरू करने के लिए ग्राहक की PDF या फोटो यहाँ खोलें',
    desc: 'PDF, JPG, PNG और WebP समर्थित। ग्राहक की मूल फ़ाइल कभी ओवरराइट नहीं होती।',
    openBtn: 'PDF या इमेज खोलें',
    sampleNote: '100% ब्राउज़र-लोकल प्रोसेसिंग · लोकल वाई-फाई व ऑनलाइन दोनों मोड में काम करता है।',
    pdfHint: 'PDF एडिटर: थंबनेल, टेक्स्ट, इमेज, हस्ताक्षर, मर्ज, स्प्लिट, क्रॉप, रोटेट व प्रिंट प्रीव्यू।',
    imgHint: 'इमेज स्टूडियो: क्रॉप, रीसाइज़, ब्राइटनेस, कंट्रास्ट, बैकग्राउंड टूल, फॉर्मेट बदलें व A4 पासपोर्ट शीट।',
  },
  statusBar: {
    originalSafe: 'मूल फ़ाइल सुरक्षित · अलग एडिटेड कॉपी',
    customerJob: 'ग्राहक जॉब',
    pageLabel: 'पेज',
    agentOnline: 'प्रिंट एजेंट कनेक्टेड',
    agentOffline: 'प्रिंट एजेंट प्रतीक्षा में',
    localMode: 'लोकल वाई-फाई',
    onlineMode: 'ऑनलाइन P2P',
  },
  printPanel: {
    title: 'एडवांस्ड प्रिंट तैयारी',
    paperSize: 'पेपर साइज',
    customWidth: 'चौड़ाई (mm)',
    customHeight: 'ऊंचाई (mm)',
    orientation: 'ओरिएंटेशन',
    portrait: 'पोर्ट्रेट (खड़ा)',
    landscape: 'लैंडस्केप (आड़ा)',
    colorMode: 'रंग',
    color: 'रंगीन (Color)',
    grayscale: 'ग्रेस्केल / B&W',
    sides: 'साइड',
    singleSided: 'सिंगल-साइड',
    duplex: 'डुप्लेक्स (दोनों तरफ)',
    copies: 'कॉपी संख्या',
    pageRange: 'पेज',
    allPages: 'सभी पेज',
    rangePages: 'रेंज (जैसे 1-3, 5)',
    margins: 'मार्जिन (mm)',
    scaling: 'स्केलिंग',
    fitToPage: 'पेज पर फिट',
    actualSize: 'असली आकार (100%)',
    quality: 'प्रिंट क्वालिटी',
    printer: 'Windows प्रिंटर चुनें',
    confirmAndPrint: 'पुष्टि करें व प्रिंट कतार में भेजें',
    sendToQueue: 'स्मार्ट प्रिंट में भेजें',
    browserPrintBtn: 'ब्राउज़र प्रिंट',
    confirmTitle: 'प्रिंट भेजने की पुष्टि करें',
    confirmDesc:
      'कृपया नीचे सभी प्रिंटर सेटिंग जांच लें। मूल ग्राहक फ़ाइल सुरक्षित रहेगी और अलग एडिटेड कॉपी प्रिंट कतार में जाएगी।',
    confirmAction: 'पुष्टि कर प्रिंटर पर भेजें',
    cancel: 'रद्द करें',
  },
  imagePanel: {
    cropRotate: 'क्रॉप और रोटेट',
    resize: 'आकार बदलें (px)',
    adjustments: 'ब्राइटनेस, कंट्रास्ट व रंग',
    brightness: 'ब्राइटनेस',
    contrast: 'कंट्रास्ट',
    saturation: 'सैचुरेशन',
    grayscale: 'ग्रेस्केल',
    background: 'बैकग्राउंड टूल',
    bgNote: 'साफ़ और एक-रंग स्टूडियो बैकग्राउंड पर सबसे अच्छा काम करता है (100% लोकल)।',
    tolerance: 'कलर टॉलरेंस',
    formatExport: 'फॉर्मेट बदलें व सेव करें',
    saveImage: 'एडिटेड इमेज सेव करें',
    convertToPdf: 'PDF में सेव करें',
    passportMaker: 'पासपोर्ट फोटो मेकर',
    enablePassport: 'एक शीट पर कई पासपोर्ट फोटो लगाएं',
    exportPassportPdf: 'पासपोर्ट शीट PDF सेव करें',
    exportPassportPng: 'शीट इमेज सेव करें',
  },
};

export function getCscWorkspaceCopy(lang: 'en' | 'hi'): CscWorkspaceCopy {
  return lang === 'hi' ? HI : EN;
}
