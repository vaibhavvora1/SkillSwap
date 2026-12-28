import { useState } from 'react';
import { AdminCard, QueryState } from '../../components/admin/AdminUI';
import { useAdminAuditLogs } from '../../features/admin/hooks';
import { formatDateTime } from '../../lib/format';

export default function AdminAuditLog() {
  const [kind, setKind] = useState('all');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const logsQuery = useAdminAuditLogs({ kind, action, from, to });
  const items = (logsQuery.data || []).filter((l) => {
    if (from && new Date(l.createdAt) < new Date(from)) return false;
    if (to && new Date(l.createdAt) > new Date(`${to}T23:59:59`)) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <AdminCard className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-xs"
        >
          <option value="all">All kinds</option>
          <option value="admin">Admin</option>
          <option value="security">Security</option>
        </select>

        <input
          type="search"
          placeholder="Filter action (e.g. USER_SUSPENDED)..."
          aria-label="Filter by action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="h-10 min-w-[220px] flex-1 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
        />

        <input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-2.5 text-xs"
        />
        <input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-10 rounded-md border-[1.5px] border-border-input bg-surface px-2.5 text-xs"
        />
      </AdminCard>

      <QueryState query={logsQuery} isEmpty={items.length === 0} emptyTitle="No audit events">
        <AdminCard className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="bg-bg-subtle uppercase text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Kind</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Actor</th>
                <th scope="col" className="px-4 py-3">Target</th>
                <th scope="col" className="px-4 py-3">Reason</th>
                <th scope="col" className="px-4 py-3">IP</th>
                <th scope="col" className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 capitalize">{a.kind}</td>
                  <td className="px-4 py-3 font-mono font-medium text-ink">{a.action}</td>
                  <td className="px-4 py-3 text-ink-2">{a.actorName || 'System'}</td>
                  <td className="px-4 py-3 font-mono text-ink-muted">
                    {a.targetType ? `${a.targetType}:${a.targetId}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-ink-2">{a.reason || '—'}</td>
                  <td className="px-4 py-3 font-mono text-ink-muted">{a.ip || '—'}</td>
                  <td className="px-4 py-3 text-ink-muted">{formatDateTime(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      </QueryState>
    </div>
  );
}
