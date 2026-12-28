import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { User } from '../users/user.model.js';
import { LedgerEntry } from './ledger.model.js';
import { Wallet } from './wallet.model.js';
import { registrationStep } from '../../utils/registrationTrace.js';
import { SESSION_COMPLETION_CREDIT_COST } from '../sessions/session.constants.js';
import { SessionCreditTransaction } from '../sessions/sessionCreditTransaction.model.js';

function utcDayString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function walletDto(wallet, emailVerified) {
  const purchasedBalance = Number(wallet.purchasedBalance || 0);
  const heldPurchased = Number(wallet.heldPurchased || 0);
  const available = Math.max(0, wallet.balance - wallet.held);
  const availablePurchased = Math.max(0, purchasedBalance - heldPurchased);
  return {
    balance: wallet.balance,
    held: wallet.held,
    available,
    purchasedBalance,
    heldPurchased,
    availablePurchased,
    availableNonPurchased: Math.max(0, available - availablePurchased),
    earnedToday: wallet.earnedDay === utcDayString() ? wallet.earnedToday : 0,
    pendingBonus: emailVerified ? 0 : env.SIGNUP_BONUS_MINUTES,
  };
}

export async function grantSignupBonus(userId, dbSession, trace = () => {}) {
  const key = `bonus:${userId}`;
  const exists = await registrationStep(trace, 'signup_bonus_ledger_check', () =>
    LedgerEntry.exists({ idempotencyKey: key }).session(dbSession),
  );
  if (exists) return;

  const bonus = env.SIGNUP_BONUS_MINUTES;
  const wallet = await registrationStep(trace, 'signup_bonus_wallet_update', () =>
    Wallet.findOneAndUpdate(
      { userId },
      { $inc: { balance: bonus } },
      { returnDocument: 'after', session: dbSession },
    ),
  );
  if (!wallet) throw new AppError('NOT_FOUND', 404, [], 'Wallet not found');

  await registrationStep(trace, 'signup_bonus_ledger_creation', () =>
    LedgerEntry.create(
      [
        {
          walletId: wallet._id,
          userId,
          type: 'SIGNUP_BONUS',
          amount: bonus,
          balanceBefore: wallet.balance - bonus,
          balanceAfter: wallet.balance,
          direction: 'credit',
          idempotencyKey: key,
          reason: 'Welcome signup bonus on email verification',
          createdBy: userId,
        },
      ],
      { session: dbSession },
    ),
  );
}

export async function getMyWallet(userId) {
  const [wallet, user] = await Promise.all([
    Wallet.findOne({ userId }).lean(),
    User.findById(userId).select('emailVerified').lean(),
  ]);
  if (!wallet) throw new AppError('NOT_FOUND', 404, [], 'Wallet not found');
  return walletDto(wallet, Boolean(user?.emailVerified));
}

export async function getMyLedger(userId, { page = 1, limit = 20 } = {}) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const skip = (safePage - 1) * safeLimit;

  const [entries, total] = await Promise.all([
    LedgerEntry.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    LedgerEntry.countDocuments({ userId }),
  ]);

  return { entries, meta: { page: safePage, limit: safeLimit, total } };
}

export async function holdCredits({ userId, sessionId, creditMin, idempotencyKey, dbSession }) {
  const existing = await LedgerEntry.findOne({ idempotencyKey }).session(dbSession).lean();
  if (existing) {
    return { duplicate: true, entry: existing };
  }

  const before = await Wallet.findOne({ userId }).session(dbSession).lean();
  const nonPurchasedAvailable = Math.max(
    0,
    (Number(before?.balance || 0) - Number(before?.purchasedBalance || 0)) -
      (Number(before?.held || 0) - Number(before?.heldPurchased || 0)),
  );
  const purchasedCreditMin = Math.max(0, creditMin - nonPurchasedAvailable);
  const wallet = await Wallet.findOneAndUpdate(
    {
      userId,
      $expr: mongoose.trusted({ $gte: [{ $subtract: ['$balance', '$held'] }, creditMin] }),
    },
    { $inc: { held: creditMin, heldPurchased: purchasedCreditMin } },
    { returnDocument: 'after', session: dbSession },
  );

  if (!wallet) {
    throw new AppError('INSUFFICIENT_CREDITS', 402, [], 'Insufficient credit balance');
  }

  const [entry] = await LedgerEntry.create(
    [
      {
        walletId: wallet._id,
        userId,
        sessionId,
        type: 'HOLD',
        direction: 'hold',
        amount: creditMin,
        purchasedAmount: purchasedCreditMin,
        balanceBefore: wallet.balance,
        balanceAfter: wallet.balance,
        idempotencyKey,
        reason: 'Session credit hold',
        createdBy: userId,
      },
    ],
    { session: dbSession },
  );

  return { duplicate: false, wallet, entry, purchasedCreditMin };
}

export async function releaseCredits({ sessionDoc, idempotencyKey, dbSession }) {
  const outKey = `${idempotencyKey}:out`;
  const inKey = `${idempotencyKey}:in`;

  const existingTransaction = await SessionCreditTransaction.findOne({ sessionId: sessionDoc._id }).session(dbSession).lean();
  if (existingTransaction) return { duplicate: true, transaction: existingTransaction };
  const existingEntry = await LedgerEntry.findOne({ idempotencyKey: outKey }).session(dbSession).lean();
  if (existingEntry) return { duplicate: true };

  const heldCredits = Number(sessionDoc.creditMin || 0);
  const purchasedHeldCredits = Number(sessionDoc.purchasedCreditMin || 0);
  const deductedCredits = SESSION_COMPLETION_CREDIT_COST;
  if (heldCredits < deductedCredits) {
    throw new AppError('INSUFFICIENT_CREDITS', 402, [], 'The learner needs at least 1 credit to complete this session');
  }
  const nonPurchasedHeldCredits = Math.max(0, heldCredits - purchasedHeldCredits);
  const purchasedSpentCredits = Math.max(0, deductedCredits - nonPurchasedHeldCredits);
  if (purchasedSpentCredits > purchasedHeldCredits) {
    throw new AppError('WALLET_STATE_ERROR', 409, [], 'Held credits unavailable for release');
  }

  const learnerWallet = await Wallet.findOneAndUpdate(
    {
      userId: sessionDoc.learnerId,
      held: mongoose.trusted({ $gte: heldCredits }),
      balance: mongoose.trusted({ $gte: deductedCredits }),
      ...(purchasedHeldCredits > 0 ? {
        heldPurchased: mongoose.trusted({ $gte: purchasedHeldCredits }),
        purchasedBalance: mongoose.trusted({ $gte: purchasedSpentCredits }),
      } : {}),
    },
    {
      $inc: {
        balance: -deductedCredits,
        held: -heldCredits,
        heldPurchased: -purchasedHeldCredits,
        purchasedBalance: -purchasedSpentCredits,
      },
    },
    { returnDocument: 'after', session: dbSession },
  );

  if (!learnerWallet) {
    const currentWallet = await Wallet.findOne({ userId: sessionDoc.learnerId }).session(dbSession).lean();
    if (Number(currentWallet?.balance || 0) < deductedCredits) {
      throw new AppError('INSUFFICIENT_CREDITS', 402, [], 'The learner needs at least 1 credit to complete this session');
    }
    throw new AppError('WALLET_STATE_ERROR', 409, [], 'Held credits unavailable for release');
  }

  const today = utcDayString();
  const teacherWalletDoc = await Wallet.findOne({ userId: sessionDoc.teacherId }).session(dbSession);
  if (!teacherWalletDoc) {
    throw new AppError('NOT_FOUND', 404, [], 'Teacher wallet not found');
  }

  const currentEarned = teacherWalletDoc.earnedDay === today ? teacherWalletDoc.earnedToday : 0;
  if (currentEarned + deductedCredits > env.DAILY_EARN_CAP_MINUTES) {
    throw new AppError(
      'DAILY_EARN_CAP_EXCEEDED',
      409,
      [],
      'Teacher has reached the daily credit earn limit',
    );
  }

  const teacherWallet = await Wallet.findOneAndUpdate(
    { userId: sessionDoc.teacherId },
    {
      $inc: { balance: deductedCredits },
      $set: { earnedDay: today, earnedToday: currentEarned + deductedCredits },
    },
    { returnDocument: 'after', session: dbSession },
  );

  const ledgerEntries = [];
  if (heldCredits > deductedCredits) {
    ledgerEntries.push({
      walletId: learnerWallet._id,
      userId: sessionDoc.learnerId,
      sessionId: sessionDoc._id,
      type: 'REFUND',
      direction: 'unhold',
      amount: heldCredits - deductedCredits,
      purchasedAmount: purchasedHeldCredits - purchasedSpentCredits,
      balanceBefore: learnerWallet.balance,
      balanceAfter: learnerWallet.balance,
      idempotencyKey: `${idempotencyKey}:unhold`,
      reason: 'Unused session credit hold released',
    });
  }
  ledgerEntries.push(
    {
      walletId: learnerWallet._id,
      userId: sessionDoc.learnerId,
      sessionId: sessionDoc._id,
      type: 'RELEASE_OUT',
      direction: 'debit',
      amount: deductedCredits,
      purchasedAmount: purchasedSpentCredits,
      balanceBefore: learnerWallet.balance + deductedCredits,
      balanceAfter: learnerWallet.balance,
      idempotencyKey: outKey,
      reason: 'One credit paid for a completed learning session',
    },
    {
      walletId: teacherWallet._id,
      userId: sessionDoc.teacherId,
      sessionId: sessionDoc._id,
      type: 'RELEASE_IN',
      direction: 'credit',
      amount: deductedCredits,
      balanceBefore: teacherWallet.balance - deductedCredits,
      balanceAfter: teacherWallet.balance,
      idempotencyKey: inKey,
      reason: 'One credit earned for teaching a completed session',
    },
  );

  const createdLedgerEntries = await LedgerEntry.create(ledgerEntries, { session: dbSession, ordered: true });
  const learnerEntry = createdLedgerEntries.find((entry) => entry.idempotencyKey === outKey);
  const tutorEntry = createdLedgerEntries.find((entry) => entry.idempotencyKey === inKey);
  const [transaction] = await SessionCreditTransaction.create(
    [
      {
        sessionId: sessionDoc._id,
        learnerId: sessionDoc.learnerId,
        tutorId: sessionDoc.teacherId,
        deductedCredits,
        creditedCredits: deductedCredits,
        status: 'COMPLETED',
        learnerLedgerEntryId: learnerEntry._id,
        tutorLedgerEntryId: tutorEntry._id,
        completedAt: new Date(),
      },
    ],
    { session: dbSession },
  );

  return { duplicate: false, learnerWallet, teacherWallet, transaction };
}

export async function refundCredits({ sessionDoc, refundMin, idempotencyKey, dbSession }) {
  const existing = await LedgerEntry.findOne({ idempotencyKey }).session(dbSession).lean();
  if (existing) return { duplicate: true };

  const totalHeld = sessionDoc.creditMin;
  const teacherShare = Math.max(0, totalHeld - refundMin);
  const purchasedHeld = Number(sessionDoc.purchasedCreditMin || 0);
  const nonPurchasedHeld = Math.max(0, totalHeld - purchasedHeld);
  const purchasedSpent = Math.min(purchasedHeld, Math.max(0, teacherShare - nonPurchasedHeld));

  const learnerWallet = await Wallet.findOneAndUpdate(
    {
      userId: sessionDoc.learnerId,
      held: mongoose.trusted({ $gte: totalHeld }),
      balance: mongoose.trusted({ $gte: teacherShare }),
      ...(purchasedHeld > 0 ? { heldPurchased: mongoose.trusted({ $gte: purchasedHeld }) } : {}),
    },
    { $inc: { held: -totalHeld, balance: -teacherShare, heldPurchased: -purchasedHeld, purchasedBalance: -purchasedSpent } },
    { returnDocument: 'after', session: dbSession },
  );

  if (!learnerWallet) {
    throw new AppError('WALLET_STATE_ERROR', 409, [], 'Held credits unavailable for refund');
  }

  const entries = [
    {
      walletId: learnerWallet._id,
      userId: sessionDoc.learnerId,
      sessionId: sessionDoc._id,
      type: 'REFUND',
      direction: 'unhold',
      amount: refundMin > 0 ? refundMin : totalHeld,
      balanceBefore: learnerWallet.balance + teacherShare,
      balanceAfter: learnerWallet.balance,
      idempotencyKey,
      reason: 'Session cancelled or declined',
    },
  ];

  if (teacherShare > 0) {
    const teacherWallet = await Wallet.findOneAndUpdate(
      { userId: sessionDoc.teacherId },
      { $inc: { balance: teacherShare } },
      { returnDocument: 'after', session: dbSession },
    );
    entries.push({
      walletId: teacherWallet._id,
      userId: sessionDoc.teacherId,
      sessionId: sessionDoc._id,
      type: 'RELEASE_IN',
      direction: 'credit',
      amount: teacherShare,
      balanceBefore: teacherWallet.balance - teacherShare,
      balanceAfter: teacherWallet.balance,
      idempotencyKey: `${idempotencyKey}:late-fee`,
      reason: 'Late cancellation compensation',
    });
  }

  await LedgerEntry.create(entries, { session: dbSession, ordered: true });
  return { duplicate: false, learnerWallet };
}
