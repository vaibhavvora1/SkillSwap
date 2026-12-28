import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { registrationStep } from './registrationTrace.js';

let cachedTransporter = null;

async function getSmtpTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const nodemailer = await import('nodemailer');
  cachedTransporter = nodemailer.default.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return cachedTransporter;
}

async function sendMail({ to, subject, text, trace = () => {} }) {
  if (env.EMAIL_MODE !== 'smtp') {
    logger.info({ emailMode: env.EMAIL_MODE, status: 'not_sent' }, 'Email delivery skipped');
    return false;
  }

  try {
    const transporter = await registrationStep(trace, 'email_transport_initialization', () =>
      getSmtpTransporter(),
    );
    await registrationStep(trace, 'email_provider_delivery', () =>
      transporter.sendMail({ from: env.SMTP_FROM, to, subject, text }),
    );
    return true;
  } catch (err) {
    logger.error(
      {
        errorName: err?.name,
        stack: err?.stack?.split('\n').slice(1).join('\n'),
      },
      'Email send failed',
    );
    return false;
  }
}

/**
 * Email service: console transport in development/test, SMTP in production.
 * Returns true when handed over, false on failure (never throws to break signup).
 */
export const emailService = {
  async sendVerificationEmail({ to, name, token, trace }) {
    const verifyUrl = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`;
    return sendMail({
      to,
      subject: 'Verify your email for SkillSwap',
      trace,
      text: `Hi ${name},\n\nOpen this link to verify your email and unlock your free credits (valid for 24 hours):\n${verifyUrl}\n\nIf you did not sign up, you can ignore this email.`,
    });
  },

  async sendPasswordResetEmail({ to, name, token }) {
    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
    return sendMail({
      to,
      subject: 'Reset your SkillSwap password',
      text: `Hi ${name},\n\nOpen this link to reset your password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    });
  },
};
