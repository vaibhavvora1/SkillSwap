import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from './api';

export const adminKeys = {
  all: ['admin'],
  stats: () => ['admin', 'stats'],
  users: (params) => ['admin', 'users', params],
  userDetail: (id) => ['admin', 'user', id],
  userLedger: (id, params) => ['admin', 'user', id, 'ledger', params],
  userSessions: (id) => ['admin', 'user', id, 'sessions'],
  ledger: (params) => ['admin', 'ledger', params],
  skills: (params) => ['admin', 'skills', params],
  sessions: (params) => ['admin', 'sessions', params],
  reports: (params) => ['admin', 'reports', params],
  auditLogs: (params) => ['admin', 'auditLogs', params],
  settings: () => ['admin', 'settings'],
  revenueOverview: (params) => ['admin', 'revenue', 'overview', params],
  revenueAnalytics: (params) => ['admin', 'revenue', 'analytics', params],
  revenuePackages: (params) => ['admin', 'revenue', 'packages', params],
  payments: (params) => ['admin', 'payments', params],
  payment: (id) => ['admin', 'payment', id],
  userPayments: (id, params) => ['admin', 'user', id, 'payments', params],
};

export function useAdminStats() {
  return useQuery({ queryKey: adminKeys.stats(), queryFn: api.fetchAdminStats });
}

export function useAdminUsers(params) {
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => api.fetchAdminUsers(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUserDetail(id) {
  return useQuery({
    queryKey: adminKeys.userDetail(id),
    queryFn: () => api.fetchAdminUserDetail(id),
    enabled: Boolean(id),
  });
}

export function useAdminUserLedger(id, params) {
  return useQuery({
    queryKey: adminKeys.userLedger(id, params),
    queryFn: () => api.fetchAdminUserLedger(id, params),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUserSessions(id) {
  return useQuery({
    queryKey: adminKeys.userSessions(id),
    queryFn: () => api.fetchAdminUserSessions(id),
    enabled: Boolean(id),
  });
}

export function useAdminLedger(params) {
  return useQuery({
    queryKey: adminKeys.ledger(params),
    queryFn: () => api.fetchAdminLedger(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminSkills(params) {
  return useQuery({
    queryKey: adminKeys.skills(params),
    queryFn: () => api.fetchAdminSkills(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminSessions(params) {
  return useQuery({
    queryKey: adminKeys.sessions(params),
    queryFn: () => api.fetchAdminSessions(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminReports(params) {
  return useQuery({
    queryKey: adminKeys.reports(params),
    queryFn: () => api.fetchAdminReports(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminAuditLogs(params) {
  return useQuery({
    queryKey: adminKeys.auditLogs(params),
    queryFn: () => api.fetchAdminAuditLogs(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminSettings() {
  return useQuery({ queryKey: adminKeys.settings(), queryFn: api.fetchAdminSettings });
}

export function useAdminRevenueOverview(params, enabled = true) {
  return useQuery({ queryKey: adminKeys.revenueOverview(params), queryFn: () => api.fetchAdminRevenueOverview(params), enabled });
}

export function useAdminRevenueAnalytics(params, enabled = true) {
  return useQuery({ queryKey: adminKeys.revenueAnalytics(params), queryFn: () => api.fetchAdminRevenueAnalytics(params), enabled });
}

export function useAdminRevenuePackages(params, enabled = true) {
  return useQuery({ queryKey: adminKeys.revenuePackages(params), queryFn: () => api.fetchAdminRevenuePackages(params), enabled });
}

export function useAdminPayments(params, enabled = true) {
  return useQuery({
    queryKey: adminKeys.payments(params),
    queryFn: () => api.fetchAdminPayments(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useAdminPaymentDetail(id) {
  return useQuery({ queryKey: adminKeys.payment(id), queryFn: () => api.fetchAdminPaymentDetail(id), enabled: Boolean(id) });
}

export function useAdminUserPayments(id, params) {
  return useQuery({
    queryKey: adminKeys.userPayments(id, params),
    queryFn: () => api.fetchAdminUserPayments(id, params),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useAdminMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}
