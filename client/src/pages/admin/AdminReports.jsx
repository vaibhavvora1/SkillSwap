import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminCard, QueryState, StatusChip } from '../../components/admin/AdminUI';
import { useToast } from '../../components/admin/toastContext';
import { resolveAdminReport, suspendAdminUser } from '../../features/admin/api';
import { useAdminMutation, useAdminReports } from '../../features/admin/hooks';
import { formatDateTime } from '../../lib/format';
import { ReasonConfirmDialog } from './AdminUserDialogs';

export default function AdminReports() {
  const { pushToast } = useToast();
  const [status, setStatus] = useState('open');
  const [pendingAction, setPendingAction] = useState(null); // { type: 'resolve'|'dismiss'|'suspend', report }

  const reportsQuery = useAdminReports({ status });
  const resolveMut = useAdminMutation(({ id, payload }) => resolveAdminReport(id, payload));
  const suspendMut = useAdminMutation(({ userId, reason }) => suspendAdminUser(userId, reason));

  const items = reportsQuery.data || [];

  const handleConfirm = async (reason) => {
    if (!pendingAction) return;
    const { type, report } = pendingAction;
    try {
      if (type === 'suspend') {
        await suspendMut.mutateAsync({ userId: report.targetUserId, reason });
        await resolveMut.mutateAsync({ id: report.id, payload: { status: 'resolved', reason } });
        pushToast({ message: `${report.targetUserName} suspended and report resolved.` });
      } else {
        const nextStatus = type === 'resolve' ? 'resolved' : 'dismissed';
        await resolveMut.mutateAsync({ id: report.id, payload: { status: nextStatus, reason } });
        pushToast({ message: `Report ${nextStatus}.` });
      }
      setPendingAction(null);
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Action failed.' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {['open', 'resolved', 'dismissed', 'all'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`h-9 rounded-full px-4 text-xs font-semibold capitalize ${
              status === s ? 'bg-brand text-on-brand' : 'border border-border bg-surface text-ink-2'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <QueryState query={reportsQuery} isEmpty={items.length === 0} emptyTitle="No reports in this queue">
        <div className="space-y-3">
          {items.map((r) => (
            <AdminCard key={r.id} className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <StatusChip status={r.status} />
                  <span className="text-sm font-semibold text-ink capitalize">{r.reason.replace('_', ' ')}</span>
                  <span className="text-xs text-ink-muted">{formatDateTime(r.createdAt)}</span>
                </div>
                <p className="text-sm text-ink-2">{r.details || 'No details provided.'}</p>
                <p className="text-xs text-ink-muted">
                  Reported:{' '}
                  <Link to={`/admin/users/${r.targetUserId}`} className="font-medium text-brand hover:underline">
                    {r.targetUserName}
                  </Link>{' '}
                  • By:{' '}
                  <Link to={`/admin/users/${r.reporterId}`} className="font-medium text-brand hover:underline">
                    {r.reporterName}
                  </Link>
                </p>
              </div>

              {r.status === 'open' && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'resolve', report: r })}
                    className="h-9 rounded-full bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'dismiss', report: r })}
                    className="h-9 rounded-full border border-border-strong bg-surface px-4 text-xs font-medium text-ink"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'suspend', report: r })}
                    className="h-9 rounded-full border border-danger px-4 text-xs font-semibold text-danger hover:bg-danger-soft"
                  >
                    Suspend user
                  </button>
                </div>
              )}
            </AdminCard>
          ))}
        </div>
      </QueryState>

      <ReasonConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title={
          pendingAction?.type === 'suspend'
            ? `Suspend ${pendingAction.report.targetUserName}`
            : pendingAction?.type === 'resolve'
              ? 'Resolve report'
              : 'Dismiss report'
        }
        confirmLabel="Confirm"
        isPending={resolveMut.isPending || suspendMut.isPending}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
