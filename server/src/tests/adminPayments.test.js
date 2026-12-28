import crypto from 'node:crypto';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { AuditLog } from '../modules/admin/auditLog.model.js';
import { Payment } from '../modules/payments/payment.model.js';
import { PaymentRefund } from '../modules/payments/paymentRefund.model.js';
import { User } from '../modules/users/user.model.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';
import { clearTestDB, createVerifiedAgent, startTestDB, stopTestDB } from './testHelper.js';

beforeAll(async () => {
  app.set('testSkipRateLimit', true);
  await startTestDB();
}, 120_000);

afterAll(async () => {
  await stopTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

async function createPayment(userId, overrides = {}) {
  return Payment.create({
    userId,
    internalOrderId: crypto.randomUUID(),
    razorpayOrderId: `order_${crypto.randomUUID()}`,
    amount: 9900,
    currency: 'INR',
    packageId: 'starter',
    packageName: 'Starter',
    creditsPurchased: 3600,
    status: 'PAID',
    providerStatus: 'captured',
    signatureVerified: true,
    paidAt: new Date(),
    ...overrides,
  });
}

describe('Admin payment management and revenue analytics', () => {
  it('restricts admin endpoints, aggregates only verified captures, lists details, exports CSV, and separates user credits', async () => {
    const admin = await createVerifiedAgent({ name: 'Revenue Admin', email: 'rev-admin@example.com' });
    await User.updateOne({ _id: admin.user.id }, { $set: { role: 'admin' } });
    const buyer = await createVerifiedAgent({ name: 'Payment Customer', email: 'pay-customer@example.com' });
    const guest = await createVerifiedAgent({ name: 'Other Customer', email: 'other-pay@example.com' });

    const paid = await createPayment(buyer.user.id, {
      razorpayPaymentId: 'pay_revenue_paid',
      paymentMethod: 'card',
      refundedAmount: 1000,
      refundCreditRemoved: 6,
    });
    await createPayment(buyer.user.id, {
      razorpayPaymentId: 'pay_unverified_capture',
      status: 'PAID',
      signatureVerified: false,
      webhookVerified: false,
      paidAt: new Date(),
    });
    await createPayment(buyer.user.id, {
      razorpayPaymentId: 'pay_failed_admin',
      status: 'FAILED',
      providerStatus: 'failed',
      signatureVerified: false,
      paidAt: undefined,
    });
    const authorized = await createPayment(guest.user.id, {
      razorpayPaymentId: undefined,
      status: 'PENDING',
      providerStatus: 'authorized',
      signatureVerified: true,
      paidAt: undefined,
    });

    const buyerWallet = await Wallet.findOne({ userId: buyer.user.id });
    await Wallet.updateOne({ _id: buyerWallet._id }, { $set: { purchasedBalance: 60, heldPurchased: 15 } });
    await LedgerEntry.create({
      walletId: buyerWallet._id,
      userId: buyerWallet.userId,
      paymentId: paid._id,
      type: 'PURCHASE',
      amount: 60,
      purchasedAmount: 60,
      balanceBefore: 180,
      balanceAfter: 240,
      direction: 'credit',
      idempotencyKey: `payment:${paid.internalOrderId}`,
      reason: 'Starter credit purchase',
    });
    await LedgerEntry.create({
      walletId: buyerWallet._id,
      userId: buyerWallet.userId,
      type: 'RELEASE_OUT',
      amount: 30,
      purchasedAmount: 10,
      direction: 'debit',
      idempotencyKey: 'admin-payments-free-usage',
      reason: 'Test free allowance usage',
    });
    await PaymentRefund.create({
      paymentId: paid._id,
      userId: buyer.user.id,
      razorpayRefundId: 'rfnd_admin_1',
      razorpayPaymentId: paid.razorpayPaymentId,
      amount: 1000,
      currency: 'INR',
      status: 'PROCESSED',
      webhookEventId: 'evt_refund_admin_1',
      creditRemoved: 6,
    });

    const forbidden = await buyer.agent.get('/api/admin/revenue/overview');
    expect(forbidden.status).toBe(403);

    const overview = await admin.agent.get('/api/admin/revenue/overview?range=30d');
    expect(overview.status).toBe(200);
    expect(overview.body.data.totalRevenuePaise).toBe(9900);
    expect(overview.body.data.netRevenuePaise).toBe(8900);
    expect(overview.body.data.successfulPayments).toBe(1);
    expect(overview.body.data.failedPayments).toBe(1);
    expect(overview.body.data.pendingPayments).toBe(1);
    expect(overview.body.data.creditsSoldHours).toBe(1);

    const analytics = await admin.agent.get('/api/admin/revenue/analytics?range=30d');
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.statuses).toContainEqual({ status: 'PAID', count: 1 });
    expect(analytics.body.data.packagePerformance.find((item) => item.id === 'starter')).toMatchObject({ purchases: 1, revenuePaise: 9900, hoursSold: 1 });
    expect(analytics.body.data.refundTrends).toHaveLength(1);

    const listed = await admin.agent.get('/api/admin/payments?q=pay-customer%40example.com&page=1&limit=10');
    expect(listed.status).toBe(200);
    expect(listed.body.data.meta.total).toBe(3);
    expect(listed.body.data.items[0].customer.email).toBe('pay-customer@example.com');
    expect(listed.body.data.items.some((item) => item.status === 'PARTIALLY_REFUNDED')).toBe(true);

    const authorizedList = await admin.agent.get('/api/admin/payments?status=AUTHORIZED');
    expect(authorizedList.status).toBe(200);
    expect(authorizedList.body.data.items[0].id).toBe(String(authorized._id));
    expect(authorizedList.body.data.items[0].status).toBe('AUTHORIZED');

    const detail = await admin.agent.get(`/api/admin/payments/${paid._id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.payment.transactionId).toBeTruthy();
    expect(detail.body.data.creditAllocations[0].type).toBe('PURCHASE');
    expect(detail.body.data.refunds[0].razorpayRefundId).toBe('rfnd_admin_1');
    expect(JSON.stringify(detail.body.data)).not.toMatch(/key_secret|webhook_secret|card_number|cvv/i);

    const userHistory = await admin.agent.get(`/api/admin/users/${buyer.user.id}/payments`);
    expect(userHistory.status).toBe(200);
    expect(userHistory.body.data.summary).toMatchObject({
      successfulPurchases: 1,
      hoursPurchased: 1,
      purchasedCreditsRemainingMinutes: 60,
      purchasedCreditsHeldMinutes: 15,
      freeAllowanceMinutes: 180,
      freeUsedMinutes: 20,
    });
    expect(userHistory.body.data.refunds.items).toHaveLength(1);

    const invalidDates = await admin.agent.get('/api/admin/revenue/overview?range=custom&from=2026-02-30&to=2026-03-01');
    expect(invalidDates.status).toBe(400);

    const exported = await admin.agent.get('/api/admin/payments/export?status=PAID');
    expect(exported.status).toBe(200);
    expect(exported.headers['content-type']).toMatch(/text\/csv/);
    expect(exported.text).toContain('Internal Order ID');
    expect(await AuditLog.countDocuments({ action: 'PAYMENTS_EXPORTED' })).toBe(1);
    expect(await Payment.countDocuments({ _id: paid._id })).toBe(1);
    expect(await Payment.countDocuments({ _id: authorized._id })).toBe(1);
    expect(env.NODE_ENV).toBe('test');
  });
});
