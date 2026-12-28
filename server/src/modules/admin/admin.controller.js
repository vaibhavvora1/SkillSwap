import * as adminService from './admin.service.js';
import * as adminPaymentsService from './adminPayments.service.js';

export async function getStats(_req, res) {
  const stats = await adminService.getAdminStats();
  res.status(200).json({ success: true, data: stats });
}

export async function getRevenueOverview(req, res) {
  const result = await adminPaymentsService.getRevenueOverview(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function getRevenueAnalytics(req, res) {
  const result = await adminPaymentsService.getRevenueAnalytics(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function getRevenuePackages(req, res) {
  const items = await adminPaymentsService.getPackagePerformance(req.validated.query);
  res.status(200).json({ success: true, data: { items } });
}

export async function listPayments(req, res) {
  const result = await adminPaymentsService.listAdminPayments(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function getPaymentDetail(req, res) {
  const result = await adminPaymentsService.getAdminPaymentDetail(req.validated.params.paymentId);
  res.status(200).json({ success: true, data: result });
}

export async function exportPayments(req, res) {
  const csv = await adminPaymentsService.exportAdminPayments(req.validated.query, req.user.id, req.ip);
  res
    .status(200)
    .set('Content-Type', 'text/csv; charset=utf-8')
    .set('Content-Disposition', 'attachment; filename="skillswap-payments.csv"')
    .send(csv);
}

export async function getUserPayments(req, res) {
  const result = await adminPaymentsService.getAdminUserPayments(
    req.validated.params.userId,
    req.validated.query,
  );
  res.status(200).json({ success: true, data: result });
}

export async function listUsers(req, res) {
  const result = await adminService.listUsers(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function getUserDetail(req, res) {
  const result = await adminService.getUserDetail(req.validated.params.id);
  res.status(200).json({ success: true, data: result });
}

export async function getUserLedger(req, res) {
  const result = await adminService.listLedger({
    ...req.validated.query,
    userId: req.validated.params.id,
  });
  res.status(200).json({ success: true, data: result });
}

export async function getUserSessions(req, res) {
  const items = await adminService.getUserSessions(req.validated.params.id);
  res.status(200).json({ success: true, data: { items } });
}

export async function listLedger(req, res) {
  const result = await adminService.listLedger(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function listSkills(req, res) {
  const items = await adminService.listSkills(req.validated.query);
  res.status(200).json({ success: true, data: { items } });
}

export async function updateSkill(req, res) {
  const skill = await adminService.updateSkill(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: { skill } });
}

export async function mergeSkills(req, res) {
  const result = await adminService.mergeSkills(
    req.validated.params.id,
    req.validated.body.intoId,
    req.user.id,
    req.ip,
  );
  res.status(200).json({ success: true, data: result });
}

export async function listSessions(req, res) {
  const items = await adminService.listSessions(req.validated.query);
  res.status(200).json({ success: true, data: { items } });
}

export async function listReports(req, res) {
  const reports = await adminService.listReports(req.validated.query);
  res.status(200).json({ success: true, data: { reports, items: reports } });
}

export async function resolveReport(req, res) {
  const report = await adminService.resolveReport(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: { report } });
}

export async function suspendUser(req, res) {
  const user = await adminService.suspendUser(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: { user } });
}

export async function unsuspendUser(req, res) {
  const user = await adminService.unsuspendUser(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: { user } });
}

export async function logoutAllUser(req, res) {
  const result = await adminService.logoutAllUser(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: result });
}

export async function resolveDispute(req, res) {
  const session = await adminService.resolveDispute(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: { session } });
}

export async function adjustWallet(req, res) {
  const wallet = await adminService.adjustWallet(
    req.validated.params.userId,
    req.user.id,
    req.validated.body,
    req.ip,
  );
  res.status(200).json({ success: true, data: { wallet } });
}

export async function listAuditLogs(req, res) {
  const items = await adminService.listAuditLogs(req.validated.query);
  res.status(200).json({ success: true, data: { items } });
}

export async function getSettings(_req, res) {
  const settings = adminService.getSettings();
  res.status(200).json({ success: true, data: settings });
}
