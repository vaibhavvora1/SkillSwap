import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { env } from '../../config/env.js';
import { PAYMENT_PACKAGES } from '../payments/payment.service.js';
import { Payment } from '../payments/payment.model.js';
import { PaymentRefund } from '../payments/paymentRefund.model.js';
import { WebhookEvent } from '../payments/webhookEvent.model.js';
import { LedgerEntry } from '../wallet/ledger.model.js';
import { Wallet } from '../wallet/wallet.model.js';
import { User } from '../users/user.model.js';
import { AuditLog } from './auditLog.model.js';

const SUCCESS_STATUSES = ['PAID', 'REFUNDED'];
const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function resolveAdminDateRange({ range = '30d', from, to } = {}) {
  const today = utcDay(new Date());
  const tomorrow = new Date(today.getTime() + DAY_MS);
  let start;
  let end = tomorrow;

  if (range === 'today') start = today;
  else if (range === '7d') start = new Date(today.getTime() - 6 * DAY_MS);
  else if (range === '30d') start = new Date(today.getTime() - 29 * DAY_MS);
  else if (range === 'this-month') start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  else if (range === 'last-month') {
    end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 1, 1));
  } else if (range === 'this-year') start = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
  else if (range === 'custom') {
    start = new Date(`${from}T00:00:00.000Z`);
    end = new Date(`${to}T00:00:00.000Z`);
    end = new Date(end.getTime() + DAY_MS);
  } else {
    throw new AppError('VALIDATION_ERROR', 400, [], 'Unsupported revenue date range');
  }

  return { start, end };
}

function rangeCondition(field, range) {
  const condition = {};
  if (range?.start) condition.$gte = range.start;
  if (range?.end) condition.$lt = range.end;
  return Object.keys(condition).length ? { [field]: mongoose.trusted(condition) } : {};
}

function successfulPaymentMatch(range) {
  return {
    status: { $in: SUCCESS_STATUSES },
    ...rangeCondition('paidAt', range),
    $or: [{ signatureVerified: true }, { webhookVerified: true }],
  };
}

function regexFor(value) {
  return new RegExp(value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function partialRefundExpr() {
  return mongoose.trusted({ $lt: ['$refundedAmount', '$amount'] });
}

function paymentStatusFilter(status) {
  if (!status || status === 'ALL') return {};
  if (status === 'AUTHORIZED') return { status: 'PENDING', providerStatus: 'authorized' };
  if (status === 'CAPTURED' || status === 'PAID' || status === 'SUCCESSFUL') {
    return {
      status: mongoose.trusted({ $in: SUCCESS_STATUSES }),
      $or: [{ signatureVerified: true }, { webhookVerified: true }],
    };
  }
  if (status === 'PARTIALLY_REFUNDED') {
    return {
      status: 'PAID',
      refundedAmount: mongoose.trusted({ $gt: 0 }),
      $expr: partialRefundExpr(),
    };
  }
  return { status };
}

function paymentDisplayStatus(payment) {
  if (payment.status === 'PENDING' && payment.providerStatus === 'authorized') return 'AUTHORIZED';
  if (SUCCESS_STATUSES.includes(payment.status) && !payment.signatureVerified && !payment.webhookVerified) return 'UNVERIFIED';
  if (payment.status === 'PAID' && Number(payment.refundedAmount || 0) > 0 && payment.refundedAmount < payment.amount) {
    return 'PARTIALLY_REFUNDED';
  }
  return payment.status;
}

function mapPayment(payment, user, ledger) {
  const refundedAmount = Number(payment.refundedAmount || 0);
  return {
    id: String(payment._id),
    transactionId: ledger?.transactionId || null,
    internalOrderId: payment.internalOrderId,
    razorpayOrderId: payment.razorpayOrderId || null,
    razorpayPaymentId: payment.razorpayPaymentId || null,
    customer: user ? { id: String(user._id), name: user.name, email: user.email } : null,
    packageId: payment.packageId,
    packageName: payment.packageName,
    amountPaise: payment.amount,
    currency: payment.currency,
    creditsPurchasedSeconds: payment.creditsPurchased,
    hoursPurchased: payment.creditsPurchased / 3600,
    paymentMethod: payment.paymentMethod || null,
    status: paymentDisplayStatus(payment),
    providerStatus: payment.providerStatus || payment.status.toLowerCase(),
    refundStatus: refundedAmount <= 0 ? 'NONE' : refundedAmount >= payment.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
    refundedAmountPaise: refundedAmount,
    refundCreditShortfallMinutes: Number(payment.refundCreditShortfall || 0),
    signatureVerified: Boolean(payment.signatureVerified),
    webhookVerified: Boolean(payment.webhookVerified),
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    paidAt: payment.paidAt || null,
  };
}

async function sumCaptured(range) {
  const [row] = await Payment.aggregate([
    { $match: successfulPaymentMatch(range) },
    { $group: { _id: null, amountPaise: { $sum: '$amount' } } },
  ]);
  return Number(row?.amountPaise || 0);
}

async function legacyRefundTotals(range, userId) {
  const match = {
    refundedAmount: { $gt: 0 },
    ...rangeCondition('updatedAt', range),
    ...(userId ? { userId: new mongoose.Types.ObjectId(userId) } : {}),
  };
  const [row] = await Payment.aggregate([
    { $match: match },
    {
      $lookup: {
        from: PaymentRefund.collection.name,
        let: { paymentId: '$_id' },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ['$paymentId', '$$paymentId'] }, { $eq: ['$status', 'PROCESSED'] }] } } },
          { $group: { _id: null, amountPaise: { $sum: '$amount' } } },
        ],
        as: 'processedRefunds',
      },
    },
    { $set: { recordedRefundPaise: { $ifNull: [{ $arrayElemAt: ['$processedRefunds.amountPaise', 0] }, 0] } } },
    { $project: { updatedAt: 1, legacyRefundPaise: { $max: [0, { $subtract: ['$refundedAmount', '$recordedRefundPaise'] }] } } },
    { $match: { legacyRefundPaise: { $gt: 0 } } },
    { $group: { _id: null, amountPaise: { $sum: '$legacyRefundPaise' } } },
  ]);
  return Number(row?.amountPaise || 0);
}

async function getRefundTotal(range, userId) {
  const filter = {
    status: 'PROCESSED',
    ...rangeCondition('createdAt', range),
    ...(userId ? { userId: new mongoose.Types.ObjectId(userId) } : {}),
  };
  const [recordedRows, legacyPaise] = await Promise.all([
    PaymentRefund.aggregate([
      { $match: filter },
      { $group: { _id: null, amountPaise: { $sum: '$amount' } } },
    ]),
    legacyRefundTotals(range, userId),
  ]);
  return Number(recordedRows[0]?.amountPaise || 0) + legacyPaise;
}

async function refundSeries(range, unit) {
  const [recordedRows, legacyRows] = await Promise.all([
    PaymentRefund.aggregate([
      { $match: { status: 'PROCESSED', ...rangeCondition('createdAt', range) } },
      { $group: { _id: bucketExpression('createdAt', unit), amountPaise: { $sum: '$amount' }, refunds: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      { $match: { refundedAmount: { $gt: 0 }, ...rangeCondition('updatedAt', range) } },
      {
        $lookup: {
          from: PaymentRefund.collection.name,
          let: { paymentId: '$_id' },
          pipeline: [
            { $match: { $expr: { $and: [{ $eq: ['$paymentId', '$$paymentId'] }, { $eq: ['$status', 'PROCESSED'] }] } } },
            { $group: { _id: null, amountPaise: { $sum: '$amount' } } },
          ],
          as: 'processedRefunds',
        },
      },
      { $set: { recordedRefundPaise: { $ifNull: [{ $arrayElemAt: ['$processedRefunds.amountPaise', 0] }, 0] } } },
      { $set: { legacyRefundPaise: { $max: [0, { $subtract: ['$refundedAmount', '$recordedRefundPaise'] }] } } },
      { $match: { legacyRefundPaise: { $gt: 0 } } },
      { $group: { _id: bucketExpression('updatedAt', unit), amountPaise: { $sum: '$legacyRefundPaise' }, refunds: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const byDate = new Map();
  for (const row of [...recordedRows, ...legacyRows]) {
    const key = new Date(row._id).toISOString();
    const current = byDate.get(key) || { _id: row._id, amountPaise: 0, refunds: 0 };
    current.amountPaise += Number(row.amountPaise || 0);
    current.refunds += Number(row.refunds || 0);
    byDate.set(key, current);
  }
  return [...byDate.values()].sort((a, b) => a._id - b._id);
}

function intersectRanges(left, right) {
  const start = new Date(Math.max(left.start.getTime(), right.start.getTime()));
  const end = new Date(Math.min(left.end.getTime(), right.end.getTime()));
  return end > start ? { start, end } : null;
}

export async function getRevenueOverview(input) {
  const range = resolveAdminDateRange(input);
  const today = utcDay(new Date());
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const todayRange = intersectRanges(range, { start: today, end: new Date(today.getTime() + DAY_MS) });
  const monthRange = intersectRanges(range, { start: monthStart, end: new Date(today.getTime() + DAY_MS) });
  const [capturedRows, refundsRows, failedPayments, pendingPayments, todayRevenuePaise, monthRevenuePaise] = await Promise.all([
    Payment.aggregate([
      { $match: successfulPaymentMatch(range) },
      { $group: { _id: null, amountPaise: { $sum: '$amount' }, payments: { $sum: 1 }, creditsSeconds: { $sum: '$creditsPurchased' } } },
    ]),
    getRefundTotal(range),
    Payment.countDocuments({ status: 'FAILED', ...rangeCondition('createdAt', range) }),
    Payment.countDocuments({ status: mongoose.trusted({ $in: ['CREATED', 'PENDING'] }), ...rangeCondition('createdAt', range) }),
    todayRange ? sumCaptured(todayRange) : Promise.resolve(0),
    monthRange ? sumCaptured(monthRange) : Promise.resolve(0),
  ]);

  const captured = capturedRows[0] || {};
  const totalRevenuePaise = Number(captured.amountPaise || 0);
  const totalRefundedPaise = Number(refundsRows || 0);
  const successfulPayments = Number(captured.payments || 0);

  return {
    range: { preset: input.range, from: range.start.toISOString(), toExclusive: range.end.toISOString() },
    currency: 'INR',
    totalRevenuePaise,
    netRevenuePaise: Math.max(0, totalRevenuePaise - totalRefundedPaise),
    todayRevenuePaise,
    monthRevenuePaise,
    successfulPayments,
    failedPayments,
    totalRefundedPaise,
    pendingPayments,
    creditsSoldHours: Number(captured.creditsSeconds || 0) / 3600,
    averageTransactionPaise: successfulPayments ? Math.round(totalRevenuePaise / successfulPayments) : 0,
  };
}

function bucketExpression(field, unit) {
  return { $dateTrunc: { date: `$${field}`, unit, timezone: 'UTC', ...(unit === 'week' ? { startOfWeek: 'monday' } : {}) } };
}

async function revenueSeries(range, unit) {
  const [payments, refunds] = await Promise.all([
    Payment.aggregate([
      { $match: successfulPaymentMatch(range) },
      { $group: { _id: bucketExpression('paidAt', unit), revenuePaise: { $sum: '$amount' }, payments: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    refundSeries(range, unit),
  ]);
  const refundMap = new Map(refunds.map((row) => [new Date(row._id).toISOString(), Number(row.amountPaise || 0)]));
  const paymentMap = new Map(payments.map((row) => [new Date(row._id).toISOString(), row]));
  const keys = [...new Set([...paymentMap.keys(), ...refundMap.keys()])].sort();
  return keys.map((key) => {
    const payment = paymentMap.get(key) || {};
    const revenuePaise = Number(payment.revenuePaise || 0);
    const refundPaise = refundMap.get(key) || 0;
    return {
      date: key,
      label: key.slice(0, 10),
      revenuePaise,
      refundPaise,
      netPaise: Math.max(0, revenuePaise - refundPaise),
      payments: Number(payment.payments || 0),
    };
  });
}

export async function getRevenueAnalytics(input) {
  const range = resolveAdminDateRange(input);
  const paymentCreatedRange = rangeCondition('createdAt', range);
  const [daily, weekly, monthly, yearly, statusRows, methodRows, refundDaily, newPayingCustomers] = await Promise.all([
    revenueSeries(range, 'day'),
    revenueSeries(range, 'week'),
    revenueSeries(range, 'month'),
    revenueSeries(range, 'year'),
    Payment.aggregate([
      {
        $match: {
          ...paymentCreatedRange,
          $or: [
            { status: { $nin: SUCCESS_STATUSES } },
            {
              $and: [
                { status: { $in: SUCCESS_STATUSES } },
                { $or: [{ signatureVerified: true }, { webhookVerified: true }] },
              ],
            },
          ],
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      { $match: successfulPaymentMatch(range) },
      { $group: { _id: { $ifNull: ['$paymentMethod', 'Unknown'] }, payments: { $sum: 1 }, revenuePaise: { $sum: '$amount' } } },
      { $sort: { revenuePaise: -1 } },
    ]),
    refundSeries(range, 'day'),
    Payment.aggregate([
      { $match: successfulPaymentMatch(null) },
      { $group: { _id: '$userId', firstPaidAt: { $min: '$paidAt' } } },
      { $match: rangeCondition('firstPaidAt', range) },
      { $group: { _id: bucketExpression('firstPaidAt', 'month'), customers: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const packagePerformance = await getPackagePerformance(input);
  const paymentMethods = methodRows.map((row) => ({ method: String(row._id || 'Unknown'), payments: row.payments, revenuePaise: row.revenuePaise }));
  const statuses = statusRows.map((row) => ({ status: String(row._id), count: row.count }));
  const refundTrends = refundDaily.map((row) => ({
    date: new Date(row._id).toISOString(),
    label: new Date(row._id).toISOString().slice(0, 10),
    amountPaise: Number(row.amountPaise || 0),
    refunds: row.refunds,
  }));
  const firstPayingSeries = newPayingCustomers.map((row) => ({
    date: new Date(row._id).toISOString(),
    label: new Date(row._id).toISOString().slice(0, 10),
    customers: row.customers,
  }));

  return { daily, weekly, monthly, yearly, statuses, packagePerformance, paymentMethods, refundTrends, newPayingCustomers: firstPayingSeries };
}

export async function getPackagePerformance(input) {
  const range = resolveAdminDateRange(input);
  const [paidRows, freeRows] = await Promise.all([
    Payment.aggregate([
      { $match: successfulPaymentMatch(range) },
      { $group: { _id: '$packageId', purchases: { $sum: 1 }, revenuePaise: { $sum: '$amount' }, creditsSeconds: { $sum: '$creditsPurchased' } } },
    ]),
    LedgerEntry.aggregate([
      { $match: { type: 'SIGNUP_BONUS', ...rangeCondition('createdAt', range) } },
      { $group: { _id: null, purchases: { $sum: 1 }, creditMinutes: { $sum: '$amount' } } },
    ]),
  ]);
  const paidMap = new Map(paidRows.map((row) => [String(row._id), row]));
  const free = freeRows[0] || {};
  const packages = [
    { id: 'free', name: 'Free', pricePaise: 0, hoursIncluded: env.SIGNUP_BONUS_MINUTES / 60, purchases: Number(free.purchases || 0), revenuePaise: 0, hoursSold: Number(free.creditMinutes || 0) / 60 },
    ...Object.values(PAYMENT_PACKAGES).map((item) => {
      const row = paidMap.get(item.id) || {};
      return {
        id: item.id,
        name: item.name,
        pricePaise: item.amount,
        hoursIncluded: item.creditsPurchased / 3600,
        purchases: Number(row.purchases || 0),
        revenuePaise: Number(row.revenuePaise || 0),
        hoursSold: Number(row.creditsSeconds || 0) / 3600,
      };
    }),
  ];
  const totalPurchases = packages.reduce((sum, item) => sum + item.purchases, 0);
  return packages.map((item) => ({
    ...item,
    purchaseSharePercent: totalPurchases ? (item.purchases / totalPurchases) * 100 : 0,
    averageRevenuePaise: item.purchases ? Math.round(item.revenuePaise / item.purchases) : 0,
  }));
}

async function buildPaymentFilter({ q, status, from, to } = {}) {
  const filter = {};
  const clauses = [];
  const statusFilter = paymentStatusFilter(status);
  if (statusFilter.$or) {
    const { $or, ...rest } = statusFilter;
    Object.assign(filter, rest);
    clauses.push({ $or });
  } else {
    Object.assign(filter, statusFilter);
  }
  if (from || to) {
    const start = from ? new Date(`${from}T00:00:00.000Z`) : null;
    const end = to ? new Date(new Date(`${to}T00:00:00.000Z`).getTime() + DAY_MS) : null;
    Object.assign(filter, rangeCondition('createdAt', { start, end }));
  }
  if (q?.trim()) {
    const regex = regexFor(q);
    const matchingUsers = await User.find({ $or: [{ name: regex }, { email: regex }] }).select('_id').limit(1000).lean();
    const userIds = matchingUsers.map((user) => user._id);
    const searchOr = [
      { internalOrderId: regex },
      { razorpayOrderId: regex },
      { razorpayPaymentId: regex },
    ];
    if (userIds.length) searchOr.push({ userId: mongoose.trusted({ $in: userIds }) });
    clauses.push({ $or: searchOr });
  }
  if (clauses.length) filter.$and = clauses;
  return filter;
}

async function mapPaymentRows(payments) {
  if (!payments.length) return [];
  const userIds = [...new Set(payments.map((payment) => String(payment.userId)))].map((id) => new mongoose.Types.ObjectId(id));
  const paymentIds = payments.map((payment) => payment._id);
  const [users, ledgerRows] = await Promise.all([
    User.find({ _id: mongoose.trusted({ $in: userIds }) }).select('name email').lean(),
    LedgerEntry.find({ paymentId: mongoose.trusted({ $in: paymentIds }), type: 'PURCHASE' }).select('paymentId transactionId').lean(),
  ]);
  const userMap = new Map(users.map((user) => [String(user._id), user]));
  const ledgerMap = new Map(ledgerRows.map((entry) => [String(entry.paymentId), entry]));
  return payments.map((payment) => mapPayment(payment, userMap.get(String(payment.userId)), ledgerMap.get(String(payment._id))));
}

export async function listAdminPayments(input = {}) {
  const page = Number(input.page || 1);
  const limit = Number(input.limit || 25);
  const filter = await buildPaymentFilter(input);
  const [docs, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Payment.countDocuments(filter),
  ]);
  return { items: await mapPaymentRows(docs), meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getAdminPaymentDetail(paymentId) {
  if (!mongoose.isValidObjectId(paymentId)) throw new AppError('NOT_FOUND', 404, [], 'Payment not found');
  const payment = await Payment.findById(paymentId).lean();
  if (!payment) throw new AppError('NOT_FOUND', 404, [], 'Payment not found');
  const [user, ledger, refunds, webhookEvents] = await Promise.all([
    User.findById(payment.userId).select('name email role status emailVerified').lean(),
    LedgerEntry.find({ paymentId: payment._id }).sort({ createdAt: 1 }).lean(),
    PaymentRefund.find({ paymentId: payment._id }).sort({ createdAt: -1 }).lean(),
    WebhookEvent.find({ paymentId: payment.razorpayPaymentId }).sort({ createdAt: -1 }).lean(),
  ]);
  return {
    payment: mapPayment(payment, user, ledger.find((entry) => entry.type === 'PURCHASE')),
    customer: user ? { id: String(user._id), name: user.name, email: user.email, role: user.role, status: user.status, emailVerified: Boolean(user.emailVerified) } : null,
    creditAllocations: ledger.map((entry) => ({
      transactionId: entry.transactionId || null,
      type: entry.type,
      direction: entry.direction,
      creditsMinutes: entry.amount,
      purchasedMinutes: entry.purchasedAmount || (entry.type === 'PURCHASE' ? entry.amount : 0),
      balanceBefore: entry.balanceBefore ?? null,
      balanceAfter: entry.balanceAfter ?? null,
      reason: entry.reason || '',
      createdAt: entry.createdAt,
    })),
    refunds: refunds.map((refund) => ({
      id: String(refund._id),
      razorpayRefundId: refund.razorpayRefundId,
      amountPaise: refund.amount,
      currency: refund.currency,
      status: refund.status,
      creditRemovedMinutes: refund.creditRemoved || 0,
      creditShortfallMinutes: refund.creditShortfall || 0,
      createdAt: refund.createdAt,
      updatedAt: refund.updatedAt,
    })),
    webhookEvents: webhookEvents.map((event) => ({ eventId: event.eventId, eventType: event.eventType, receivedAt: event.createdAt })),
  };
}

export async function getAdminUserPayments(userId, { page = 1, limit = 25 } = {}) {
  if (!mongoose.isValidObjectId(userId)) throw new AppError('NOT_FOUND', 404, [], 'User not found');
  const user = await User.findById(userId).select('name email').lean();
  if (!user) throw new AppError('NOT_FOUND', 404, [], 'User not found');
  const filter = { userId: user._id };
  const [paymentDocs, totalPayments, refundDocs, totalRefunds, wallet, signupRows, freeSpendRows, paymentStats] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Payment.countDocuments(filter),
    PaymentRefund.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    PaymentRefund.countDocuments(filter),
    Wallet.findOne({ userId: user._id }).lean(),
    LedgerEntry.aggregate([{ $match: { userId: user._id, type: 'SIGNUP_BONUS' } }, { $group: { _id: null, totalMinutes: { $sum: '$amount' } } }]),
    LedgerEntry.aggregate([{ $match: { userId: user._id, type: 'RELEASE_OUT' } }, { $group: { _id: null, totalMinutes: { $sum: { $subtract: ['$amount', { $ifNull: ['$purchasedAmount', 0] }] } } } }]),
    Payment.aggregate([
      { $match: { userId: user._id, ...successfulPaymentMatch(null) } },
      { $group: { _id: null, spentPaise: { $sum: '$amount' }, purchases: { $sum: 1 }, hours: { $sum: { $divide: ['$creditsPurchased', 3600] } }, latestPaymentAt: { $max: '$paidAt' } } },
    ]),
  ]);
  const totalRefundedPaise = await getRefundTotal(null, user._id);
  const [rows] = await Promise.all([mapPaymentRows(paymentDocs)]);
  const summary = paymentStats[0] || {};
  const freeAllowanceMinutes = Number(signupRows[0]?.totalMinutes || 0);
  const freeUsedMinutes = Math.min(freeAllowanceMinutes, Number(freeSpendRows[0]?.totalMinutes || 0));
  return {
    customer: { id: String(user._id), name: user.name, email: user.email },
    summary: {
      totalSpentPaise: Number(summary.spentPaise || 0),
      totalRefundedPaise,
      netSpentPaise: Math.max(0, Number(summary.spentPaise || 0) - totalRefundedPaise),
      successfulPurchases: Number(summary.purchases || 0),
      hoursPurchased: Number(summary.hours || 0),
      purchasedCreditsRemainingMinutes: Number(wallet?.purchasedBalance || 0),
      purchasedCreditsHeldMinutes: Number(wallet?.heldPurchased || 0),
      freeAllowanceMinutes,
      freeUsedMinutes,
      freeRemainingMinutes: Math.max(0, freeAllowanceMinutes - freeUsedMinutes),
      latestPaymentAt: summary.latestPaymentAt || null,
    },
    payments: { items: rows, meta: { page, limit, total: totalPayments, pages: Math.ceil(totalPayments / limit) } },
    refunds: {
      items: refundDocs.map((refund) => ({ id: String(refund._id), razorpayRefundId: refund.razorpayRefundId, amountPaise: refund.amount, status: refund.status, createdAt: refund.createdAt, creditRemovedMinutes: refund.creditRemoved || 0, creditShortfallMinutes: refund.creditShortfall || 0 })),
      meta: { page, limit, total: totalRefunds, pages: Math.ceil(totalRefunds / limit) },
    },
  };
}

function csvCell(value) {
  const raw = String(value ?? '');
  return `"${raw.replace(/"/g, '""')}"`;
}

export async function exportAdminPayments(input, adminId, ip) {
  const filter = await buildPaymentFilter(input);
  const docs = await Payment.find(filter).sort({ createdAt: -1, _id: -1 }).limit(10000).lean();
  const rows = await mapPaymentRows(docs);
  await AuditLog.create({
    kind: 'admin',
    action: 'PAYMENTS_EXPORTED',
    actorId: adminId,
    targetType: 'Payment',
    reason: 'Exported filtered payment records as CSV',
    meta: { count: rows.length, status: input.status || 'ALL', from: input.from || null, to: input.to || null },
    ip,
  });
  const columns = ['Transaction ID', 'Internal Order ID', 'Razorpay Order ID', 'Razorpay Payment ID', 'Customer Name', 'Customer Email', 'Package', 'Amount INR', 'Hours Purchased', 'Payment Method', 'Payment Status', 'Refund Status', 'Refunded INR', 'Payment Date'];
  const lines = rows.map((row) => [
    row.transactionId,
    row.internalOrderId,
    row.razorpayOrderId,
    row.razorpayPaymentId,
    row.customer?.name,
    row.customer?.email,
    row.packageName,
    (row.amountPaise / 100).toFixed(2),
    row.hoursPurchased,
    row.paymentMethod,
    row.status,
    row.refundStatus,
    (row.refundedAmountPaise / 100).toFixed(2),
    row.paidAt || row.createdAt,
  ].map(csvCell).join(','));
  return `${columns.map(csvCell).join(',')}\r\n${lines.join('\r\n')}`;
}
