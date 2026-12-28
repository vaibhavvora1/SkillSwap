import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './review.controller.js';
import { createReviewSchema, reviewSessionParamSchema } from './review.schema.js';

const sessionReviewsRouter = Router({ mergeParams: true });
sessionReviewsRouter.use(requireAuth);
sessionReviewsRouter.post('/', validate(createReviewSchema), controller.createForSession);
sessionReviewsRouter.get('/', validate(reviewSessionParamSchema), controller.listForSession);

export const reviewRoutes = sessionReviewsRouter;
