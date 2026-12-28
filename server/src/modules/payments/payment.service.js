import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { User } from '../users/user.model.js';
import { LedgerEntry } from '../wallet/ledger.model.js';
import { Wallet } from '../wallet/wallet.model.js';
import { Payment } from './payment.model.js';
import { PaymentRefund } from './paymentRefund.model.js';
import { WebhookEvent } from './webhookEvent.model.js';

export const PAYMENT_PACKAGES = Object.freeze({
  starter: Object.freeze({ id: 'starter', name: 'Starter', amount: 9900, creditsPurchased: 3600, hours: 1 }),
  popular: Object.freeze({ id: 'popular', name: 'Popular', amount: 24900, creditsPurchased: 10800, hours: 3 }),
  'best-value': Object.freeze({ id: 'best-value', name: 'Best Value', amount: 39900, creditsPurchased: 18000, hours: 5 }),
});

let gateway;

function getGateway() {
  const requiredCredentials = [
    ['RAZORPAY_KEY_ID', env.RAZORPAY_KEY_ID],
    ['RAZORPAY_KEY_SECRET', env.RAZORPAY_KEY_SECRET],
    ['RAZORPAY_WEBHOOK_SECRET', env.RAZORPAY_WEBHOOK_SECRET],
  ];
  const missingCredentials = requiredCredentials
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missingCredentials.length) {
    throw new AppError(
      'PAYMENTS_UNAVAILABLE',
      503,
      [],
      `Payments are not configured on this server. Missing environment variables: ${missingCredentials.join(', ')}`,
    );
  }
  gateway ??= new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  return gateway;
}

function paymentDto(payment) {
  return {
    id: String(payment._id),
    internalOrderId: payment.internalOrderId,
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId: payment.razorpayPaymentId,
    packageId: payment.packageId,
    packageName: payment.packageName,
    amount: payment.amount,
    currency: payment.currency,
    creditsPurchased: payment.creditsPurchased,
    status: payment.status,
    paymentMethod: payment.paymentMethod,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    paidAt: payment.paidAt,
    refundedAmount: payment.refundedAmount || 0,
    refundCreditShortfall: payment.refundCreditShortfall || 0,
  };
}

function checkoutDto(payment) {
  return {
    payment: paymentDto(payment),
    checkout: {
      keyId: env.RAZORPAY_KEY_ID,
      orderId: payment.razorpayOrderId,
      amount: payment.amount,
      currency: payment.currency,
      name: 'SkillSwap',
      description: `${payment.packageName} time credits`,
    },
  };
}

export function listPackages() {
  return Object.values(PAYMENT_PACKAGES).map((item) => ({
    ...item,
    effectivePricePerHour: Number((item.amount / 100 / item.hours).toFixed(2)),
    savings: item.hours * 99 - item.amount / 100,
  }));
}

export async function createOrder({ userId, packageId, idempotencyKey }) {
  const item = PAYMENT_PACKAGES[packageId];
  if (!item) throw new AppError('VALIDATION_ERROR', 400, [{ path: 'body.packageId', message: 'Unknown credit package' }], 'Invalid credit package');
  const rzp = getGateway();
  let payment;

  try {
    [payment] = await Payment.create([{
      userId,
      internalOrderId: crypto.randomUUID(),
      amount: item.amount,
      currency: 'INR',
      packageId: item.id,
      packageName: item.name,
      creditsPurchased: item.creditsPurchased,
      status: 'CREATED',
      idempotencyKey,
    }]);
  } catch (err) {
    if (err?.code !== 11000 || !idempotencyKey) throw err;
    const existing = await Payment.findOne({ userId, idempotencyKey });
    if (!existing) throw err;
    if (existing.packageId !== packageId) {
      throw new AppError('IDEMPOTENCY_CONFLICT', 409, [], 'This idempotency key was already used for a different package');
    }
    if (existing.razorpayOrderId) return checkoutDto(existing);
    throw new AppError('ORDER_PROCESSING', 409, [], 'This order is still being prepared. Retry with the same key shortly');
  }

  try {
    const order = await rzp.orders.create({
      amount: item.amount,
      currency: 'INR',
      receipt: payment.internalOrderId,
      notes: { internalOrderId: payment.internalOrderId, packageId: item.id },
    });
    if (order.amount !== item.amount || order.currency !== 'INR') {
      throw new AppError('PAYMENT_PROVIDER_ERROR', 502, [], 'Razorpay returned an unexpected order amount');
    }
    payment.razorpayOrderId = order.id;
    payment.status = 'PENDING';
    payment.providerStatus = order.status || 'created';
    await payment.save();
    return checkoutDto(payment);
  } catch (err) {
    await Payment.updateOne({ _id: payment._id, status: 'CREATED' }, { $set: { status: 'FAILED' } });
    if (err instanceof AppError) throw err;
    throw new AppError('PAYMENT_PROVIDER_ERROR', 502, [], 'Could not create a Razorpay order');
  }
}

function safeCompareHex(actual, expected) {
  if (typeof actual !== 'string' || !/^[a-f\d]{64}$/i.test(actual)) return false;
  const actualBuffer = Buffer.from(actual, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function checkoutSignature(orderId, paymentId) {
  return crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
}

function verifyWebhookSignature(rawBody, signature) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string') return false;
  const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return safeCompareHex(signature, expected);
}

async function reconcileCapturedInSession({ orderId, internalOrderId, paymentId, amount, currency, method, signatureVerified = false, webhookVerified = false }, dbSession) {
  const lookup = [{ razorpayOrderId: orderId }];
  if (internalOrderId) lookup.push({ internalOrderId });
  const payment = await Payment.findOne({ $or: lookup }).session(dbSession);
  if (!payment) throw new AppError('NOT_FOUND', 404, [], 'Payment order not found');
  if (payment.razorpayOrderId && payment.razorpayOrderId !== orderId) {
    throw new AppError('PAYMENT_MISMATCH', 409, [], 'Payment order ID does not match the internal order');
  }
  if (amount !== payment.amount || currency !== payment.currency) {
    throw new AppError('PAYMENT_MISMATCH', 409, [], 'Captured payment does not match the order');
  }
  if (payment.status === 'REFUNDED') return { payment, duplicate: true };
  if (payment.status === 'PAID') {
    if (payment.razorpayPaymentId !== paymentId) {
      throw new AppError('PAYMENT_MISMATCH', 409, [], 'Order is already associated with a different payment');
    }
    payment.signatureVerified ||= signatureVerified;
    payment.webhookVerified ||= webhookVerified;
    if (method) payment.paymentMethod = method;
    await payment.save({ session: dbSession });
    return { payment, duplicate: true };
  }

  const duplicatePayment = await Payment.findOne({ razorpayPaymentId: paymentId }).select('_id').session(dbSession).lean();
  if (duplicatePayment && String(duplicatePayment._id) !== String(payment._id)) {
    throw new AppError('PAYMENT_REPLAYED', 409, [], 'Payment ID is already linked to another order');
  }
  const wallet = await Wallet.findOneAndUpdate(
    { userId: payment.userId },
    { $inc: { balance: payment.creditsPurchased / 60, purchasedBalance: payment.creditsPurchased / 60 } },
    { returnDocument: 'after', session: dbSession },
  );
  if (!wallet) throw new AppError('NOT_FOUND', 404, [], 'Credit wallet not found');

  await LedgerEntry.create([{
    walletId: wallet._id,
    userId: payment.userId,
    paymentId: payment._id,
    type: 'PURCHASE',
    direction: 'credit',
    amount: payment.creditsPurchased / 60,
    balanceBefore: wallet.balance - payment.creditsPurchased / 60,
    balanceAfter: wallet.balance,
    idempotencyKey: `payment:${payment.internalOrderId}`,
    reason: `${payment.packageName} credit purchase`,
  }], { session: dbSession });

  payment.razorpayPaymentId = paymentId;
  payment.razorpayOrderId = orderId;
  payment.status = 'PAID';
  payment.providerStatus = 'captured';
  payment.paymentMethod = method || payment.paymentMethod;
  payment.signatureVerified ||= signatureVerified;
  payment.webhookVerified ||= webhookVerified;
  payment.paidAt = new Date();
  await payment.save({ session: dbSession });
  return { payment, wallet, duplicate: false };
}

async function reconcileCaptured(details, dbSession = null) {
  const session = dbSession || (await mongoose.startSession());
  let result;
  try {
    if (dbSession) return await reconcileCapturedInSession(details, session);
    await session.withTransaction(async () => {
      result = await reconcileCapturedInSession(details, session);
    });
    return result;
  } finally {
    if (!dbSession) await session.endSession();
  }
}

export async function verifyCheckout({ userId, orderId, paymentId, signature }) {
  const payment = await Payment.findOne({ userId, razorpayOrderId: orderId });
  if (!payment) throw new AppError('NOT_FOUND', 404, [], 'Payment order not found');
  if (!safeCompareHex(signature, checkoutSignature(orderId, paymentId))) {
    throw new AppError('INVALID_PAYMENT_SIGNATURE', 400, [], 'Payment signature could not be verified');
  }

  const providerPayment = await getGateway().payments.fetch(paymentId).catch(() => null);
  if (!providerPayment || providerPayment.order_id !== orderId || providerPayment.amount !== payment.amount || providerPayment.currency !== payment.currency) {
    throw new AppError('PAYMENT_MISMATCH', 409, [], 'Razorpay payment does not match this order');
  }
  if (providerPayment.status === 'captured') {
    const result = await reconcileCaptured({
      orderId,
      paymentId,
      amount: providerPayment.amount,
      currency: providerPayment.currency,
      method: providerPayment.method,
      signatureVerified: true,
    });
    return { payment: paymentDto(result.payment), duplicate: result.duplicate };
  }

  const status = providerPayment.status === 'failed' ? 'FAILED' : 'PENDING';
  await Payment.updateOne(
    { _id: payment._id, status: mongoose.trusted({ $nin: ['PAID', 'REFUNDED'] }) },
    { $set: { status, providerStatus: providerPayment.status, signatureVerified: true } },
  );
  const refreshed = await Payment.findById(payment._id).lean();
  return { payment: paymentDto(refreshed), duplicate: false };
}

async function processRefundInSession(refund, eventId, eventType, dbSession) {
  const existingRefund = await PaymentRefund.findOne({ razorpayRefundId: refund.id }).session(dbSession);
  if (existingRefund?.status === 'PROCESSED') return { duplicate: true };

  const payment = await Payment.findOne({ razorpayPaymentId: refund.payment_id }).session(dbSession);
  if (!payment) return { payment: null, duplicate: false };

  const providerStatus = String(refund.status || '').toLowerCase();
  const refundStatus = eventType === 'refund.failed' || providerStatus === 'failed'
    ? 'FAILED'
    : eventType === 'refund.processed' || providerStatus === 'processed'
      ? 'PROCESSED'
      : 'PENDING';
  const refundRecord = existingRefund || new PaymentRefund({
    paymentId: payment._id,
    userId: payment.userId,
    razorpayRefundId: refund.id,
    razorpayPaymentId: refund.payment_id,
    amount: Number(refund.amount),
    currency: refund.currency || payment.currency,
  });
  refundRecord.status = refundStatus;
  refundRecord.webhookEventId = eventId;
  refundRecord.creditRemoved = 0;
  refundRecord.creditShortfall = 0;

  if (refundStatus === 'PROCESSED' && payment.status !== 'REFUNDED') {
    const totalRefunded = Math.min(payment.amount, (payment.refundedAmount || 0) + Number(refund.amount || 0));
    const targetMinutes = Math.floor((totalRefunded / payment.amount) * (payment.creditsPurchased / 60));
    const alreadyRemoved = payment.refundCreditRemoved || 0;
    const toRecover = Math.max(0, targetMinutes - alreadyRemoved);
    let removed = 0;
    if (toRecover > 0) {
      const wallet = await Wallet.findOne({ userId: payment.userId }).session(dbSession);
      const availablePurchased = Math.max(0, Number(wallet?.purchasedBalance || 0) - Number(wallet?.heldPurchased || 0));
      removed = Math.min(toRecover, availablePurchased);
      if (removed > 0) {
        const updated = await Wallet.findOneAndUpdate(
          { _id: wallet._id, $expr: mongoose.trusted({ $gte: [{ $subtract: ['$purchasedBalance', '$heldPurchased'] }, removed] }) },
          { $inc: { balance: -removed, purchasedBalance: -removed } },
          { returnDocument: 'after', session: dbSession },
        );
        if (!updated) throw new AppError('CONFLICT', 409, [], 'Wallet changed while processing refund');
        await LedgerEntry.create([{
          walletId: updated._id,
          userId: payment.userId,
          paymentId: payment._id,
          type: 'PAYMENT_REFUND',
          direction: 'debit',
          amount: removed,
          balanceBefore: updated.balance + removed,
          balanceAfter: updated.balance,
          idempotencyKey: `refund:${payment.internalOrderId}:${refund.id}`,
          reason: 'Purchased credits reversed after Razorpay refund',
        }], { session: dbSession });
      }
    }
    payment.refundedAmount = totalRefunded;
    payment.refundCreditRemoved = alreadyRemoved + removed;
    payment.refundCreditShortfall = Math.max(0, targetMinutes - payment.refundCreditRemoved);
    payment.webhookVerified = true;
    if (totalRefunded >= payment.amount) payment.status = 'REFUNDED';
    await payment.save({ session: dbSession });
    refundRecord.creditRemoved = removed;
    refundRecord.creditShortfall = Math.max(0, toRecover - removed);
  }

  await refundRecord.save({ session: dbSession });
  return { payment, duplicate: false };
}

export async function receiveWebhook({ rawBody, signature, eventId }) {
  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new AppError('INVALID_WEBHOOK_SIGNATURE', 400, [], 'Webhook signature could not be verified');
  }
  if (!eventId || eventId.length > 200) {
    throw new AppError('INVALID_WEBHOOK', 400, [], 'Razorpay event ID is required');
  }
  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new AppError('INVALID_WEBHOOK', 400, [], 'Webhook body is not valid JSON');
  }
  const eventType = event?.event;
  if (!['payment.captured', 'payment.failed', 'order.paid', 'refund.created', 'refund.processed', 'refund.failed'].includes(eventType)) {
    return { ignored: true, duplicate: false };
  }
  const paymentEntity = event?.payload?.payment?.entity;
  const orderEntity = event?.payload?.order?.entity;
  const refundEntity = event?.payload?.refund?.entity;
  let capturedPayment = paymentEntity;
  if (eventType === 'order.paid' && !capturedPayment?.id && orderEntity?.id) {
    const fetched = await getGateway().orders.fetchPayments(orderEntity.id);
    capturedPayment = fetched?.items?.find((entry) => entry.status === 'captured');
  }
  let internalOrderId;
  const eventOrderId = capturedPayment?.order_id || orderEntity?.id;
  if ((eventType === 'payment.captured' || eventType === 'order.paid') && eventOrderId &&
      !(await Payment.exists({ razorpayOrderId: eventOrderId }))) {
    const providerOrder = await getGateway().orders.fetch(eventOrderId);
    internalOrderId = providerOrder?.receipt || providerOrder?.notes?.internalOrderId;
  }

  const dbSession = await mongoose.startSession();
  let duplicate = false;
  try {
    await dbSession.withTransaction(async () => {
      await WebhookEvent.create([{
        eventId,
        eventType,
        paymentId: paymentEntity?.id || refundEntity?.payment_id,
      }], { session: dbSession });

      if ((eventType === 'payment.captured' || eventType === 'order.paid') && capturedPayment?.status === 'captured') {
        const linkedOrderId = capturedPayment.order_id || orderEntity?.id;
        await reconcileCapturedInSession({
          orderId: linkedOrderId,
          internalOrderId,
          paymentId: capturedPayment.id,
          amount: capturedPayment.amount,
          currency: capturedPayment.currency,
          method: capturedPayment.method,
          webhookVerified: true,
        }, dbSession);
      } else if (eventType === 'payment.failed' && paymentEntity?.order_id) {
        await Payment.updateOne(
          { razorpayOrderId: paymentEntity.order_id, status: mongoose.trusted({ $nin: ['PAID', 'REFUNDED'] }) },
          { $set: { status: 'FAILED', providerStatus: paymentEntity.status || 'failed', razorpayPaymentId: paymentEntity.id, webhookVerified: true } },
          { session: dbSession },
        );
      } else if (eventType.startsWith('refund.') && refundEntity?.payment_id && refundEntity.id) {
        const refundResult = await processRefundInSession(refundEntity, eventId, eventType, dbSession);
        if (refundResult?.duplicate) duplicate = true;
      }
    });
  } catch (err) {
    if (err?.code === 11000 && (err?.keyPattern?.eventId || err?.keyPattern?.razorpayRefundId)) duplicate = true;
    else throw err;
  } finally {
    await dbSession.endSession();
  }
  return { ignored: false, duplicate };
}

export async function getPaymentStatus(userId, internalOrderId) {
  const payment = await Payment.findOne({ userId, internalOrderId }).lean();
  if (!payment) throw new AppError('NOT_FOUND', 404, [], 'Payment order not found');
  return paymentDto(payment);
}

export async function getPaymentHistory(userId, { page = 1, limit = 20 } = {}) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const filter = { userId };
  const [payments, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit).lean(),
    Payment.countDocuments(filter),
  ]);
  return { payments: payments.map(paymentDto), meta: { page: safePage, limit: safeLimit, total } };
}

export async function getCreditBalance(userId) {
  const [wallet, user, signupEntries, settledSpend] = await Promise.all([
    Wallet.findOne({ userId }).lean(),
    User.findById(userId).select('emailVerified').lean(),
    LedgerEntry.aggregate([{ $match: { userId: new mongoose.Types.ObjectId(userId), type: 'SIGNUP_BONUS' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    LedgerEntry.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId), type: 'RELEASE_OUT' } },
      { $group: { _id: null, total: { $sum: { $subtract: ['$amount', { $ifNull: ['$purchasedAmount', 0] }] } } } },
    ]),
  ]);
  if (!wallet) throw new AppError('NOT_FOUND', 404, [], 'Credit wallet not found');
  const purchasedCredits = Number(wallet.purchasedBalance || 0);
  const purchasedAvailable = Math.max(0, purchasedCredits - Number(wallet.heldPurchased || 0));
  const available = Math.max(0, Number(wallet.balance || 0) - Number(wallet.held || 0));
  const freeAllowance = Number(signupEntries[0]?.total || 0);
  const freeConsumed = Math.min(freeAllowance, Number(settledSpend[0]?.total || 0));
  return {
    freeCredits: Math.max(0, available - Math.min(purchasedAvailable, available)),
    purchasedCredits: Math.min(purchasedAvailable, available),
    totalCredits: available,
    heldCredits: Number(wallet.held || 0),
    initialFreeAllowance: freeAllowance,
    freeUsageConsumed: freeConsumed,
    freeUsageRemaining: Math.max(0, freeAllowance - freeConsumed),
    pendingFreeAllowance: user?.emailVerified ? 0 : env.SIGNUP_BONUS_MINUTES,
    purchasedCreditsTotal: purchasedCredits,
    timeUnit: 'minutes',
  };
}

export async function getCreditTransactions(userId, options) {
  const { entries, meta } = await (async () => {
    const safeLimit = Math.min(50, Math.max(1, Number(options?.limit) || 20));
    const safePage = Math.max(1, Number(options?.page) || 1);
    const filter = { userId };
    const [rows, total] = await Promise.all([
      LedgerEntry.find(filter).sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit).lean(),
      LedgerEntry.countDocuments(filter),
    ]);
    return { entries: rows, meta: { page: safePage, limit: safeLimit, total } };
  })();
  return { entries, meta };
}

export { paymentDto };
