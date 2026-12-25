import {z} from 'zod';

const cleanText = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001F\u007F]/g, '').trim())
    .refine((s) => s.length <= max, {message: `Must be at most ${max} characters.`});

export const registerCentreSchema = z.object({
  centreName: cleanText(120).refine((s) => s.length >= 2, 'Centre name is required (min 2 chars).'),
  ownerName: cleanText(100).refine((s) => s.length >= 2, 'Owner/operator name is required.'),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(160),
  address: cleanText(280).default(''),
  state: cleanText(80).refine((s) => s.length >= 2, 'State is required.'),
  district: cleanText(80).refine((s) => s.length >= 2, 'District is required.'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,40}$/, 'Username must be 3–40 chars (letters, digits, ., _, -).'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  upiId: z
    .string()
    .trim()
    .refine(
      (s) => s === '' || /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(s),
      'Enter a valid UPI ID (e.g. name@okaxis) or leave blank.'
    )
    .optional(),
});

export const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(2).max(160),
  password: z.string().min(1).max(128),
});

export const adminSetupSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,40}$/, 'Admin username must be 3–40 chars.')
    .default('superadmin'),
  email: z.string().trim().toLowerCase().email('Enter a valid admin email.').max(160),
  fullName: cleanText(100).default('DropX Super Admin'),
  password: z.string().min(10, 'Admin password must be at least 10 characters.').max(128),
});

export const updateProfileSchema = z.object({
  centreName: cleanText(120).refine((s) => s.length >= 2).optional(),
  ownerName: cleanText(100).refine((s) => s.length >= 2).optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.')
    .optional(),
  address: cleanText(280).optional(),
  state: cleanText(80).optional(),
  district: cleanText(80).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export const upiConfigSchema = z.object({
  upiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/, 'Enter a valid UPI ID (e.g. name@okaxis).'),
  merchantDisplayName: cleanText(120).refine(
    (s) => s.length >= 2,
    'Merchant display name is required.'
  ),
  bankDisplayLabel: cleanText(120).default(''),
  qrMode: z.enum(['DYNAMIC_PROVIDER', 'STATIC_UPI']).default('STATIC_UPI'),
  paymentInstructions: cleanText(400).default(''),
  status: z.enum(['DRAFT', 'ACTIVE', 'PAUSED']).default('ACTIVE'),
});

// Authoritative service catalog for server-side amount calculation (never blindly trust client amount)
export const CSC_SERVICE_CATALOG: Readonly<
  Record<
    string,
    {labelEn: string; labelHi: string; unitLabel: string; basePaise: number; allowCustomAmount: boolean}
  >
> = {
  PRINT_BW: {
    labelEn: 'Black & White Print',
    labelHi: 'ब्लैक एंड व्हाइट प्रिंट',
    unitLabel: 'page',
    basePaise: 200,
    allowCustomAmount: false,
  },
  PRINT_COLOR: {
    labelEn: 'Color Print',
    labelHi: 'कलर प्रिंट',
    unitLabel: 'page',
    basePaise: 1000,
    allowCustomAmount: false,
  },
  DOCUMENT_SCAN: {
    labelEn: 'Document Scanning & PDF',
    labelHi: 'दस्तावेज़ स्कैनिंग व PDF',
    unitLabel: 'page',
    basePaise: 1500,
    allowCustomAmount: false,
  },
  LAMINATION_COPY: {
    labelEn: 'Lamination / Copy',
    labelHi: 'लैमिनेशन / कॉपी',
    unitLabel: 'copy',
    basePaise: 3000,
    allowCustomAmount: false,
  },
  ONLINE_FORM: {
    labelEn: 'Online Form Assistance',
    labelHi: 'ऑनलाइन फॉर्म सहायता',
    unitLabel: 'form',
    basePaise: 5000,
    allowCustomAmount: false,
  },
  CUSTOM_CSC: {
    labelEn: 'Custom CSC Service Fee',
    labelHi: 'अन्य CSC सेवा शुल्क',
    unitLabel: 'order',
    basePaise: 5000,
    allowCustomAmount: true,
  },
};

export const createOrderSchema = z.object({
  cscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,32}$/, 'Invalid CSC code.'),
  serviceType: z.string().trim().toUpperCase().default('OTHER_CSC'),
  serviceDescription: cleanText(240).default(''),
  quantity: z.coerce.number().int().min(1).max(200).default(1),
  // Server validates unit amount strictly within safe INR range (₹1 to ₹50,000)
  amountInr: z.coerce.number().finite().min(1, 'Minimum amount is ₹1.').max(50000, 'Maximum order amount is ₹50,000.').optional(),
  customerName: cleanText(100).default('Walk-in Customer'),
  customerMobile: z
    .string()
    .trim()
    .refine((s) => s === '' || /^[6-9]\d{9}$/.test(s), 'Enter a valid 10-digit mobile number or leave blank.')
    .default(''),
  printJobRef: cleanText(64).optional(),
  idempotencyKey: cleanText(96).refine((s) => s.length >= 6, 'Idempotency key must be at least 6 chars.'),
});

export const submitUtrSchema = z.object({
  utrReference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{6,40}$/, 'Enter a valid UTR / transaction reference (6–40 alphanumeric chars).'),
  notes: cleanText(300).default(''),
});

export const manualDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'INFO_REQUESTED']),
  reason: cleanText(280).refine((s) => s.length >= 3, 'Please provide a clear reason (min 3 chars).'),
  notes: cleanText(400).default(''),
  utrReference: z.string().trim().toUpperCase().max(40).optional(),
  confirmDuplicateOverride: z.boolean().default(false),
});

export const createRefundSchema = z.object({
  orderId: z.string().uuid('Invalid order ID.'),
  refundAmountInr: z.coerce.number().finite().min(1).max(50000),
  reason: cleanText(280).refine((s) => s.length >= 3, 'Refund reason is required.'),
  refundMode: z.enum(['PROVIDER_API', 'MANUAL_COUNTER']).default('MANUAL_COUNTER'),
});

export const updateRefundStatusSchema = z.object({
  status: z.enum(['PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED']),
  providerRefundRef: cleanText(120).optional(),
});

export const adminCentreStatusSchema = z.object({
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED']),
  reason: cleanText(280).default(''),
});

export const testSimulateSchema = z.object({
  outcome: z.enum(['PAID', 'FAILED']),
  utrReference: z.string().trim().toUpperCase().max(40).optional(),
});

export function calculateAuthoritativeAmountPaise(input: {
  serviceType: string;
  quantity: number;
  amountInr?: number;
}): number {
  const catalog = CSC_SERVICE_CATALOG[input.serviceType] || CSC_SERVICE_CATALOG.CUSTOM_CSC;
  if (input.amountInr !== undefined && catalog.allowCustomAmount) {
    return Math.round(input.amountInr * 100);
  }
  return catalog.basePaise * Math.max(1, input.quantity);
}
