import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { objectIdSchema, validate } from '../../middleware/validate.js';
import * as controller from './notification.controller.js';

const notificationIdParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

const router = Router();
router.use(requireAuth);

router.get('/', controller.list);
router.post('/:id/read', validate(notificationIdParamSchema), controller.readOne);
router.post('/read-all', controller.readAll);

export const notificationRoutes = router;
