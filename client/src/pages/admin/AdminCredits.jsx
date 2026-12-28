import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminCard, CreditChip, QueryState } from '../../components/admin/AdminUI';
import { useAdminLedger, useAdminStats, useAdminUsers } from '../../features/admin/hooks';
import { formatCredits, formatDateTime } from '../../lib/format';

export default function AdminCredits() {
  const [type, setType] = useState('all');
  const [userFilter, setUserFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [leaderboardMode, setLeaderboardMode] = useState('balance'); // 'balance' | 'earned'

  const statsQuery = useAdminStats();
  const usersQuery = useAdminUsers({ sort: 'credits_desc', limit: 20 });
  const ledgerQuery = useAdminLedger({ type, userId: userFilter, from, to });

  const leaderboard = [...(usersQuery.data?.items || [])].sort((a, b) =>
    leaderboardMode === 'earned'
      ? b.stats.sessionsTaught - a.stats.sessionsTaught
      : b.wallet.balance - a.wallet.balance,
  );

  const ledgerItems = (ledgerQuery.data?.items || []).filter((l) => {
    if (from && new Date(l.createdAt) < new Date(from)) return false;
    if (to && new Date(l.createdAt) > new Date(`${to}T23:59:59`)) return false;
    return true;
  });

  const earnedToday = ledgerItems
    .filter((l) => l.type === 'RELEASE_IN')
    .reduce((sum, l) => sum + l.amount, 0);
  const spentToday = ledgerItems
    .filter((l) => l.type === 'RELEASE_OUT')
    .reduce((sum, l) => sum + l.amount, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminCard>
          <p className="text-xs text-ink-muted">In circulation</p>
          <p className="mt-1 font-mono text-2xl text-ink">
            {formatCredits(statsQuery.data?.creditsInCirculation || 0)}
          </p>
        </AdminCard>
        <AdminCard>
          <p className="text-xs text-ink-muted">In escrow</p>
          <p className="mt-1 font-mono text-2xl text-credit-ink">
            {formatCredits(statsQuery.data?.creditsInEscrow || 0)}
          </p>
        </AdminCard>
        <AdminCard>
          <p className="text-xs text-ink-muted">Earned (ledger view)</p>
          <p className="mt-1 font-mono text-2xl text-success">{formatCredits(earnedToday)}</p>
        </AdminCard>
        <AdminCard>
          <p className="text-xs text-ink-muted">Spent (ledger view)</p>
          <p className="mt-1 font-mono text-2xl text-ink">{formatCredits(spentToday)}</p>
        </AdminCard>
      </div>

      {/* Leaderboard */}
      <AdminCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-ink">Top balances (Top 20)</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setLeaderboardMode('balance')}
              className={`h-8 rounded-full px-3 text-xs font-medium ${
                leaderboardMode === 'balance'
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface text-ink-2'
              }`}
            >
              Highest balance
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardMode('earned')}
              className={`h-8 rounded-full px-3 text-xs font-medium ${
                leaderboardMode === 'earned'
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface text-ink-2'
              }`}
            >
              Earned most this week
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-bg-subtle text-ink-muted">
              <tr>
                <th scope="col" className="px-3 py-2">#</th>
                <th scope="col" className="px-3 py-2">User</th>
                <th scope="col" className="px-3 py-2">Available</th>
                <th scope="col" className="px-3 py-2">Taught</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {leaderboard.slice(0, 20).map((u, i) => (
                <tr key={u.id}>
                  <td className="px-3 py-2 font-mono text-ink-muted">{i + 1}</td>
                  <td className="px-3 py-2">
                    <Link to={`/admin/users/${u.id}`} className="font-medium text-brand hover:underline">
                      {u.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2"><CreditChip minutes={u.wallet.available} /></td>
                  <td className="px-3 py-2 font-mono">{u.stats.sessionsTaught}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {/* Ledger Explorer */}
      <AdminCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl text-ink">Ledger explorer</h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              placeholder="Filter user ID or name..."
              aria-label="Filter ledger by user"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="h-9 rounded-md border border-border-input bg-surface px-3 text-xs"
            />
            <select
              aria-label="Filter ledger by type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="h-9 rounded-md border border-border-input bg-surface px-2.5 text-xs"
            >
              <option value="all">All types</option>
              <option value="SIGNUP_BONUS">SIGNUP_BONUS</option>
              <option value="HOLD">HOLD</option>
              <option value="RELEASE_IN">RELEASE_IN</option>
              <option value="RELEASE_OUT">RELEASE_OUT</option>
              <option value="REFUND">REFUND</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
            </select>
            <input
              type="date"
              aria-label="From date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 rounded-md border border-border-input bg-surface px-2 text-xs"
            />
            <input
              type="date"
              aria-label="To date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 rounded-md border border-border-input bg-surface px-2 text-xs"
            />
          </div>
        </div>

        <QueryState query={ledgerQuery} isEmpty={ledgerItems.length === 0} emptyTitle="No ledger entries">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg-subtle text-ink-muted">
                <tr>
                  <th scope="col" className="px-3 py-2">Type</th>
                  <th scope="col" className="px-3 py-2">User</th>
                  <th scope="col" className="px-3 py-2">Amount</th>
                  <th scope="col" className="px-3 py-2">Direction</th>
                  <th scope="col" className="px-3 py-2">Session</th>
                  <th scope="col" className="px-3 py-2">Reason</th>
                  <th scope="col" className="px-3 py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ledgerItems.map((l) => (
                  <tr
                    key={l.id}
                    className={l.type === 'ADJUSTMENT' ? 'bg-surface-pink' : 'bg-surface'}
                  >
                    <td className="px-3 py-2 font-mono font-medium text-ink">{l.type}</td>
                    <td className="px-3 py-2">
                      <Link to={`/admin/users/${l.userId}`} className="font-medium text-brand hover:underline">
                        {l.userName || l.userId}
                      </Link>
                    </td>
                    <td className="px-3 py-2 font-mono">{formatCredits(l.amount)}</td>
                    <td className="px-3 py-2">{l.direction}</td>
                    <td className="px-3 py-2 font-mono text-ink-muted">{l.sessionId || '—'}</td>
                    <td className="px-3 py-2 text-ink-2">{l.reason || '—'}</td>
                    <td className="px-3 py-2 text-ink-muted">{formatDateTime(l.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </AdminCard>
    </div>
  );
}
