import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../utils/AppError.js';
import { emailService } from '../../utils/emailService.js';
import { generateOpaqueToken, hashToken, signAccessToken } from '../../utils/tokens.js';
import { withTransaction } from '../../utils/withTransaction.js';
import { registrationStep } from '../../utils/registrationTrace.js';
import { AuditLog } from '../admin/auditLog.model.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { Wallet } from '../wallet/wallet.model.js';
import { grantSignupBonus } from '../wallet/wallet.service.js';
import { RefreshToken } from './refreshToken.model.js';

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

// A real bcrypt hash made at startup with the same cost as real passwords, so a login for an
// unknown email takes about as long as a login for a known one.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.BCRYPT_COST);

// One way to write an email, used everywhere it is saved or searched.
function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function toAuthUserDto(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
  };
}

async function logSecurityEvent({ action, actorId, reason, ip }) {
  try {
    await AuditLog.create({ kind: 'security', action, actorId, reason, ip });
  } catch {
    // Audit logging must not mask primary auth responses
  }
}

async function createSessionTokens(
  user,
  { family, userAgent, ip, session, trace = () => {} } = {},
) {
  const sessionFamily = family || crypto.randomUUID();
  trace('refresh_token_generation_started');
  const refreshToken = generateOpaqueToken(48);
  const tokenHash = hashToken(refreshToken);

  trace('refresh_token_generation_completed');
  trace('jwt_generation_started');
  const accessToken = signAccessToken({
    userId: user._id,
    role: user.role,
    sessionFamily,
  });
  trace('jwt_generation_completed');

  const refreshTokenData = {
    userId: user._id,
    tokenHash,
    family: sessionFamily,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: userAgent ? String(userAgent).slice(0, 256) : undefined,
    ip: ip ? String(ip).slice(0, 64) : undefined,
  };

  await registrationStep(trace, 'refresh_token_persistence', () =>
    session
      ? RefreshToken.create([refreshTokenData], { session })
      : RefreshToken.create(refreshTokenData),
  );
  return { accessToken, refreshToken };
}

async function sendVerificationForUser(user, trace) {
  const verifyToken = generateOpaqueToken(32);
  await registrationStep(trace, 'verification_token_persistence', () =>
    User.updateOne(
      { _id: user._id },
      {
        $set: {
          verifyTokenHash: hashToken(verifyToken),
          verifyTokenExp: new Date(Date.now() + VERIFY_TTL_MS),
          verifyEmailSentAt: new Date(),
        },
      },
    ),
  );
  return registrationStep(trace, 'verification_email_delivery', () =>
    emailService.sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: verifyToken,
      trace,
    }),
  );
}

function registrationConflict() {
  return new AppError(
    'CONFLICT',
    409,
    [{ path: ['email'], message: 'An account with this email already exists. Log in instead.' }],
    'An account with this email already exists',
  );
}

async function checkExistingAccount(email, trace) {
  trace('existing_user_check_started');
  if (!email) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      [{ path: ['email'], message: 'Email is required' }],
      'Email is required',
    );
  }

  const existing = await registrationStep(trace, 'existing_user_query', () =>
    User.findOne({ email }).select('_id status').lean(),
  );
  if (existing) {
    trace('existing_user_found');
    throw registrationConflict();
  }
  trace('existing_user_check_completed');
}

async function hashRegistrationPassword(password, trace) {
  return registrationStep(trace, 'password_hashing', () => bcrypt.hash(password, env.BCRYPT_COST));
}

async function persistRegistration({
  name,
  email,
  passwordHash,
  autoVerify,
  userAgent,
  ip,
  trace,
}) {
  return withTransaction(
    async (session) => {
      const [user] = await registrationStep(trace, 'user_creation', () =>
        User.create(
          [
            {
              email,
              passwordHash,
              name,
              emailVerified: autoVerify,
              ...(autoVerify ? { emailVerifiedAt: new Date() } : {}),
            },
          ],
          { session },
        ),
      );

      await registrationStep(trace, 'profile_creation', () =>
        Profile.create([{ userId: user._id }], { session }),
      );
      await registrationStep(trace, 'wallet_creation', () =>
        Wallet.create([{ userId: user._id, balance: 0, held: 0 }], { session }),
      );
      if (autoVerify) {
        await registrationStep(trace, 'signup_bonus_grant', () =>
          grantSignupBonus(user._id, session, trace),
        );
      }

      const tokens = await createSessionTokens(user, {
        userAgent,
        ip,
        session,
        trace,
      });
      return { user, tokens };
    },
    trace,
  );
}

async function createRegistrationRecords(options) {
  const { trace } = options;
  trace('database_user_creation_started');
  try {
    const registration = await persistRegistration(options);
    trace('database_user_creation_completed');
    return registration;
  } catch (err) {
    if (err?.code === 11000 && err.keyPattern?.email) {
      trace('database_duplicate_conflict');
      throw registrationConflict();
    }
    throw err;
  }
}

async function sendRegistrationVerification({ user, autoVerify, trace, requestId }) {
  if (autoVerify || env.EMAIL_MODE !== 'smtp') {
    trace('email_notification_skipped');
    return false;
  }

  trace('email_notification_started');
  try {
    const emailSent = Boolean(await sendVerificationForUser(user, trace));
    trace(emailSent ? 'email_notification_sent' : 'email_notification_failed');
    return emailSent;
  } catch (err) {
    trace('email_notification_failed');
    logger.error(
      {
        event: 'registration',
        stage: 'email_notification_failed',
        requestId,
        errorName: err?.name,
        stack: err?.stack?.split('\n').slice(1).join('\n'),
      },
      'Registration email notification failed',
    );
    return false;
  }
}

export async function register({
  name,
  email,
  password,
  userAgent,
  ip,
  requestId,
  trace = () => {},
}) {
  const normalizedEmail = normalizeEmail(email);
  await checkExistingAccount(normalizedEmail, trace);
  const passwordHash = await hashRegistrationPassword(password, trace);
  const autoVerify = Boolean(env.DEV_AUTO_VERIFY);
  const registration = await createRegistrationRecords({
    name,
    email: normalizedEmail,
    passwordHash,
    autoVerify,
    userAgent,
    ip,
    trace,
  });
  const emailSent = await sendRegistrationVerification({
    user: registration.user,
    autoVerify,
    trace,
    requestId,
  });

  return { user: toAuthUserDto(registration.user), tokens: registration.tokens, emailSent };
}

export async function login({ email, password, userAgent, ip }) {
  const user = await User.findOne({ email: normalizeEmail(email) }).select(
    '+passwordHash +failedLogins +lockUntil',
  );

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw new AppError('INVALID_CREDENTIALS', 401, [], 'Email or password is incorrect');
  }

  if (user.status === 'suspended') {
    await bcrypt.compare(password, DUMMY_HASH);
    throw new AppError('ACCOUNT_SUSPENDED', 403, [], 'Account is suspended');
  }

  if (user.status !== 'active') {
    await bcrypt.compare(password, DUMMY_HASH);
    throw new AppError('INVALID_CREDENTIALS', 401, [], 'Email or password is incorrect');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    const err = new AppError('INVALID_CREDENTIALS', 401, [], 'Email or password is incorrect');
    err.retryAfter = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 1000));
    throw err;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const attempts = (user.failedLogins || 0) + 1;
    const update = { failedLogins: attempts };
    if (attempts >= MAX_FAILED_LOGINS) {
      update.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
    }
    await User.updateOne({ _id: user._id }, { $set: update });
    await logSecurityEvent({
      action: attempts >= MAX_FAILED_LOGINS ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
      actorId: user._id,
      ip,
    });
    throw new AppError('INVALID_CREDENTIALS', 401, [], 'Email or password is incorrect');
  }

  const now = new Date();
  await User.updateOne(
    { _id: user._id },
    { $set: { failedLogins: 0, lockUntil: null, lastLoginAt: now, lastActiveAt: now } },
  );

  const tokens = await createSessionTokens(user, { userAgent, ip });
  return { user: toAuthUserDto(user), tokens };
}

export async function refreshSession({ rawRefreshToken, userAgent, ip }) {
  if (!rawRefreshToken) {
    throw new AppError('UNAUTHENTICATED', 401, [], 'Missing refresh token');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existing = await RefreshToken.findOne({ tokenHash });

  if (!existing) {
    throw new AppError('UNAUTHENTICATED', 401, [], 'Invalid refresh token');
  }

  // Reuse detection: if token was already revoked, revoke the whole family
  if (existing.revokedAt) {
    await RefreshToken.updateMany(
      { family: existing.family, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'reuse_detected' } },
    );
    await logSecurityEvent({
      action: 'REFRESH_REUSE',
      actorId: existing.userId,
      reason: 'reuse_detected',
      ip,
    });
    throw new AppError('UNAUTHENTICATED', 401, [], 'Session expired. Please log in again.');
  }

  if (existing.expiresAt <= new Date()) {
    throw new AppError('TOKEN_EXPIRED', 401, [], 'Refresh token expired');
  }

  const user = await User.findById(existing.userId);
  if (!user || user.status !== 'active') {
    throw new AppError('UNAUTHENTICATED', 401, [], 'Account is not active');
  }

  const revoked = await RefreshToken.findOneAndUpdate(
    { _id: existing._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'rotated' } },
  );

  if (!revoked) {
    await RefreshToken.updateMany(
      { family: existing.family, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'reuse_detected' } },
    );
    throw new AppError('UNAUTHENTICATED', 401, [], 'Session expired. Please log in again.');
  }

  const tokens = await createSessionTokens(user, {
    family: existing.family,
    userAgent,
    ip,
  });

  return { user: toAuthUserDto(user), tokens };
}

export async function logout({ rawRefreshToken }) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'logout' } },
  );
}

export async function logoutAll({ userId }) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'logout_all' } },
  );
}

export async function getMe({ userId }) {
  const user = await User.findById(userId).select('name email role emailVerified status').lean();
  if (!user || user.status !== 'active') {
    throw new AppError('UNAUTHENTICATED', 401, [], 'Account is not active');
  }
  return toAuthUserDto(user);
}

export async function verifyEmail({ token }) {
  const verifyTokenHash = hashToken(token);
  const user = await User.findOne({
    verifyTokenHash,
    verifyTokenExp: mongoose.trusted({ $gt: new Date() }),
    status: 'active',
  }).select('_id');

  if (!user) {
    throw new AppError('TOKEN_INVALID', 400, [], 'Verification link is invalid or expired');
  }

  await withTransaction(async (dbSession) => {
    const result = await User.updateOne(
      { _id: user._id, emailVerified: false },
      {
        $set: { emailVerified: true, emailVerifiedAt: new Date() },
        $unset: { verifyTokenHash: '', verifyTokenExp: '' },
      },
      { session: dbSession },
    );

    if (result.modifiedCount === 1) {
      await grantSignupBonus(user._id, dbSession);
    }
  });

  return { userId: String(user._id) };
}

export async function resendVerification({ email }) {
  if (env.EMAIL_MODE !== 'smtp') return;

  const user = await User.findOne({ email: normalizeEmail(email), status: 'active' }).select(
    '+verifyEmailSentAt name email emailVerified',
  );
  if (!user || user.emailVerified) {
    return;
  }

  const sentAt = user.verifyEmailSentAt?.getTime() ?? 0;
  if (Date.now() - sentAt <= RESEND_COOLDOWN_MS) {
    return;
  }

  await sendVerificationForUser(user);
}

export async function forgotPassword({ email }) {
  if (env.EMAIL_MODE !== 'smtp') return;

  const user = await User.findOne({ email: normalizeEmail(email), status: 'active' });
  if (!user) {
    return;
  }

  const resetToken = generateOpaqueToken(32);
  const resetTokenHash = hashToken(resetToken);
  const resetTokenExp = new Date(Date.now() + RESET_TTL_MS);

  await User.updateOne({ _id: user._id }, { $set: { resetTokenHash, resetTokenExp } });

  await emailService.sendPasswordResetEmail({ to: user.email, name: user.name, token: resetToken });
}

export async function resetPassword({ token, password }) {
  const resetTokenHash = hashToken(token);
  const user = await User.findOne({
    resetTokenHash,
    resetTokenExp: mongoose.trusted({ $gt: new Date() }),
    status: 'active',
  }).select('+resetTokenHash +resetTokenExp');

  if (!user) {
    throw new AppError('TOKEN_INVALID', 400, [], 'Password reset link is invalid or expired');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_COST);

  await User.updateOne(
    { _id: user._id },
    {
      $set: { passwordHash, passwordChangedAt: new Date(), failedLogins: 0, lockUntil: null },
      $unset: { resetTokenHash: '', resetTokenExp: '' },
    },
  );

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'password_change' } },
  );
}

export async function changePassword({ userId, currentPassword, newPassword }) {
  const user = await User.findOne({ _id: userId, status: 'active' }).select('+passwordHash');
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 401, [], 'Account not found');
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('INVALID_CREDENTIALS', 401, [], 'Current password is incorrect');
  }

  const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_COST);
  await User.updateOne(
    { _id: user._id },
    { $set: { passwordHash, passwordChangedAt: new Date() } },
  );

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'password_change' } },
  );
}
