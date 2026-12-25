import type {PaymentOrderStatus, VerificationMode} from './upiApi';

export interface UpiCopyBundle {
  brand: string;
  subtitle: string;
  testModeTitle: string;
  testModeDesc: string;
  memoryStorageNote: string;
  navPay: string;
  navDashboard: string;
  navAdmin: string;
  lookupTitle: string;
  lookupPlaceholder: string;
  lookupBtn: string;
  createTitle: string;
  centreLabel: string;
  centreCodeFallback: string;
  noCentresTitle: string;
  noCentresDesc: string;
  registerCentreCta: string;
  serviceLabel: string;
  qtyLabel: string;
  amountLabel: string;
  amountHint: string;
  descLabel: string;
  printRefLabel: string;
  customerNameLabel: string;
  customerMobileLabel: string;
  createOrderBtn: string;
  creatingBtn: string;
  qrTitle: string;
  qrNotVerifiedNote: string;
  orderNumberLabel: string;
  copyBtn: string;
  copiedBtn: string;
  refreshStatusBtn: string;
  newOrderBtn: string;
  utrSectionTitle: string;
  utrSectionDesc: string;
  utrInputLabel: string;
  utrNotesLabel: string;
  utrSubmitBtn: string;
  utrDuplicateWarn: string;
  testSimTitle: string;
  testSimDesc: string;
  simPaidBtn: string;
  simFailBtn: string;
  openUpiAppBtn: string;
  verificationLabels: Record<VerificationMode, string>;
  statusLabels: Record<PaymentOrderStatus, string>;
}

const EN_COPY: UpiCopyBundle = {
  brand: 'DropX UPI',
  subtitle:
    'Multi-centre UPI payment orders, QR checkout, manual UTR review, and refund tracking for DropX CSC centres.',
  testModeTitle: 'TEST MODE — No Real Money Moves',
  testModeDesc:
    'Live payment gateway credentials are not connected yet. Orders use simulated test verification only and are never treated as real bank settlements.',
  memoryStorageNote:
    'Running in temporary in-memory preview storage (Neon DATABASE_URL is not configured in this environment).',
  navPay: 'Customer Checkout',
  navDashboard: 'CSC Dashboard',
  navAdmin: 'Super-Admin',
  lookupTitle: 'Check Order Status',
  lookupPlaceholder: 'DXU-YYYYMMDD-XXXXXX',
  lookupBtn: 'Check',
  createTitle: 'Create UPI Payment Order',
  centreLabel: 'CSC Centre',
  centreCodeFallback: 'Or enter CSC Code manually (e.g. CSC-AB1234)',
  noCentresTitle: 'No CSC centres registered yet',
  noCentresDesc:
    'Register your first CSC centre from the Operator Dashboard to generate a unique CSC code and configure UPI details.',
  registerCentreCta: 'Register CSC Centre',
  serviceLabel: 'Service Type',
  qtyLabel: 'Quantity',
  amountLabel: 'Amount (INR)',
  amountHint: 'For preset services, the server calculates the authoritative total from quantity.',
  descLabel: 'Service Note (optional)',
  printRefLabel: 'Print Token / Job Ref (optional)',
  customerNameLabel: 'Customer Name',
  customerMobileLabel: 'Customer Mobile (10 digits)',
  createOrderBtn: 'Generate Payment Order & QR',
  creatingBtn: 'Creating order…',
  qrTitle: 'Scan QR or Pay via UPI',
  qrNotVerifiedNote:
    'QR generated — payment is NOT verified yet. Do not hand over completed services solely based on a screenshot.',
  orderNumberLabel: 'Order Number',
  copyBtn: 'Copy',
  copiedBtn: 'Copied',
  refreshStatusBtn: 'Refresh Status',
  newOrderBtn: 'New Order',
  utrSectionTitle: 'Already paid? Submit UTR / Reference',
  utrSectionDesc:
    'Submitting a 12-digit UTR moves this order to MANUAL REVIEW. It does NOT automatically mark the order as paid.',
  utrInputLabel: 'UTR / UPI Reference Number',
  utrNotesLabel: 'Note (optional)',
  utrSubmitBtn: 'Submit for Manual Review',
  utrDuplicateWarn: 'Warning: this UTR appears on another order. Operator must double-check the bank statement.',
  testSimTitle: 'TEST MODE Controls',
  testSimDesc: 'Visible only while TEST MODE is active. Signs a mock webhook to exercise the verification flow.',
  simPaidBtn: 'Simulate Verified Paid (TEST)',
  simFailBtn: 'Simulate Failed (TEST)',
  openUpiAppBtn: 'Open UPI App',
  verificationLabels: {
    NONE: 'Not verified',
    AUTO_PROVIDER: 'Provider verified',
    MANUAL_OPERATOR: 'Manual operator approval',
    TEST_SIMULATED: 'TEST MODE simulated',
  },
  statusLabels: {
    CREATED: 'Created',
    PENDING: 'Pending',
    PROCESSING: 'Processing',
    PAID: 'Paid',
    FAILED: 'Failed',
    EXPIRED: 'Expired',
    MANUAL_REVIEW: 'Manual Review',
    REFUNDED: 'Refunded',
  },
};

const HI_COPY: UpiCopyBundle = {
  brand: 'DropX UPI',
  subtitle:
    'DropX CSC केंद्रों के लिए मल्टी-सेंटर UPI पेमेंट ऑर्डर, QR चेकआउट, मैनुअल UTR जांच और रिफंड ट्रैकिंग।',
  testModeTitle: 'TEST MODE — असली पैसा नहीं कटता',
  testModeDesc:
    'अभी लाइव पेमेंट गेटवे जुड़ा नहीं है। ऑर्डर केवल टेस्ट सत्यापन का उपयोग करते हैं और वास्तविक बैंक भुगतान नहीं हैं।',
  memoryStorageNote:
    'अस्थायी इन-मेमोरी प्रीव्यू स्टोरेज चालू है (इस वातावरण में Neon DATABASE_URL सेट नहीं है)।',
  navPay: 'ग्राहक भुगतान',
  navDashboard: 'CSC डैशबोर्ड',
  navAdmin: 'सुपर-एडमिन',
  lookupTitle: 'ऑर्डर स्थिति देखें',
  lookupPlaceholder: 'DXU-YYYYMMDD-XXXXXX',
  lookupBtn: 'जांचें',
  createTitle: 'UPI पेमेंट ऑर्डर बनाएं',
  centreLabel: 'CSC केंद्र',
  centreCodeFallback: 'या CSC कोड दर्ज करें (जैसे CSC-AB1234)',
  noCentresTitle: 'अभी कोई CSC केंद्र पंजीकृत नहीं है',
  noCentresDesc:
    'यूनिक CSC कोड और UPI विवरण सेट करने के लिए ऑपरेटर डैशबोर्ड से पहला CSC केंद्र रजिस्टर करें।',
  registerCentreCta: 'CSC केंद्र रजिस्टर करें',
  serviceLabel: 'सेवा का प्रकार',
  qtyLabel: 'संख्या',
  amountLabel: 'राशि (INR)',
  amountHint: 'तय सेवाओं के लिए अंतिम राशि सर्वर मात्रा के अनुसार स्वतः गणना करता है।',
  descLabel: 'सेवा विवरण (वैकल्पिक)',
  printRefLabel: 'प्रिंट टोकन / जॉब रेफ (वैकल्पिक)',
  customerNameLabel: 'ग्राहक का नाम',
  customerMobileLabel: 'मोबाइल नंबर (10 अंक)',
  createOrderBtn: 'पेमेंट ऑर्डर और QR बनाएं',
  creatingBtn: 'ऑर्डर बन रहा है…',
  qrTitle: 'QR स्कैन करें या UPI से भुगतान करें',
  qrNotVerifiedNote:
    'QR जनरेट हुआ है — भुगतान अभी सत्यापित नहीं है। केवल स्क्रीनशॉट देखकर भुगतान पक्का न मानें।',
  orderNumberLabel: 'ऑर्डर नंबर',
  copyBtn: 'कॉपी',
  copiedBtn: 'कॉपी हुआ',
  refreshStatusBtn: 'स्थिति रिफ्रेश करें',
  newOrderBtn: 'नया ऑर्डर',
  utrSectionTitle: 'भुगतान हो गया? UTR / रेफरेंस दर्ज करें',
  utrSectionDesc:
    'UTR सबमिट करने से ऑर्डर मैनुअल समीक्षा में जाता है। यह स्वतः PAID नहीं माना जाता।',
  utrInputLabel: 'UTR / UPI रेफरेंस नंबर',
  utrNotesLabel: 'नोट (वैकल्पिक)',
  utrSubmitBtn: 'मैनुअल समीक्षा हेतु भेजें',
  utrDuplicateWarn: 'चेतावनी: यह UTR पहले किसी अन्य ऑर्डर में दिख चुका है। ऑपरेटर बैंक स्टेटमेंट की जांच करें।',
  testSimTitle: 'TEST MODE नियंत्रण',
  testSimDesc: 'केवल TEST MODE में उपलब्ध। यह सत्यापन फ्लो जांचने के लिए सिम्युलेटेड वेबहुक भेजता है।',
  simPaidBtn: 'भुगतान सफल सिम्युलेट करें (TEST)',
  simFailBtn: 'विफल सिम्युलेट करें (TEST)',
  openUpiAppBtn: 'UPI ऐप खोलें',
  verificationLabels: {
    NONE: 'सत्यापित नहीं',
    AUTO_PROVIDER: 'प्रोवाइडर द्वारा सत्यापित',
    MANUAL_OPERATOR: 'ऑपरेटर मैनुअल स्वीकृति',
    TEST_SIMULATED: 'TEST MODE सिम्युलेटेड',
  },
  statusLabels: {
    CREATED: 'बनाया गया',
    PENDING: 'लंबित',
    PROCESSING: 'प्रक्रिया में',
    PAID: 'भुगतान पूर्ण',
    FAILED: 'विफल',
    EXPIRED: 'समाप्त',
    MANUAL_REVIEW: 'मैनुअल समीक्षा',
    REFUNDED: 'रिफंडेड',
  },
};

export function getUpiCopy(lang: 'en' | 'hi'): UpiCopyBundle {
  return lang === 'hi' ? HI_COPY : EN_COPY;
}
