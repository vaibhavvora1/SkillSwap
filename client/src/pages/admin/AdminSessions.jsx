import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import AdminDialog from '../../components/admin/AdminDialog';
import { AdminCard, QueryState, StatusChip } from '../../components/admin/AdminUI';
import { useToast } from '../../components/admin/toastContext';
import { resolveAdminSession } from '../../features/admin/api';
import { useAdminMutation, useAdminSessions } from '../../features/admin/hooks';
import { resolveDisputeFormSchema } from '../../features/admin/schemas';
import { formatCredits, formatDateTime } from '../../lib/format';

export default function AdminSessions() {
  const { pushToast } = useToast();
  const [tab, setTab] = useState('all'); // 'all' | 'disputes'
  const [statusFilter, setStatusFilter] = useState('all');
  const [resolving, setResolving] = useState(null);

  const sessionsQuery = useAdminSessions({
    status: tab === 'disputes' ? 'disputed' : statusFilter,
  });
  const resolveMut = useAdminMutation(({ id, payload }) => resolveAdminSession(id, payload));

  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resolveDisputeFormSchema),
    mode: 'onBlur',
    defaultValues: { outcome: 'refund', reason: '' },
  });

  const outcome = watch('outcome');
  const creditMin = resolving?.creditMin || 0;
  const movementPreview =
    outcome === 'refund'
      ? `Refund ${formatCredits(creditMin)} to ${resolving?.learnerName}`
      : outcome === 'pay_teacher'
        ? `Release ${formatCredits(creditMin)} to ${resolving?.teacherName}`
        : `Split: ${formatCredits(Math.floor(creditMin / 2))} to each`;

  const onResolve = handleSubmit(async (values) => {
    try {
      await resolveMut.mutateAsync({ id: resolving.id, payload: values });
      setResolving(null);
      reset();
      pushToast({ message: 'Dispute resolved and credits settled.' });
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Resolve failed.' });
    }
  });

  const items = sessionsQuery.data || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`h-9 rounded-full px-4 text-xs font-semibold ${
              tab === 'all' ? 'bg-brand text-on-brand' : 'border border-border bg-surface text-ink-2'
            }`}
          >
            All sessions
          </button>
          <button
            type="button"
            onClick={() => setTab('disputes')}
            className={`h-9 rounded-full px-4 text-xs font-semibold ${
              tab === 'disputes' ? 'bg-brand text-on-brand' : 'border border-border bg-surface text-ink-2'
            }`}
          >
            Disputes
          </button>
        </div>

        {tab === 'all' && (
          <select
            aria-label="Filter sessions by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-border-input bg-surface px-3 text-xs"
          >
            <option value="all">All statuses</option>
            <option value="requested">Requested</option>
            <option value="scheduled">Scheduled</option>
            <option value="disputed">Disputed</option>
            <option value="settled">Settled</option>
            <option value="cancelled">Cancelled</option>
          </select>
        )}
      </div>

      <QueryState query={sessionsQuery} isEmpty={items.length === 0} emptyTitle="No sessions found">
        <AdminCard className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-subtle text-xs font-medium uppercase text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Skill</th>
                <th scope="col" className="px-4 py-3">Teacher</th>
                <th scope="col" className="px-4 py-3">Learner</th>
                <th scope="col" className="px-4 py-3">Start time</th>
                <th scope="col" className="px-4 py-3">Duration</th>
                <th scope="col" className="px-4 py-3">Credits</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium text-ink">
                    {s.skillName}
                    {s.disputeNote && (
                      <p className="mt-0.5 text-xs font-normal text-danger">{s.disputeNote}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {s.teacherName}
                    {s.status === 'disputed' && (
                      <span className="block text-[11px] text-ink-muted">
                        Confirmed: {s.confirmations?.teacher ? 'Yes' : 'No'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {s.learnerName}
                    {s.status === 'disputed' && (
                      <span className="block text-[11px] text-ink-muted">
                        Confirmed: {s.confirmations?.learner ? 'Yes' : 'No'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{formatDateTime(s.startsAt)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{s.durationMin} min</td>
                  <td className="px-4 py-3 font-mono text-xs">{formatCredits(s.creditMin)}</td>
                  <td className="px-4 py-3"><StatusChip status={s.status} /></td>
                  <td className="px-4 py-3">
                    {s.status === 'disputed' ? (
                      <button
                        type="button"
                        onClick={() => setResolving(s)}
                        className="h-8 rounded-full bg-brand px-3.5 text-xs font-semibold text-on-brand hover:bg-brand-hover"
                      >
                        Resolve
                      </button>
                    ) : (
                      <span className="text-xs text-ink-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      </QueryState>

      <AdminDialog
        open={Boolean(resolving)}
        onClose={() => { reset(); setResolving(null); }}
        title="Resolve dispute"
        description="This action moves held credits and is logged in the audit log."
      >
        <form onSubmit={onResolve} className="space-y-4">
          <div>
            <label htmlFor="disp-outcome" className="block text-sm font-medium text-ink">Outcome</label>
            <select
              id="disp-outcome"
              {...register('outcome')}
              className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              <option value="refund">Refund learner</option>
              <option value="pay_teacher">Pay teacher</option>
              <option value="split">Split 50/50</option>
            </select>
          </div>

          <div className="rounded-md bg-credit-soft px-3.5 py-2.5 text-xs font-medium text-credit-ink">
            Credit movement: {movementPreview}
          </div>

          <div>
            <label htmlFor="disp-reason" className="block text-sm font-medium text-ink">Reason (min 10 characters)</label>
            <textarea
              id="disp-reason"
              rows={3}
              {...register('reason')}
              className="mt-1.5 w-full rounded-md border-[1.5px] border-border-input bg-surface p-3 text-sm"
            />
            {errors.reason && <p className="mt-1 text-xs text-danger">{errors.reason.message}</p>}
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => { reset(); setResolving(null); }} className="h-10 rounded-full border border-border-strong px-5 text-sm">Cancel</button>
            <button type="submit" disabled={resolveMut.isPending} className="h-10 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand">Confirm resolve</button>
          </div>
        </form>
      </AdminDialog>
    </div>
  );
}
