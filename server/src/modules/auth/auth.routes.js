import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { issueCsrfToken } from '../../middleware/csrf.js';
import { authLimiter, forgotResendLimiter, refreshLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './auth.controller.js';
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.schema.js';

const router = Router();

function registrationRateLimitStarted(req, _res, next) {
  req.registrationStage = 'rate_limit';
  req.log?.info({ event: 'registration', stage: req.registrationStage }, 'Registration stage');
  next();
}

function registrationRateLimitCompleted(req, _res, next) {
  req.registrationStage = 'rate_limit_completed';
  req.log?.info({ event: 'registration', stage: req.registrationStage }, 'Registration stage');
  next();
}

function registrationValidationStarted(req, _res, next) {
  req.registrationStage = 'input_validation';
  req.log?.info({ event: 'registration', stage: req.registrationStage }, 'Registration stage');
  next();
}

function registrationValidated(req, _res, next) {
  req.registrationStage = 'input_validation_completed';
  req.log?.info(
    { event: 'registration', stage: req.registrationStage },
    'Registration stage',
  );
  next();
}

router.get('/csrf', issueCsrfToken);
router.post(
  '/register',
  registrationRateLimitStarted,
  authLimiter,
  registrationRateLimitCompleted,
  registrationValidationStarted,
  validate(registerSchema),
  registrationValidated,
  controller.register,
);
router.post('/login', authLimiter, validate(loginSchema), controller.login);
router.post('/refresh', refreshLimiter, controller.refresh);
router.post('/logout', controller.logout);
router.post('/logout-all', requireAuth, controller.logoutAll);
router.get('/me', requireAuth, controller.me);
router.post('/verify-email', validate(verifyEmailSchema), controller.verifyEmail);
router.post(
  '/resend-verification',
  forgotResendLimiter,
  validate(emailOnlySchema),
  controller.resendVerification,
);
router.post(
  '/forgot-password',
  forgotResendLimiter,
  validate(emailOnlySchema),
  controller.forgotPassword,
);
router.post('/reset-password', validate(resetPasswordSchema), controller.resetPassword);
router.post('/change-password', requireAuth, validate(changePasswordSchema), controller.changePassword);

export const authRoutes = router;
