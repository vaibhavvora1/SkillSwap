import { emitToUser } from '../chat/chat.socket.js';
import * as walletService from '../wallet/wallet.service.js';
import * as authService from './auth.service.js';
import { clearAuthCookies, getRefreshCookieName, setAuthCookies } from '../../utils/tokens.js';
import { logger } from '../../config/logger.js';

export async function register(req, res) {
  const log = req.log ?? logger;
  const trace = (stage) => {
    req.registrationStage = stage;
    log.info({ event: 'registration', stage }, 'Registration stage');
  };
  trace('authentication_session_started');

  const { user, tokens, emailSent } = await authService.register({
    ...req.body,
    userAgent: req.get('user-agent'),
    ip: req.ip,
    requestId: req.id,
    trace,
  });

  trace('cookie_configuration_started');
  setAuthCookies(res, tokens);
  trace('cookie_configuration_completed');
  trace('response_send_started');
  res.status(201).json({ success: true, data: { user, emailSent } });
  trace('response_send_called');
}

export async function login(req, res) {
  const { user, tokens } = await authService.login({
    ...req.body,
    userAgent: req.get('user-agent'),
    ip: req.ip,
  });

  setAuthCookies(res, tokens);
  res.status(200).json({ success: true, data: { user } });
}

export async function refresh(req, res) {
  const rawRefreshToken = req.cookies?.[getRefreshCookieName()];
  const { user, tokens } = await authService.refreshSession({
    rawRefreshToken,
    userAgent: req.get('user-agent'),
    ip: req.ip,
  });

  setAuthCookies(res, tokens);
  res.status(200).json({ success: true, data: { user } });
}

export async function logout(req, res) {
  const rawRefreshToken = req.cookies?.[getRefreshCookieName()];
  await authService.logout({ rawRefreshToken });
  clearAuthCookies(res);
  res.status(200).json({ success: true, data: { message: 'Logged out' } });
}

export async function logoutAll(req, res) {
  await authService.logoutAll({ userId: req.user.id });
  clearAuthCookies(res);
  res.status(200).json({ success: true, data: { message: 'Logged out from all devices' } });
}

export async function me(req, res) {
  const user = await authService.getMe({ userId: req.user.id });
  res.status(200).json({ success: true, data: { user } });
}

export async function verifyEmail(req, res) {
  const { userId } = await authService.verifyEmail({ token: req.body.token });
  const io = req.app?.get('io');
  if (io && userId) {
    try {
      const wallet = await walletService.getMyWallet(userId);
      emitToUser(io, userId, 'wallet:updated', wallet);
    } catch {
      // ignore socket push failure
    }
  }
  res.status(200).json({ success: true, data: { message: 'Email verified' } });
}

export async function resendVerification(req, res) {
  await authService.resendVerification({ email: req.body.email });
  res.status(200).json({
    success: true,
    data: {
      message: 'If that email exists and is unverified, a verification link will be sent when delivery is available.',
    },
  });
}

export async function forgotPassword(req, res) {
  await authService.forgotPassword({ email: req.body.email });
  res.status(200).json({
    success: true,
    data: { message: 'If that email exists, we sent a link' },
  });
}

export async function resetPassword(req, res) {
  await authService.resetPassword(req.body);
  clearAuthCookies(res);
  res.status(200).json({ success: true, data: { message: 'Password updated' } });
}

export async function changePassword(req, res) {
  await authService.changePassword({
    userId: req.user.id,
    ...req.body,
  });
  clearAuthCookies(res);
  res.status(200).json({ success: true, data: { message: 'Password changed' } });
}
