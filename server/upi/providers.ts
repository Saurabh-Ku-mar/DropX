import crypto from 'node:crypto';
import type {PaymentOrderRecord, PaymentProviderRecord, RefundRecord} from './types.ts';

export interface ProviderCreateOrderResult {
  providerOrderId: string;
  qrPayload: string;
  isTestMode: boolean;
}

export interface ProviderStatusResult {
  status: 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED';
  providerTransactionId?: string;
  utrReference?: string;
  amountPaise?: number;
  rawSanitized: Record<string, unknown>;
}

export interface NormalizedWebhookEvent {
  eventId: string;
  providerOrderId?: string;
  orderNumber?: string;
  providerTransactionId?: string;
  utrReference?: string;
  cscCode?: string;
  amountPaise?: number;
  currency?: string;
  status: 'PAID' | 'FAILED' | 'PROCESSING';
  sanitizedPayload: Record<string, unknown>;
}

export interface ProviderRefundResult {
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED';
  providerRefundRef?: string;
  note: string;
}

export interface PaymentProviderAdapter {
  readonly providerKey: string;
  readonly displayName: string;
  readonly mode: 'TEST' | 'LIVE';
  readonly supportsDynamicQr: boolean;
  readonly supportsRefunds: boolean;
  isConfigured(): boolean;
  createOrder(params: {
    order: PaymentOrderRecord;
    upiId: string;
    merchantDisplayName: string;
  }): Promise<ProviderCreateOrderResult>;
  fetchPaymentStatus(order: PaymentOrderRecord): Promise<ProviderStatusResult>;
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean;
  parseWebhookPayload(rawBody: Buffer): NormalizedWebhookEvent;
  initiateRefund(refund: RefundRecord, order: PaymentOrderRecord): Promise<ProviderRefundResult>;
}

// Ephemeral in-memory HMAC secret used strictly for test-mode webhook signature checks when env is unset
const EPHEMERAL_TEST_SECRET = crypto.randomBytes(24).toString('hex');

export function getTestWebhookSecret(): string {
  const fromEnv = process.env.UPI_TEST_WEBHOOK_SECRET?.trim();
  return fromEnv && fromEnv.length >= 8 ? fromEnv : EPHEMERAL_TEST_SECRET;
}

function timingSafeHexMatch(computedHex: string, providedHex: string): boolean {
  if (!providedHex || !/^[a-f0-9]+$/i.test(providedHex)) return false;
  const a = Buffer.from(computedHex, 'hex');
  const b = Buffer.from(providedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const raw = headers[name.toLowerCase()];
  if (Array.isArray(raw)) return String(raw[0] || '').trim();
  return String(raw || '').trim();
}

export class TestModeProviderAdapter implements PaymentProviderAdapter {
  public readonly providerKey = 'test_mode';
  public readonly displayName = 'TEST MODE (Simulation Only)';
  public readonly mode = 'TEST' as const;
  public readonly supportsDynamicQr = true;
  public readonly supportsRefunds = true;

  public isConfigured(): boolean {
    return true;
  }

  public async createOrder(params: {
    order: PaymentOrderRecord;
    upiId: string;
    merchantDisplayName: string;
  }): Promise<ProviderCreateOrderResult> {
    const providerOrderId = `test_ord_${params.order.orderNumber}`;
    const pa = encodeURIComponent(params.upiId || 'testmode@dropx.local');
    const pn = encodeURIComponent(params.merchantDisplayName || 'DropX Test Mode');
    const am = (params.order.amountPaise / 100).toFixed(2);
    const tr = encodeURIComponent(params.order.orderNumber);
    const tn = encodeURIComponent(`TEST ONLY ${params.order.orderNumber}`);
    return {
      providerOrderId,
      qrPayload: `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tr=${tr}&tn=${tn}`,
      isTestMode: true,
    };
  }

  public async fetchPaymentStatus(order: PaymentOrderRecord): Promise<ProviderStatusResult> {
    return {
      status:
        order.status === 'PAID'
          ? 'PAID'
          : order.status === 'FAILED'
            ? 'FAILED'
            : order.status === 'PROCESSING'
              ? 'PROCESSING'
              : 'PENDING',
      amountPaise: order.amountPaise,
      rawSanitized: {mode: 'TEST', orderNumber: order.orderNumber, note: 'No real bank call made.'},
    };
  }

  public verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const provided = getHeader(headers, 'x-dropx-webhook-signature');
    const computed = crypto
      .createHmac('sha256', getTestWebhookSecret())
      .update(rawBody)
      .digest('hex');
    return timingSafeHexMatch(computed, provided);
  }

  public parseWebhookPayload(rawBody: Buffer): NormalizedWebhookEvent {
    const parsed = JSON.parse(rawBody.toString('utf-8')) as Record<string, unknown>;
    const rawStatus = String(parsed.status || '').toUpperCase();
    const status: 'PAID' | 'FAILED' | 'PROCESSING' =
      rawStatus === 'PAID' ? 'PAID' : rawStatus === 'FAILED' ? 'FAILED' : 'PROCESSING';
    return {
      eventId: String(parsed.eventId || ''),
      providerOrderId: typeof parsed.providerOrderId === 'string' ? parsed.providerOrderId : undefined,
      orderNumber: typeof parsed.orderNumber === 'string' ? parsed.orderNumber : undefined,
      providerTransactionId:
        typeof parsed.providerTransactionId === 'string' ? parsed.providerTransactionId : undefined,
      utrReference: typeof parsed.utrReference === 'string' ? parsed.utrReference : undefined,
      cscCode: typeof parsed.cscCode === 'string' ? parsed.cscCode : undefined,
      amountPaise: typeof parsed.amountPaise === 'number' ? parsed.amountPaise : undefined,
      currency: typeof parsed.currency === 'string' ? parsed.currency.toUpperCase() : 'INR',
      status,
      sanitizedPayload: {
        eventId: String(parsed.eventId || ''),
        orderNumber: typeof parsed.orderNumber === 'string' ? parsed.orderNumber : undefined,
        status,
        amountPaise: typeof parsed.amountPaise === 'number' ? parsed.amountPaise : undefined,
        mode: 'TEST',
      },
    };
  }

  public async initiateRefund(refund: RefundRecord): Promise<ProviderRefundResult> {
    return {
      status: 'COMPLETED',
      providerRefundRef: `test_rfnd_${refund.id.slice(0, 8)}`,
      note: 'TEST MODE simulation refund recorded (no real bank transfer).',
    };
  }
}

export class RazorpayProviderAdapter implements PaymentProviderAdapter {
  public readonly providerKey = 'razorpay';
  public readonly displayName = 'Razorpay UPI / Dynamic QR';
  public readonly mode = 'LIVE' as const;
  public readonly supportsDynamicQr = true;
  public readonly supportsRefunds = true;

  public isConfigured(): boolean {
    return Boolean(
      process.env.RAZORPAY_KEY_ID?.trim() &&
        process.env.RAZORPAY_KEY_SECRET?.trim() &&
        process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
    );
  }

  public async createOrder(): Promise<ProviderCreateOrderResult> {
    if (!this.isConfigured()) {
      throw new Error('Razorpay credentials are not configured on this server.');
    }
    throw new Error(
      'Razorpay live API order call requires merchant account onboarding and activation before enabling live collection.'
    );
  }

  public async fetchPaymentStatus(): Promise<ProviderStatusResult> {
    throw new Error('Razorpay live status polling requires activated merchant credentials.');
  }

  public verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!secret) return false;
    const provided = getHeader(headers, 'x-razorpay-signature');
    const computed = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return timingSafeHexMatch(computed, provided);
  }

  public parseWebhookPayload(rawBody: Buffer): NormalizedWebhookEvent {
    const json = JSON.parse(rawBody.toString('utf-8')) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            currency?: string;
            status?: string;
            acquirer_data?: {rrn?: string; upi_transaction_id?: string};
            notes?: {orderNumber?: string; cscCode?: string};
          };
        };
      };
    };
    const entity = json.payload?.payment?.entity;
    const event = json.event || 'unknown';
    const status: 'PAID' | 'FAILED' | 'PROCESSING' =
      event === 'payment.captured' || entity?.status === 'captured'
        ? 'PAID'
        : event === 'payment.failed' || entity?.status === 'failed'
          ? 'FAILED'
          : 'PROCESSING';
    return {
      eventId: `${event}:${entity?.id || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`,
      providerOrderId: entity?.order_id,
      orderNumber: entity?.notes?.orderNumber,
      providerTransactionId: entity?.id,
      utrReference: entity?.acquirer_data?.rrn || entity?.acquirer_data?.upi_transaction_id,
      cscCode: entity?.notes?.cscCode,
      amountPaise: entity?.amount,
      currency: (entity?.currency || 'INR').toUpperCase(),
      status,
      sanitizedPayload: {
        event,
        paymentId: entity?.id,
        orderId: entity?.order_id,
        amount: entity?.amount,
        status: entity?.status,
      },
    };
  }

  public async initiateRefund(): Promise<ProviderRefundResult> {
    throw new Error('Razorpay live refunds require activated merchant credentials.');
  }
}

export class CashfreeProviderAdapter implements PaymentProviderAdapter {
  public readonly providerKey = 'cashfree';
  public readonly displayName = 'Cashfree Payments UPI';
  public readonly mode = 'LIVE' as const;
  public readonly supportsDynamicQr = true;
  public readonly supportsRefunds = true;

  public isConfigured(): boolean {
    return Boolean(
      process.env.CASHFREE_CLIENT_ID?.trim() &&
        process.env.CASHFREE_CLIENT_SECRET?.trim() &&
        process.env.CASHFREE_WEBHOOK_SECRET?.trim()
    );
  }

  public async createOrder(): Promise<ProviderCreateOrderResult> {
    throw new Error('Cashfree live API order call requires merchant account onboarding and activation.');
  }

  public async fetchPaymentStatus(): Promise<ProviderStatusResult> {
    throw new Error('Cashfree live status polling requires activated merchant credentials.');
  }

  public verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const secret = process.env.CASHFREE_WEBHOOK_SECRET?.trim();
    if (!secret) return false;
    const timestamp = getHeader(headers, 'x-webhook-timestamp');
    const provided = getHeader(headers, 'x-webhook-signature');
    if (!timestamp || !provided) return false;
    const signedPayload = Buffer.concat([Buffer.from(timestamp, 'utf-8'), rawBody]);
    const computed = crypto.createHmac('sha256', secret).update(signedPayload).digest('base64');
    const a = Buffer.from(computed);
    const b = Buffer.from(provided);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  public parseWebhookPayload(rawBody: Buffer): NormalizedWebhookEvent {
    const json = JSON.parse(rawBody.toString('utf-8')) as {
      type?: string;
      data?: {
        order?: {order_id?: string; order_amount?: number; order_currency?: string};
        payment?: {cf_payment_id?: string | number; bank_reference?: string; payment_status?: string};
      };
    };
    const pStatus = json.data?.payment?.payment_status;
    const status: 'PAID' | 'FAILED' | 'PROCESSING' =
      pStatus === 'SUCCESS' ? 'PAID' : pStatus === 'FAILED' ? 'FAILED' : 'PROCESSING';
    const paymentId = json.data?.payment?.cf_payment_id ? String(json.data.payment.cf_payment_id) : undefined;
    const amountInr = json.data?.order?.order_amount;
    return {
      eventId: `${json.type || 'cf'}:${paymentId || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`,
      orderNumber: json.data?.order?.order_id,
      providerTransactionId: paymentId,
      utrReference: json.data?.payment?.bank_reference,
      amountPaise: typeof amountInr === 'number' ? Math.round(amountInr * 100) : undefined,
      currency: (json.data?.order?.order_currency || 'INR').toUpperCase(),
      status,
      sanitizedPayload: {
        type: json.type,
        orderId: json.data?.order?.order_id,
        paymentId,
        paymentStatus: pStatus,
      },
    };
  }

  public async initiateRefund(): Promise<ProviderRefundResult> {
    throw new Error('Cashfree live refunds require activated merchant credentials.');
  }
}

export class ProviderRegistry {
  private adapters = new Map<string, PaymentProviderAdapter>();

  constructor() {
    this.register(new TestModeProviderAdapter());
    this.register(new RazorpayProviderAdapter());
    this.register(new CashfreeProviderAdapter());
  }

  public register(adapter: PaymentProviderAdapter): void {
    this.adapters.set(adapter.providerKey, adapter);
  }

  public get(providerKey: string): PaymentProviderAdapter | undefined {
    return this.adapters.get(providerKey);
  }

  public getActiveAdapter(): PaymentProviderAdapter {
    const requestedMode = (process.env.UPI_PAYMENT_MODE || 'test').trim().toLowerCase();
    if (requestedMode === 'razorpay') {
      return this.adapters.get('razorpay')!;
    }
    if (requestedMode === 'cashfree') {
      return this.adapters.get('cashfree')!;
    }
    if (requestedMode === 'live') {
      const rzp = this.adapters.get('razorpay');
      if (rzp?.isConfigured()) return rzp;
      const cf = this.adapters.get('cashfree');
      if (cf?.isConfigured()) return cf;
      return rzp!;
    }
    return this.adapters.get('test_mode')!;
  }

  public isTestModeActive(): boolean {
    const requestedMode = (process.env.UPI_PAYMENT_MODE || 'test').trim().toLowerCase();
    return requestedMode === 'test' && this.getActiveAdapter().mode === 'TEST';
  }

  public listProviderStatuses(): Omit<PaymentProviderRecord, 'id' | 'createdAt' | 'updatedAt'>[] {
    const active = this.getActiveAdapter();
    return Array.from(this.adapters.values()).map((a) => ({
      providerKey: a.providerKey,
      displayName: a.displayName,
      mode: a.mode,
      isEnabled: a.providerKey === active.providerKey,
      supportsDynamicQr: a.supportsDynamicQr,
      supportsRefunds: a.supportsRefunds,
      configReady: a.isConfigured(),
      notes:
        a.mode === 'TEST'
          ? 'Active simulation adapter. No real bank transfer or payment settlement occurs.'
          : a.isConfigured()
            ? 'Server credentials detected. Merchant activation required before live collection.'
            : 'Credentials not configured. Requires merchant KYC onboarding & server env secrets.',
    }));
  }
}
