import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './report.controller.js';
import { createReportSchema } from './report.schema.js';

const router = Router();
router.use(requireAuth);
router.post('/', validate(createReportSchema), controller.create);

export const reportRoutes = router;
