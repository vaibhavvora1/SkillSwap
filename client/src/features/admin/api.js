import { z } from 'zod';
import { ApiError, apiBlob, apiRequest } from '../../lib/api';
import {
  adminStatsResponseSchema,
  auditLogItemSchema,
  ledgerListResponseSchema,
  reportItemSchema,
  sessionItemSchema,
  settingsResponseSchema,
  skillItemSchema,
  userRowSchema,
  usersListResponseSchema,
} from './schemas';

function toQuery(params) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

function parseWith(schema, raw) {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected response format from admin API.');
  }
  return parsed.data;
}

export async function fetchAdminStats() {
  const res = await apiRequest('/admin/stats');
  return parseWith(adminStatsResponseSchema, res.data);
}

export async function fetchAdminUsers(params) {
  const res = await apiRequest(`/admin/users${toQuery(params)}`);
  return parseWith(usersListResponseSchema, res.data);
}

export async function fetchAdminUserDetail(id) {
  const res = await apiRequest(`/admin/users/${id}`);
  return {
    user: parseWith(userRowSchema, res.data.user),
    reports: parseWith(z.array(reportItemSchema), res.data.reports || []),
  };
}

export async function fetchAdminUserLedger(id, params) {
  const res = await apiRequest(`/admin/users/${id}/ledger${toQuery(params)}`);
  return parseWith(ledgerListResponseSchema, res.data);
}

export async function fetchAdminUserSessions(id) {
  const res = await apiRequest(`/admin/users/${id}/sessions`);
  return parseWith(z.array(sessionItemSchema), res.data.items || res.data);
}

export async function suspendAdminUser(id, reason) {
  return apiRequest(`/admin/users/${id}/suspend`, { method: 'POST', body: { reason } });
}

export async function unsuspendAdminUser(id, reason) {
  return apiRequest(`/admin/users/${id}/unsuspend`, { method: 'POST', body: { reason } });
}

export async function logoutAllAdminUser(id, reason) {
  return apiRequest(`/admin/users/${id}/logout-all`, { method: 'POST', body: { reason } });
}

export async function adjustAdminCredits(userId, payload) {
  return apiRequest(`/admin/wallets/${userId}/adjust`, { method: 'POST', body: payload });
}

export async function fetchAdminLedger(params) {
  const res = await apiRequest(`/admin/ledger${toQuery(params)}`);
  return parseWith(ledgerListResponseSchema, res.data);
}

export async function fetchAdminSkills(params) {
  const res = await apiRequest(`/admin/skills${toQuery(params)}`);
  return parseWith(z.array(skillItemSchema), res.data.items || res.data);
}

export async function updateAdminSkill(id, payload) {
  return apiRequest(`/admin/skills/${id}`, { method: 'PATCH', body: payload });
}

export async function mergeAdminSkills(id, intoId) {
  return apiRequest(`/admin/skills/${id}/merge`, { method: 'POST', body: { intoId } });
}

export async function fetchAdminSessions(params) {
  const res = await apiRequest(`/admin/sessions${toQuery(params)}`);
  return parseWith(z.array(sessionItemSchema), res.data.items || res.data);
}

export async function resolveAdminSession(id, payload) {
  return apiRequest(`/admin/sessions/${id}/resolve`, { method: 'POST', body: payload });
}

export async function fetchAdminReports(params) {
  const res = await apiRequest(`/admin/reports${toQuery(params)}`);
  return parseWith(z.array(reportItemSchema), res.data.items || res.data);
}

export async function resolveAdminReport(id, payload) {
  return apiRequest(`/admin/reports/${id}/resolve`, { method: 'POST', body: payload });
}

export async function fetchAdminAuditLogs(params) {
  const res = await apiRequest(`/admin/audit-logs${toQuery(params)}`);
  return parseWith(z.array(auditLogItemSchema), res.data.items || res.data);
}

export async function fetchAdminSettings() {
  const res = await apiRequest('/admin/settings');
  return parseWith(settingsResponseSchema, res.data);
}

export async function fetchAdminRevenueOverview(params) {
  const res = await apiRequest(`/admin/revenue/overview${toQuery(params)}`);
  return res.data;
}

export async function fetchAdminRevenueAnalytics(params) {
  const res = await apiRequest(`/admin/revenue/analytics${toQuery(params)}`);
  return res.data;
}

export async function fetchAdminRevenuePackages(params) {
  const res = await apiRequest(`/admin/revenue/packages${toQuery(params)}`);
  return res.data.items || [];
}

export async function fetchAdminPayments(params) {
  const res = await apiRequest(`/admin/payments${toQuery(params)}`);
  return res.data;
}

export async function fetchAdminPaymentDetail(paymentId) {
  const res = await apiRequest(`/admin/payments/${paymentId}`);
  const details = res?.data;
  if (!details || typeof details !== 'object' || !details.payment || typeof details.payment !== 'object') {
    throw new ApiError(502, {
      code: 'INVALID_PAYMENT_DETAIL_RESPONSE',
      message: 'The server returned an incomplete payment detail response. Try again or contact support.',
    });
  }
  return {
    ...details,
    customer: details.customer && typeof details.customer === 'object' ? details.customer : null,
    creditAllocations: Array.isArray(details.creditAllocations) ? details.creditAllocations : [],
    refunds: Array.isArray(details.refunds) ? details.refunds : [],
    webhookEvents: Array.isArray(details.webhookEvents) ? details.webhookEvents : [],
  };
}

export async function fetchAdminUserPayments(userId, params) {
  const res = await apiRequest(`/admin/users/${userId}/payments${toQuery(params)}`);
  return res.data;
}

export async function downloadAdminPayments(params) {
  return apiBlob(`/admin/payments/export${toQuery(params)}`);
}
