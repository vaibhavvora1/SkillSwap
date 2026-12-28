import { Router } from 'express';
import { requireAuth, requireVerified } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './chat.controller.js';
import { conversationIdParamSchema, sendMessageSchema } from './chat.schema.js';

const router = Router();
router.use(requireAuth);

router.get('/', controller.listConversations);
router.get('/:id/messages', validate(conversationIdParamSchema), controller.listMessages);
router.post('/:id/messages', requireVerified, validate(sendMessageSchema), controller.sendMessage);
router.post('/:id/read', validate(conversationIdParamSchema), controller.markRead);

export const chatRoutes = router;
