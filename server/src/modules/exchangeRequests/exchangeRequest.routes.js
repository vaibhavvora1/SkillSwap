import { Router } from 'express';
import { requireAuth, requireVerified } from '../../middleware/auth.js';
import { exchangeRequestLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './exchangeRequest.controller.js';
import {
  createExchangeRequestSchema,
  listRequestsSchema,
  requestIdSchema,
} from './exchangeRequest.schema.js';

const router = Router();
router.use(requireAuth);

router.get('/received', validate(listRequestsSchema), controller.listReceived);
router.get('/sent', validate(listRequestsSchema), controller.listSent);
router.post(
  '/',
  requireVerified,
  exchangeRequestLimiter,
  validate(createExchangeRequestSchema),
  controller.create,
);
router.post('/:id/accept', requireVerified, validate(requestIdSchema), controller.accept);
router.post('/:id/reject', validate(requestIdSchema), controller.reject);
router.post('/:id/cancel', validate(requestIdSchema), controller.cancel);
router.post('/:id/complete', validate(requestIdSchema), controller.confirmComplete);

export const exchangeRequestRoutes = router;
