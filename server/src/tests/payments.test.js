import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { env } from '../config/env.js';

const { providerPayments } = vi.hoisted(() => ({ providerPayments: new Map() }));

vi.mock('razorpay', () => ({
  default: class RazorpayFixture {
    constructor() {
      this.orders = {
        create: async ({ receipt, amount, currency }) => ({ id: `order_${receipt}`, amount, currency }),
        fetchPayments: async (orderId) => ({ items: [...providerPayments.values()].filter((item) => item.order_id === orderId) }),
      };
      this.payments = { fetch: async (paymentId) => providerPayments.get(paymentId) || null };
    }
  },
}));

const { app } = await import('../app.js');
const { Payment } = await import('../modules/payments/payment.model.js');
const { PaymentRefund } = await import('../modules/payments/paymentRefund.model.js');
const { WebhookEvent } = await import('../modules/payments/webhookEvent.model.js');
const { LedgerEntry } = await import('../modules/wallet/ledger.model.js');
const { Wallet } = await import('../modules/wallet/wallet.model.js');
const { clearTestDB, createVerifiedAgent, startTestDB, stopTestDB } = await import('./testHelper.js');

function signCheckout(orderId, paymentId) {
  return crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
}

async function sendWebhook({ agent, eventId, payload, signatureOverride }) {
  const raw = Buffer.from(JSON.stringify(payload));
  const signature = signatureOverride || crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
  return agent.post('/api/payments/webhook')
    .set('x-razorpay-signature', signature)
    .set('x-razorpay-event-id', eventId)
    .set('Content-Type', 'application/json')
    .send(raw.toString('utf8'));
}

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
  await Promise.all([Payment.createIndexes(), PaymentRefund.createIndexes(), WebhookEvent.createIndexes(), LedgerEntry.createIndexes(), Wallet.createIndexes()]);
}, 120_000);

afterAll(async () => {
  await stopTestDB();
});

beforeEach(async () => {
  providerPayments.clear();
  await clearTestDB();
});

describe('Razorpay payments and credit reconciliation', () => {
  it('uses backend package prices, verifies captures once, and preserves refund history', async () => {
    const buyer = await createVerifiedAgent({ name: 'Buyer', email: 'buyer-payments@example.com' });
    const other = await createVerifiedAgent({ name: 'Other', email: 'other-payments@example.com' });
    const publicPackages = await request(app).get('/api/payments/packages');
    expect(publicPackages.status).toBe(200);
    expect(publicPackages.body.data.packages.map(({ id, amount, creditsPurchased, savings }) => ({ id, amount, creditsPurchased, savings }))).toEqual([
      { id: 'starter', amount: 9900, creditsPurchased: 3600, savings: 0 },
      { id: 'popular', amount: 24900, creditsPurchased: 10800, savings: 48 },
      { id: 'best-value', amount: 39900, creditsPurchased: 18000, savings: 96 },
    ]);

    const create = () => buyer.agent.post('/api/payments/create-order')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', buyer.csrfToken)
      .set('Idempotency-Key', 'checkout-popular-123456')
      .send({ packageId: 'popular', amount: 1, credits: 1 });
    const first = await create();
    expect(first.status).toBe(400); // Strict validation rejects frontend price/quantity fields.
    const orderResponse = await buyer.agent.post('/api/payments/create-order')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', buyer.csrfToken)
      .set('Idempotency-Key', 'checkout-popular-123456')
      .send({ packageId: 'popular' });
    expect(orderResponse.status).toBe(201);
    expect(orderResponse.body.data.checkout).toMatchObject({ amount: 24900, currency: 'INR' });
    const { payment, checkout } = orderResponse.body.data;
    const duplicateOrder = await buyer.agent.post('/api/payments/create-order')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', buyer.csrfToken)
      .set('Idempotency-Key', 'checkout-popular-123456')
      .send({ packageId: 'popular' });
    expect(duplicateOrder.body.data.payment.razorpayOrderId).toBe(checkout.orderId);

    const paymentId = 'pay_fixture_popular';
    providerPayments.set(paymentId, {
      id: paymentId, order_id: checkout.orderId, amount: checkout.amount,
      currency: checkout.currency, status: 'captured', method: 'upi',
    });
    const invalidSignature = await buyer.agent.post('/api/payments/verify')
      .set('Origin', env.CLIENT_URL)
      .set('X-CSRF-Token', buyer.csrfToken)
      .send({ razorpay_order_id: checkout.orderId, razorpay_payment_id: paymentId, razorpay_signature: '0'.repeat(64) });
    expect(invalidSignature.status).toBe(400);

    const verifyBody = {
      razorpay_order_id: checkout.orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signCheckout(checkout.orderId, paymentId),
    };
    const verified = await buyer.agent.post('/api/payments/verify')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken).send(verifyBody);
    expect(verified.status, JSON.stringify(verified.body)).toBe(200);
    expect(verified.body.data.payment.status).toBe('PAID');
    const retryVerify = await buyer.agent.post('/api/payments/verify')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken).send(verifyBody);
    expect(retryVerify.body.data.duplicate).toBe(true);

    const captureEvent = {
      event: 'payment.captured',
      payload: { payment: { entity: { ...providerPayments.get(paymentId) } } },
    };
    const badWebhook = await sendWebhook({ agent: request.agent(app), eventId: 'evt_bad_sig', payload: captureEvent, signatureOverride: '0'.repeat(64) });
    expect(badWebhook.status).toBe(400);
    const captured = await sendWebhook({ agent: request.agent(app), eventId: 'evt_capture_1', payload: captureEvent });
    const repeated = await sendWebhook({ agent: request.agent(app), eventId: 'evt_capture_1', payload: captureEvent });
    expect(captured.status, JSON.stringify(captured.body)).toBe(200);
    expect(repeated.body.data.duplicate).toBe(true);

    let wallet = await Wallet.findOne({ userId: buyer.user.id }).lean();
    expect(wallet.balance).toBe(360); // 180 free + 180 purchased minutes
    expect(wallet.purchasedBalance).toBe(180);
    expect(await LedgerEntry.countDocuments({ userId: buyer.user.id, type: 'PURCHASE' })).toBe(1);
    expect(await WebhookEvent.countDocuments({ eventId: 'evt_capture_1' })).toBe(1);

    const forbidden = await other.agent.get(`/api/payments/${payment.internalOrderId}/status`);
    expect(forbidden.status).toBe(404);
    const refundEvent = {
      event: 'refund.created',
      payload: { refund: { entity: { id: 'rfnd_fixture', payment_id: paymentId, amount: checkout.amount, status: 'pending' } } },
    };
    const pendingRefund = await sendWebhook({ agent: request.agent(app), eventId: 'evt_refund_1', payload: refundEvent });
    expect(pendingRefund.status).toBe(200);
    wallet = await Wallet.findOne({ userId: buyer.user.id }).lean();
    expect(wallet.balance).toBe(360);
    expect((await Payment.findById(payment.id).lean()).refundedAmount).toBe(0);
    expect((await PaymentRefund.findOne({ razorpayRefundId: 'rfnd_fixture' }).lean()).status).toBe('PENDING');

    const processedRefundEvent = {
      event: 'refund.processed',
      payload: { refund: { entity: { id: 'rfnd_fixture', payment_id: paymentId, amount: checkout.amount, status: 'processed' } } },
    };
    const refunded = await sendWebhook({ agent: request.agent(app), eventId: 'evt_refund_processed', payload: processedRefundEvent });
    const repeatedRefund = await sendWebhook({ agent: request.agent(app), eventId: 'evt_refund_processed', payload: processedRefundEvent });
    expect(refunded.status).toBe(200);
    expect(repeatedRefund.body.data.duplicate).toBe(true);
    wallet = await Wallet.findOne({ userId: buyer.user.id }).lean();
    expect(wallet.balance).toBe(180);
    expect(wallet.purchasedBalance).toBe(0);
    expect((await Payment.findById(payment.id).lean()).status).toBe('REFUNDED');
    expect((await PaymentRefund.findOne({ razorpayRefundId: 'rfnd_fixture' }).lean()).status).toBe('PROCESSED');
    expect(await LedgerEntry.countDocuments({ userId: buyer.user.id, type: 'PURCHASE' })).toBe(1);
    expect(await LedgerEntry.countDocuments({ userId: buyer.user.id, type: 'PAYMENT_REFUND' })).toBe(1);
  });

  it('does not allocate credits for authorized or failed payments', async () => {
    const buyer = await createVerifiedAgent({ name: 'Pending Buyer', email: 'pending-payments@example.com' });
    const created = await buyer.agent.post('/api/payments/create-order')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken)
      .set('Idempotency-Key', 'checkout-pending-123456').send({ packageId: 'starter' });
    const { checkout } = created.body.data;
    providerPayments.set('pay_fixture_auth', {
      id: 'pay_fixture_auth', order_id: checkout.orderId, amount: checkout.amount,
      currency: 'INR', status: 'authorized', method: 'card',
    });
    const response = await buyer.agent.post('/api/payments/verify')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken)
      .send({ razorpay_order_id: checkout.orderId, razorpay_payment_id: 'pay_fixture_auth', razorpay_signature: signCheckout(checkout.orderId, 'pay_fixture_auth') });
    expect(response.body.data.payment.status).toBe('PENDING');
    expect((await Wallet.findOne({ userId: buyer.user.id }).lean()).balance).toBe(180);

    const failedOrder = await buyer.agent.post('/api/payments/create-order')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken)
      .set('Idempotency-Key', 'checkout-failed-123456').send({ packageId: 'starter' });
    const failedCheckout = failedOrder.body.data.checkout;
    const failure = await sendWebhook({
      agent: request.agent(app), eventId: 'evt_failed_1',
      payload: { event: 'payment.failed', payload: { payment: { entity: { id: 'pay_fixture_failed', order_id: failedCheckout.orderId, status: 'failed' } } } },
    });
    expect(failure.status, JSON.stringify(failure.body)).toBe(200);
    expect((await Payment.findOne({ internalOrderId: failedOrder.body.data.payment.internalOrderId }).lean()).status).toBe('FAILED');
    expect((await Wallet.findOne({ userId: buyer.user.id }).lean()).balance).toBe(180);
  });

  it('holds one credit per session and transfers only one credit after both confirmations', async () => {
    const buyer = await createVerifiedAgent({ name: 'Time Buyer', email: 'time-buyer@example.com' });
    const teacher = await createVerifiedAgent({ name: 'Time Teacher', email: 'time-teacher@example.com' });
    const created = await buyer.agent.post('/api/payments/create-order')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken)
      .set('Idempotency-Key', 'checkout-session-123456').send({ packageId: 'starter' });
    const checkout = created.body.data.checkout;
    providerPayments.set('pay_fixture_session', {
      id: 'pay_fixture_session', order_id: checkout.orderId, amount: checkout.amount,
      currency: 'INR', status: 'captured', method: 'upi',
    });
    const verified = await buyer.agent.post('/api/payments/verify')
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken)
      .send({ razorpay_order_id: checkout.orderId, razorpay_payment_id: 'pay_fixture_session', razorpay_signature: signCheckout(checkout.orderId, 'pay_fixture_session') });
    expect(verified.body.data.payment.status).toBe('PAID');

    const sessions = [];
    for (let index = 0; index < 4; index += 1) {
      const response = await buyer.agent.post('/api/sessions')
        .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken)
        .send({
          teacherId: teacher.user.id,
          skillId: new mongoose.Types.ObjectId().toString(),
          startsAt: new Date(Date.now() + (index + 1) * 24 * 60 * 60 * 1000).toISOString(),
          durationMin: 60,
        });
      expect(response.status).toBe(201);
      sessions.push(response.body.data.session);
    }
    let wallet = await Wallet.findOne({ userId: buyer.user.id }).lean();
    expect(wallet.held).toBe(4);
    expect(wallet.heldPurchased).toBe(0);
    expect(sessions[3].creditMin).toBe(1);
    expect(sessions[3].purchasedCreditMin).toBe(0);

    const sessionId = sessions[3]._id;
    await teacher.agent.post(`/api/sessions/${sessionId}/accept`)
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', teacher.csrfToken).send({});
    await buyer.agent.post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', buyer.csrfToken).send({});
    const settled = await teacher.agent.post(`/api/sessions/${sessionId}/confirm`)
      .set('Origin', env.CLIENT_URL).set('X-CSRF-Token', teacher.csrfToken).send({});
    expect(settled.body.data.session.status).toBe('settled');
    wallet = await Wallet.findOne({ userId: buyer.user.id }).lean();
    expect(wallet.balance).toBe(239);
    expect(wallet.held).toBe(3);
    expect(wallet.purchasedBalance).toBe(60);
    expect(wallet.heldPurchased).toBe(0);
    expect((await Wallet.findOne({ userId: teacher.user.id }).lean()).balance).toBe(181);
  });
});
