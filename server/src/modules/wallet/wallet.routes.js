import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import * as controller from './wallet.controller.js';

const router = Router();
router.use(requireAuth);

router.get('/me', controller.getMyWallet);
router.get('/me/ledger', controller.getMyLedger);

export const walletRoutes = router;
