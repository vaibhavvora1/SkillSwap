import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { AdminCard, CreditChip, QueryState, SkillChip, StatusChip } from '../../components/admin/AdminUI';
import { useToast } from '../../components/admin/toastContext';
import {
  adjustAdminCredits,
  logoutAllAdminUser,
  suspendAdminUser,
  unsuspendAdminUser,
} from '../../features/admin/api';
import {
  useAdminMutation,
  useAdminUserDetail,
  useAdminUserLedger,
  useAdminUserSessions,
} from '../../features/admin/hooks';
import { formatCredits, formatDate, formatDateTime } from '../../lib/format';
import { AdjustCreditsDialog, ReasonConfirmDialog } from './AdminUserDialogs';
import AdminUserPaymentsPanel from './AdminUserPaymentsPanel';

const TABS = ['Overview', 'Skills', 'Wallet', 'Payments', 'Sessions', 'Reports'];

export default function AdminUserDetail() {
  const { id } = useParams();
  const { pushToast } = useToast();
  const [tab, setTab] = useState('Overview');
  const [ledgerType, setLedgerType] = useState('all');
  const [dialog, setDialog] = useState(null); // 'suspend' | 'unsuspend' | 'logout' | 'adjust'

  const detailQuery = useAdminUserDetail(id);
  const ledgerQuery = useAdminUserLedger(id, { type: ledgerType });
  const sessionsQuery = useAdminUserSessions(id);

  const suspendMut = useAdminMutation((reason) => suspendAdminUser(id, reason));
  const unsuspendMut = useAdminMutation((reason) => unsuspendAdminUser(id, reason));
  const logoutMut = useAdminMutation((reason) => logoutAllAdminUser(id, reason));
  const adjustMut = useAdminMutation((payload) => adjustAdminCredits(id, payload));

  const user = detailQuery.data?.user;
  const reports = detailQuery.data?.reports || [];

  const runAction = async (mut, arg, msg) => {
    try {
      await mut.mutateAsync(arg);
      setDialog(null);
      pushToast({ message: msg });
    } catch (err) {
      pushToast({ type: 'error', message: err.message || 'Action failed.' });
    }
  };

  return (
    <QueryState query={detailQuery} isEmpty={!user} emptyTitle="User not found">
      {user && (
        <div className="space-y-6">
          <AdminCard className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-3xl text-ink">{user.name}</h2>
                <StatusChip status={user.status} />
                <CreditChip minutes={user.wallet.available} />
              </div>
              <p className="mt-1 text-sm text-ink-2">
                {user.email} • Role: <span className="capitalize">{user.role}</span> • Verified:{' '}
                {user.emailVerified ? 'Yes' : 'No'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Joined {formatDate(user.createdAt)} • Last active {formatDateTime(user.lastActiveAt)} • Rating{' '}
                {user.stats.ratingAvg} ({user.stats.ratingCount})
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {user.status === 'active' ? (
                <button
                  type="button"
                  onClick={() => setDialog('suspend')}
                  className="h-10 rounded-full border border-danger px-4 text-xs font-semibold text-danger hover:bg-danger-soft"
                >
                  Suspend
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setDialog('unsuspend')}
                  className="h-10 rounded-full border border-border-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-bg-subtle"
                >
                  Unsuspend
                </button>
              )}
              <button
                type="button"
                onClick={() => setDialog('logout')}
                className="h-10 rounded-full border border-border-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-bg-subtle"
              >
                Log out everywhere
              </button>
              <button
                type="button"
                onClick={() => setDialog('adjust')}
                className="h-10 rounded-full bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover"
              >
                Adjust credits
              </button>
            </div>
          </AdminCard>

          <div className="flex gap-4 border-b border-border" role="tablist">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`border-b-2 pb-2.5 text-sm font-medium transition-colors ${
                  tab === t
                    ? 'border-brand text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === 'Overview' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <AdminCard>
                <p className="text-xs text-ink-muted">Sessions taught</p>
                <p className="mt-1 font-mono text-2xl text-ink">{user.stats.sessionsTaught}</p>
              </AdminCard>
              <AdminCard>
                <p className="text-xs text-ink-muted">Sessions learned</p>
                <p className="mt-1 font-mono text-2xl text-ink">{user.stats.sessionsLearned}</p>
              </AdminCard>
              <AdminCard>
                <p className="text-xs text-ink-muted">Available credits</p>
                <p className="mt-1 font-mono text-2xl text-credit-ink">
                  {formatCredits(user.wallet.available)}
                </p>
              </AdminCard>
            </div>
          )}

          {tab === 'Skills' && (
            <div className="grid gap-4 md:grid-cols-2">
              <AdminCard>
                <h3 className="font-semibold text-ink">Skills offered</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.skills.offered.length === 0 ? (
                    <p className="text-sm text-ink-muted">None listed.</p>
                  ) : (
                    user.skills.offered.map((s) => (
                      <SkillChip key={s.id} label={`${s.name}${s.level ? ` (${s.level})` : ''}`} />
                    ))
                  )}
                </div>
              </AdminCard>
              <AdminCard>
                <h3 className="font-semibold text-ink">Skills wanted</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.skills.wanted.length === 0 ? (
                    <p className="text-sm text-ink-muted">None listed.</p>
                  ) : (
                    user.skills.wanted.map((s) => (
                      <SkillChip key={s.id} label={`${s.name}${s.level ? ` (${s.level})` : ''}`} />
                    ))
                  )}
                </div>
              </AdminCard>
            </div>
          )}

          {tab === 'Wallet' && (
            <AdminCard className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-4 text-sm">
                  <span>Balance: <strong className="font-mono">{formatCredits(user.wallet.balance)}</strong></span>
                  <span>Held: <strong className="font-mono">{formatCredits(user.wallet.held)}</strong></span>
                  <span>Available: <strong className="font-mono">{formatCredits(user.wallet.available)}</strong></span>
                </div>
                <select
                  aria-label="Filter ledger by type"
                  value={ledgerType}
                  onChange={(e) => setLedgerType(e.target.value)}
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
              </div>
              <QueryState query={ledgerQuery} isEmpty={(ledgerQuery.data?.items || []).length === 0} emptyTitle="No ledger entries">
                <table className="w-full text-left text-xs">
                  <thead className="bg-bg-subtle text-ink-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2">Type</th>
                      <th scope="col" className="px-3 py-2">Amount</th>
                      <th scope="col" className="px-3 py-2">Direction</th>
                      <th scope="col" className="px-3 py-2">Reason</th>
                      <th scope="col" className="px-3 py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(ledgerQuery.data?.items || []).map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 font-mono">{l.type}</td>
                        <td className="px-3 py-2 font-mono">{formatCredits(l.amount)}</td>
                        <td className="px-3 py-2">{l.direction}</td>
                        <td className="px-3 py-2 text-ink-2">{l.reason || '—'}</td>
                        <td className="px-3 py-2 text-ink-muted">{formatDateTime(l.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </QueryState>
            </AdminCard>
          )}

          {tab === 'Sessions' && (
            <QueryState query={sessionsQuery} isEmpty={(sessionsQuery.data || []).length === 0} emptyTitle="No sessions">
              <AdminCard className="overflow-x-auto p-0">
                <table className="w-full text-left text-xs">
                  <thead className="bg-bg-subtle text-ink-muted">
                    <tr>
                      <th scope="col" className="px-4 py-2.5">Skill</th>
                      <th scope="col" className="px-4 py-2.5">Teacher</th>
                      <th scope="col" className="px-4 py-2.5">Learner</th>
                      <th scope="col" className="px-4 py-2.5">Credits</th>
                      <th scope="col" className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(sessionsQuery.data || []).map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5 font-medium text-ink">{s.skillName}</td>
                        <td className="px-4 py-2.5">{s.teacherName}</td>
                        <td className="px-4 py-2.5">{s.learnerName}</td>
                        <td className="px-4 py-2.5 font-mono">{formatCredits(s.creditMin)}</td>
                        <td className="px-4 py-2.5"><StatusChip status={s.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </AdminCard>
            </QueryState>
          )}

          {tab === 'Payments' && <AdminUserPaymentsPanel userId={id} />}

          {tab === 'Reports' && (
            <AdminCard>
              {reports.length === 0 ? (
                <p className="text-sm text-ink-muted">No reports involving this user.</p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {reports.map((r) => (
                    <li key={r.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-medium text-ink">{r.reason}</p>
                        <p className="text-xs text-ink-2">{r.details}</p>
                      </div>
                      <StatusChip status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </AdminCard>
          )}

          <ReasonConfirmDialog
            open={dialog === 'suspend'}
            onClose={() => setDialog(null)}
            title={`Suspend ${user.name}`}
            confirmLabel="Suspend user"
            isPending={suspendMut.isPending}
            onConfirm={(reason) => runAction(suspendMut, reason, 'User suspended.')}
          />
          <ReasonConfirmDialog
            open={dialog === 'unsuspend'}
            onClose={() => setDialog(null)}
            title={`Unsuspend ${user.name}`}
            confirmLabel="Unsuspend user"
            isPending={unsuspendMut.isPending}
            onConfirm={(reason) => runAction(unsuspendMut, reason, 'User unsuspended.')}
          />
          <ReasonConfirmDialog
            open={dialog === 'logout'}
            onClose={() => setDialog(null)}
            title={`Log out ${user.name} everywhere`}
            confirmLabel="Revoke all sessions"
            isPending={logoutMut.isPending}
            onConfirm={(reason) => runAction(logoutMut, reason, 'All sessions revoked.')}
          />
          <AdjustCreditsDialog
            open={dialog === 'adjust'}
            onClose={() => setDialog(null)}
            user={user}
            isPending={adjustMut.isPending}
            onConfirm={(payload) => runAction(adjustMut, payload, 'Credits adjusted.')}
          />
        </div>
      )}
    </QueryState>
  );
}
