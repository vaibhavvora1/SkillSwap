import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './admin.controller.js';
import {
  adjustWalletSchema,
  adminAuditLogsQuerySchema,
  adminPaymentDetailSchema,
  adminPaymentsQuerySchema,
  adminRevenueQuerySchema,
  adminLedgerQuerySchema,
  adminReportsQuerySchema,
  adminSessionsQuerySchema,
  adminSkillsQuerySchema,
  adminUserIdParamSchema,
  adminUserPaymentsQuerySchema,
  adminUserLedgerQuerySchema,
  adminUsersQuerySchema,
  mergeAdminSkillsSchema,
  reasonBodyWithUserIdSchema,
  resolveDisputeSchema,
  resolveReportSchema,
  suspendUserSchema,
  updateAdminSkillSchema,
} from './admin.schema.js';

const router = Router();
router.use(requireAuth, requireRole('admin', 'owner'));

router.get('/stats', controller.getStats);
router.get('/revenue/overview', validate(adminRevenueQuerySchema), controller.getRevenueOverview);
router.get('/revenue/analytics', validate(adminRevenueQuerySchema), controller.getRevenueAnalytics);
router.get('/revenue/packages', validate(adminRevenueQuerySchema), controller.getRevenuePackages);
router.get('/payments/export', validate(adminPaymentsQuerySchema), controller.exportPayments);
router.get('/payments/:paymentId', validate(adminPaymentDetailSchema), controller.getPaymentDetail);
router.get('/payments', validate(adminPaymentsQuerySchema), controller.listPayments);
router.get('/users/:userId/payments', validate(adminUserPaymentsQuerySchema), controller.getUserPayments);
router.get('/users', validate(adminUsersQuerySchema), controller.listUsers);
router.get('/users/:id', validate(adminUserIdParamSchema), controller.getUserDetail);
router.get('/users/:id/ledger', validate(adminUserLedgerQuerySchema), controller.getUserLedger);
router.get('/users/:id/sessions', validate(adminUserIdParamSchema), controller.getUserSessions);
router.post('/users/:id/suspend', validate(suspendUserSchema), controller.suspendUser);
router.post('/users/:id/unsuspend', validate(reasonBodyWithUserIdSchema), controller.unsuspendUser);
router.post('/users/:id/logout-all', validate(reasonBodyWithUserIdSchema), controller.logoutAllUser);
router.get('/ledger', validate(adminLedgerQuerySchema), controller.listLedger);
router.get('/skills', validate(adminSkillsQuerySchema), controller.listSkills);
router.patch('/skills/:id', validate(updateAdminSkillSchema), controller.updateSkill);
router.post('/skills/:id/merge', validate(mergeAdminSkillsSchema), controller.mergeSkills);
router.get('/sessions', validate(adminSessionsQuerySchema), controller.listSessions);
router.post('/sessions/:id/resolve', validate(resolveDisputeSchema), controller.resolveDispute);
router.get('/reports', validate(adminReportsQuerySchema), controller.listReports);
router.post('/reports/:id/resolve', validate(resolveReportSchema), controller.resolveReport);
router.post('/wallets/:userId/adjust', validate(adjustWalletSchema), controller.adjustWallet);
router.get('/audit-logs', validate(adminAuditLogsQuerySchema), controller.listAuditLogs);
router.get('/settings', controller.getSettings);

export const adminRoutes = router;
