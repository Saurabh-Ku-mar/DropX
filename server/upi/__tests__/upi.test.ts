import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type {AddressInfo} from 'node:net';
import {after, before, describe, it} from 'node:test';
import express from 'express';
import {InMemoryUpiRepository} from '../memoryRepo.ts';
import {getTestWebhookSecret, ProviderRegistry} from '../providers.ts';
import type {UpiRepository} from '../repository.ts';
import {registerUpiRoutes} from '../routes.ts';

interface ServerHandle {
  url: string;
  close: () => Promise<void>;
}

async function startTestServer(repo: UpiRepository, registry: ProviderRegistry): Promise<ServerHandle> {
  const app = express();
  registerUpiRoutes(app, repo, registry);
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

async function apiJson<T = Record<string, any>>(
  baseUrl: string,
  path: string,
  opts: {method?: string; body?: unknown; headers?: Record<string, string>} = {}
): Promise<{status: number; data: T}> {
  const headers: Record<string, string> = {...(opts.headers || {})};
  let body: string | undefined;
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body,
  });
  const data = (await res.json()) as T;
  return {status: res.status, data};
}

function signTestWebhook(rawBody: string): string {
  return crypto
    .createHmac('sha256', getTestWebhookSecret())
    .update(Buffer.from(rawBody, 'utf-8'))
    .digest('hex');
}

describe('DropX UPI end-to-end suite (15 scenarios)', () => {
  let server: ServerHandle;
  let repo: InMemoryUpiRepository;

  let centreAToken = '';
  let centreACode = '';
  let centreBToken = '';
  let centreBCode = '';
  let adminToken = '';

  let orderA1Id = '';
  let orderA1Number = '';
  let orderA1StatusToken = '';
  let orderA1AmountPaise = 0;

  let orderB1Id = '';
  let orderB1Number = '';
  let orderB1StatusToken = '';

  let manualOrderId = '';
  let manualOrderNumber = '';
  let manualOrderStatusToken = '';

  let rejectOrderId = '';
  let rejectOrderNumber = '';
  let rejectOrderStatusToken = '';

  before(async () => {
    process.env.UPI_PAYMENT_MODE = 'test';
    delete process.env.UPI_ADMIN_PASSCODE;
    repo = new InMemoryUpiRepository();
    const registry = new ProviderRegistry();
    server = await startTestServer(repo, registry);
  });

  after(async () => {
    await server.close();
  });

  it('1. Registers multiple CSC centres with unique codes and IDs', async () => {
    const resA = await apiJson(server.url, '/api/upi/auth/register', {
      method: 'POST',
      body: {
        centreName: 'Alpha CSC Centre',
        ownerName: 'Ravi Kumar',
        mobile: '9876543210',
        email: 'alpha@csc.test',
        address: 'Main Market Road, Block 1',
        district: 'Patna',
        state: 'Bihar',
        username: 'alpha_csc',
        password: 'StrongPassword123!',
        upiId: 'alpha.csc@okaxis',
      },
    });
    assert.equal(resA.status, 201);
    assert.ok(resA.data.token);
    assert.ok(resA.data.centre.cscCode.startsWith('CSC-'));
    centreAToken = resA.data.token;
    centreACode = resA.data.centre.cscCode;

    const resB = await apiJson(server.url, '/api/upi/auth/register', {
      method: 'POST',
      body: {
        centreName: 'Beta CSC Centre',
        ownerName: 'Anita Sharma',
        mobile: '9876543211',
        email: 'beta@csc.test',
        address: 'Station Road, Shop 4',
        district: 'Jaipur',
        state: 'Rajasthan',
        username: 'beta_csc',
        password: 'StrongPassword456!',
        upiId: 'beta.csc@okhdfcbank',
      },
    });
    assert.equal(resB.status, 201);
    assert.ok(resB.data.token);
    assert.notEqual(resA.data.centre.id, resB.data.centre.id);
    assert.notEqual(resA.data.centre.cscCode, resB.data.centre.cscCode);
    centreBToken = resB.data.token;
    centreBCode = resB.data.centre.cscCode;
  });

  it('4. Saves individual UPI config, rejects invalid UPI ID, resets verification on UPI change', async () => {
    const bad = await apiJson(server.url, '/api/upi/config', {
      method: 'PUT',
      headers: {Authorization: `Bearer ${centreAToken}`},
      body: {
        upiId: 'not-a-valid-upi',
        merchantDisplayName: 'Alpha CSC',
        qrMode: 'STATIC_UPI',
        status: 'ACTIVE',
      },
    });
    assert.equal(bad.status, 400);

    const good = await apiJson(server.url, '/api/upi/config', {
      method: 'PUT',
      headers: {Authorization: `Bearer ${centreAToken}`},
      body: {
        upiId: 'alpha.verified@okaxis',
        merchantDisplayName: 'Alpha Digital CSC',
        bankDisplayLabel: 'SBI Current',
        qrMode: 'STATIC_UPI',
        paymentInstructions: 'Scan and verify at counter',
        status: 'ACTIVE',
      },
    });
    assert.equal(good.status, 200);
    assert.equal(good.data.upiConfig.upiId, 'alpha.verified@okaxis');
    assert.equal(good.data.upiConfig.isVerified, false);
  });

  it('5. Creates payment order with authoritative server amount in paise and QR payload', async () => {
    const res = await apiJson(server.url, '/api/upi/orders', {
      method: 'POST',
      body: {
        cscCode: centreACode,
        serviceType: 'PRINT_BW',
        quantity: 10,
        amountInr: 1, // Deliberately tampered low value — server must ignore for PRINT_BW
        customerName: 'Mohan Lal',
        customerMobile: '9876500001',
        idempotencyKey: 'idem-order-a1-unique',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.duplicate, false);
    assert.equal(res.data.testMode, true);
    assert.equal(res.data.order.status, 'PENDING');
    assert.ok(res.data.order.orderNumber.startsWith('DXU-'));
    assert.ok(res.data.order.amountPaise > 100); // Server calculated, ignored tampered ₹1
    assert.ok(res.data.order.qrPayload.startsWith('upi://pay?'));
    orderA1Id = res.data.order.id;
    orderA1Number = res.data.order.orderNumber;
    orderA1StatusToken = res.data.statusToken;
    orderA1AmountPaise = res.data.order.amountPaise;

    // Create an order on Centre B for tenant isolation tests
    const resB = await apiJson(server.url, '/api/upi/orders', {
      method: 'POST',
      body: {
        cscCode: centreBCode,
        serviceType: 'CUSTOM_CSC',
        amountInr: 75,
        customerName: 'Sunita Devi',
        customerMobile: '9876500002',
        idempotencyKey: 'idem-order-b1-unique',
      },
    });
    assert.equal(resB.status, 201);
    orderB1Id = resB.data.order.id;
    orderB1Number = resB.data.order.orderNumber;
    orderB1StatusToken = resB.data.statusToken;
  });

  it('6. Handles duplicate payment request via idempotencyKey without creating a second order', async () => {
    const dup = await apiJson(server.url, '/api/upi/orders', {
      method: 'POST',
      body: {
        cscCode: centreACode,
        serviceType: 'PRINT_BW',
        quantity: 10,
        customerName: 'Mohan Lal',
        customerMobile: '9876500001',
        idempotencyKey: 'idem-order-a1-unique',
      },
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.data.duplicate, true);
    assert.equal(dup.data.order.id, orderA1Id);
    assert.equal(dup.data.order.orderNumber, orderA1Number);
  });

  it('2. Enforces strict tenant isolation between CSC centres', async () => {
    // Centre A dashboard must NOT contain Centre B's order
    const dashA = await apiJson(server.url, '/api/upi/dashboard/overview', {
      headers: {Authorization: `Bearer ${centreAToken}`},
    });
    assert.equal(dashA.status, 200);
    assert.ok(dashA.data.orders.some((o: any) => o.id === orderA1Id));
    assert.ok(!dashA.data.orders.some((o: any) => o.id === orderB1Id));

    // Centre A cannot perform manual decision on Centre B's order
    const crossDecision = await apiJson(
      server.url,
      `/api/upi/dashboard/orders/${orderB1Id}/manual-decision`,
      {
        method: 'POST',
        headers: {Authorization: `Bearer ${centreAToken}`},
        body: {decision: 'APPROVED', reason: 'Trying cross-tenant approval'},
      }
    );
    assert.ok(crossDecision.status === 404 || crossDecision.status === 403);

    // Centre A cannot request a refund for Centre B's order
    const crossRefund = await apiJson(server.url, '/api/upi/dashboard/refunds', {
      method: 'POST',
      headers: {Authorization: `Bearer ${centreAToken}`},
      body: {orderId: orderB1Id, refundAmountInr: 10, reason: 'Cross tenant attack', refundMode: 'MANUAL_COUNTER'},
    });
    assert.ok(crossRefund.status === 404 || crossRefund.status === 403);
  });

  it('3. Blocks unauthorized access and enforces separate CSC_OPERATOR vs SUPER_ADMIN roles', async () => {
    const noAuthDash = await apiJson(server.url, '/api/upi/dashboard/overview');
    assert.equal(noAuthDash.status, 401);

    const noAuthAdmin = await apiJson(server.url, '/api/upi/admin/overview');
    assert.equal(noAuthAdmin.status, 401);

    // CSC operator token must be rejected by super-admin endpoint
    const opHitsAdmin = await apiJson(server.url, '/api/upi/admin/overview', {
      headers: {Authorization: `Bearer ${centreAToken}`},
    });
    assert.equal(opHitsAdmin.status, 401);

    // Setup super-admin and ensure super-admin cannot call CSC-only route
    const setup = await apiJson(server.url, '/api/upi/admin/setup', {
      method: 'POST',
      body: {
        username: 'superadmin',
        email: 'admin@dropx.test',
        fullName: 'DropX Root Admin',
        password: 'SuperAdminStrongPassword!2026',
      },
    });
    assert.equal(setup.status, 201);
    adminToken = setup.data.token;

    const adminHitsCsc = await apiJson(server.url, '/api/upi/dashboard/overview', {
      headers: {Authorization: `Bearer ${adminToken}`},
    });
    assert.equal(adminHitsCsc.status, 401);

    const adminOk = await apiJson(server.url, '/api/upi/admin/overview', {
      headers: {Authorization: `Bearer ${adminToken}`},
    });
    assert.equal(adminOk.status, 200);
    assert.equal(adminOk.data.metrics.totalCentres, 2);
  });

  it('8. Rejects webhook with invalid HMAC signature', async () => {
    const bodyStr = JSON.stringify({
      eventId: 'evt-bad-sig-1',
      orderNumber: orderA1Number,
      amountPaise: orderA1AmountPaise,
      currency: 'INR',
      status: 'PAID',
    });
    const res = await apiJson(server.url, '/api/upi/webhooks/test_mode', {
      method: 'POST',
      headers: {'x-dropx-webhook-signature': 'deadbeefdeadbeef'},
      body: bodyStr,
    });
    assert.equal(res.status, 401);
  });

  it('9. Rejects webhook with incorrect payment amount and leaves order PENDING', async () => {
    const bodyStr = JSON.stringify({
      eventId: 'evt-wrong-amt-1',
      orderNumber: orderA1Number,
      amountPaise: 100, // Wrong amount!
      currency: 'INR',
      status: 'PAID',
    });
    const res = await apiJson(server.url, '/api/upi/webhooks/test_mode', {
      method: 'POST',
      headers: {'x-dropx-webhook-signature': signTestWebhook(bodyStr)},
      body: bodyStr,
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.status, 'REJECTED');

    const check = await apiJson(server.url, `/api/upi/orders/${orderA1Number}/status`, {
      headers: {'X-Order-Status-Token': orderA1StatusToken},
    });
    assert.equal(check.data.order.status, 'PENDING');
  });

  it('7. Processes valid signed webhook and marks order PAID with transaction record', async () => {
    const bodyStr = JSON.stringify({
      eventId: 'evt-valid-a1-1',
      orderNumber: orderA1Number,
      providerTransactionId: 'tx-prov-a1-1',
      utrReference: 'UTR123456789001',
      amountPaise: orderA1AmountPaise,
      currency: 'INR',
      status: 'PAID',
    });
    const res = await apiJson(server.url, '/api/upi/webhooks/test_mode', {
      method: 'POST',
      headers: {'x-dropx-webhook-signature': signTestWebhook(bodyStr)},
      body: bodyStr,
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.duplicate, false);
    assert.equal(res.data.orderStatus, 'PAID');
  });

  it('10. Deduplicates repeated webhook event without double-counting transactions', async () => {
    const bodyStr = JSON.stringify({
      eventId: 'evt-valid-a1-1',
      orderNumber: orderA1Number,
      providerTransactionId: 'tx-prov-a1-1',
      utrReference: 'UTR123456789001',
      amountPaise: orderA1AmountPaise,
      currency: 'INR',
      status: 'PAID',
    });
    const dup = await apiJson(server.url, '/api/upi/webhooks/test_mode', {
      method: 'POST',
      headers: {'x-dropx-webhook-signature': signTestWebhook(bodyStr)},
      body: bodyStr,
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.data.duplicate, true);

    const dash = await apiJson(server.url, '/api/upi/dashboard/overview', {
      headers: {Authorization: `Bearer ${centreAToken}`},
    });
    const matchingTxs = dash.data.transactions.filter((t: any) => t.orderId === orderA1Id);
    assert.equal(matchingTxs.length, 1);
  });

  it('11. Handles manual UTR submission -> MANUAL_REVIEW, duplicate UTR warning, and operator approval', async () => {
    // Create manual review order
    const created = await apiJson(server.url, '/api/upi/orders', {
      method: 'POST',
      body: {
        cscCode: centreACode,
        serviceType: 'CUSTOM_CSC',
        amountInr: 120,
        customerName: 'Kiran Verma',
        customerMobile: '9876500010',
        idempotencyKey: 'idem-manual-approve-1',
      },
    });
    assert.equal(created.status, 201);
    manualOrderId = created.data.order.id;
    manualOrderNumber = created.data.order.orderNumber;
    manualOrderStatusToken = created.data.statusToken;

    // Submit a duplicate UTR (same as orderA1) — must trigger warning and NOT auto-pay
    const sub = await apiJson(server.url, `/api/upi/orders/${manualOrderNumber}/utr`, {
      method: 'POST',
      headers: {'X-Order-Status-Token': manualOrderStatusToken},
      body: {utrReference: 'UTR123456789001', notes: 'Paid via PhonePe'},
    });
    assert.equal(sub.status, 200);
    assert.equal(sub.data.order.status, 'MANUAL_REVIEW');
    assert.equal(sub.data.duplicateUtrDetected, true);

    // Operator approve WITHOUT duplicate override must be blocked (409)
    const blocked = await apiJson(
      server.url,
      `/api/upi/dashboard/orders/${manualOrderId}/manual-decision`,
      {
        method: 'POST',
        headers: {Authorization: `Bearer ${centreAToken}`},
        body: {
          decision: 'APPROVED',
          reason: 'Checked bank statement',
          utrReference: 'UTR123456789001',
          confirmDuplicateOverride: false,
        },
      }
    );
    assert.equal(blocked.status, 409);

    // Approve with explicit override succeeds and sets MANUAL_OPERATOR verification
    const approved = await apiJson(
      server.url,
      `/api/upi/dashboard/orders/${manualOrderId}/manual-decision`,
      {
        method: 'POST',
        headers: {Authorization: `Bearer ${centreAToken}`},
        body: {
          decision: 'APPROVED',
          reason: 'Verified separately in SBI passbook',
          utrReference: 'UTR123456789001',
          confirmDuplicateOverride: true,
        },
      }
    );
    assert.equal(approved.status, 200);
    assert.equal(approved.data.order.status, 'PAID');
    assert.equal(approved.data.order.verificationMode, 'MANUAL_OPERATOR');
  });

  it('12. Handles manual review rejection with mandatory reason and FAILED state', async () => {
    const created = await apiJson(server.url, '/api/upi/orders', {
      method: 'POST',
      body: {
        cscCode: centreACode,
        serviceType: 'CUSTOM_CSC',
        amountInr: 90,
        customerName: 'Vikash Roy',
        customerMobile: '9876500011',
        idempotencyKey: 'idem-manual-reject-1',
      },
    });
    rejectOrderId = created.data.order.id;
    rejectOrderNumber = created.data.order.orderNumber;
    rejectOrderStatusToken = created.data.statusToken;

    await apiJson(server.url, `/api/upi/orders/${rejectOrderNumber}/utr`, {
      method: 'POST',
      headers: {'X-Order-Status-Token': rejectOrderStatusToken},
      body: {utrReference: 'UTR999888777666'},
    });

    const rejected = await apiJson(
      server.url,
      `/api/upi/dashboard/orders/${rejectOrderId}/manual-decision`,
      {
        method: 'POST',
        headers: {Authorization: `Bearer ${centreAToken}`},
        body: {decision: 'REJECTED', reason: 'Entry not present in centre bank statement'},
      }
    );
    assert.equal(rejected.status, 200);
    assert.equal(rejected.data.order.status, 'FAILED');
  });

  it('13. Tracks refunds on PAID orders, rejects over-refund, and marks order REFUNDED on completion', async () => {
    // Reject refund exceeding paid amount
    const tooHigh = await apiJson(server.url, '/api/upi/dashboard/refunds', {
      method: 'POST',
      headers: {Authorization: `Bearer ${centreAToken}`},
      body: {
        orderId: orderA1Id,
        refundAmountInr: orderA1AmountPaise / 100 + 50,
        reason: 'Over refund test',
        refundMode: 'MANUAL_COUNTER',
      },
    });
    assert.ok(tooHigh.status === 400 || tooHigh.status === 409);

    // Create valid full refund
    const createdRefund = await apiJson(server.url, '/api/upi/dashboard/refunds', {
      method: 'POST',
      headers: {Authorization: `Bearer ${centreAToken}`},
      body: {
        orderId: orderA1Id,
        refundAmountInr: orderA1AmountPaise / 100,
        reason: 'Customer cancelled print job',
        refundMode: 'MANUAL_COUNTER',
      },
    });
    assert.equal(createdRefund.status, 201);
    const refundId = createdRefund.data.refund.id;

    // Complete refund -> order transitions to REFUNDED
    const done = await apiJson(server.url, `/api/upi/dashboard/refunds/${refundId}`, {
      method: 'PATCH',
      headers: {Authorization: `Bearer ${centreAToken}`},
      body: {status: 'COMPLETED', providerRefundRef: 'COUNTER-REF-01'},
    });
    assert.equal(done.status, 200);
    assert.equal(done.data.refund.status, 'COMPLETED');

    const check = await apiJson(server.url, `/api/upi/orders/${orderA1Number}/status`, {
      headers: {'X-Order-Status-Token': orderA1StatusToken},
    });
    assert.equal(check.data.order.status, 'REFUNDED');
  });

  it('14. Returns sanitized HTTP 500 without leaking SQL or stack traces on database failure', async () => {
    const failingRepo = {
      storageMode: 'neon_postgres',
      listPublicCentres: async () => {
        throw new Error('SELECT password_hash FROM csc_users; FATAL: connection refused 10.0.0.5');
      },
    } as unknown as UpiRepository;

    const failServer = await startTestServer(failingRepo, new ProviderRegistry());
    try {
      const res = await apiJson(failServer.url, '/api/upi/centres/public');
      assert.equal(res.status, 500);
      const serialized = JSON.stringify(res.data);
      assert.ok(!serialized.includes('password_hash'));
      assert.ok(!serialized.includes('10.0.0.5'));
      assert.ok(!serialized.includes('SELECT'));
    } finally {
      await failServer.close();
    }
  });

  it('15. Returns clean error on unconfigured live payment provider and blocks test-simulate', async () => {
    const prevMode = process.env.UPI_PAYMENT_MODE;
    process.env.UPI_PAYMENT_MODE = 'razorpay';
    const liveRegistry = new ProviderRegistry();
    const liveRepo = new InMemoryUpiRepository();
    const liveServer = await startTestServer(liveRepo, liveRegistry);
    try {
      // Register a centre on live server
      const reg = await apiJson(liveServer.url, '/api/upi/auth/register', {
        method: 'POST',
        body: {
          centreName: 'Live Mode Test CSC',
          ownerName: 'Test Owner',
          mobile: '9876543222',
          email: 'live@csc.test',
          address: 'Test Address Line 1',
          district: 'Delhi',
          state: 'Delhi',
          username: 'live_csc',
          password: 'StrongPassword999!',
          upiId: 'live@okaxis',
        },
      });
      assert.equal(reg.status, 201);

      // Creating order via unconfigured Razorpay adapter fails honestly with 503 (not fake PAID)
      const orderAttempt = await apiJson(liveServer.url, '/api/upi/orders', {
        method: 'POST',
        body: {
          cscCode: reg.data.centre.cscCode,
          serviceType: 'PRINT_BW',
          quantity: 1,
          customerName: 'Live Customer',
          customerMobile: '9876500099',
          idempotencyKey: 'idem-live-fail-1',
        },
      });
      assert.equal(orderAttempt.status, 503);
      assert.equal(orderAttempt.data.code, 'PROVIDER_NOT_CONFIGURED');

      // test-simulate must be strictly blocked when live mode is selected
      const simBlocked = await apiJson(liveServer.url, '/api/upi/orders/DXU-20260101-AAAAAA/test-simulate', {
        method: 'POST',
        body: {outcome: 'PAID'},
      });
      assert.equal(simBlocked.status, 403);
    } finally {
      await liveServer.close();
      if (prevMode === undefined) delete process.env.UPI_PAYMENT_MODE;
      else process.env.UPI_PAYMENT_MODE = prevMode;
    }
  });
});
