import { Router } from 'express';
import { requireAuth, requireVerified } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { reviewRoutes } from '../reviews/review.routes.js';
import * as controller from './session.controller.js';
import {
  acceptSessionSchema,
  cancelSessionSchema,
  createSessionSchema,
  disputeSessionSchema,
  sessionIdParamSchema,
} from './session.schema.js';

const router = Router();
router.use(requireAuth);

router.get('/', controller.list);
router.post('/', requireVerified, validate(createSessionSchema), controller.create);
router.get('/:id', validate(sessionIdParamSchema), controller.getOne);
router.post('/:id/accept', validate(acceptSessionSchema), controller.accept);
router.post('/:id/decline', validate(sessionIdParamSchema), controller.decline);
router.post('/:id/cancel', validate(cancelSessionSchema), controller.cancel);
router.post('/:id/confirm', validate(sessionIdParamSchema), controller.confirm);
router.post('/:id/dispute', validate(disputeSessionSchema), controller.dispute);
router.use('/:id/reviews', reviewRoutes);

export const sessionRoutes = router;
