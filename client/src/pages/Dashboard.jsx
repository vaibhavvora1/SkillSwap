import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowsLeftRight,
  Bell,
  CalendarCheck,
  CheckCircle,
  Clock,
  Coins,
  PlusCircle,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import { getSocket } from '../lib/socket';
import { usePageMeta } from '../lib/usePageMeta';
import { useAuthStore } from '../store/authStore';

export default function Dashboard() {
  usePageMeta('Dashboard | SkillSwap', 'Your SkillSwap workspace: credits, skills, matches, sessions, and notifications.');
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);

  const [wallet, setWallet] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [profile, setProfile] = useState(null);
  const [matches, setMatches] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    try {
      const [wRes, lRes, pRes, sRes, nRes, mRes] = await Promise.all([
        apiRequest('/wallet/me').catch(() => null),
        apiRequest('/wallet/me/ledger?limit=8').catch(() => null),
        apiRequest('/users/me/profile').catch(() => null),
        apiRequest('/sessions').catch(() => null),
        apiRequest('/notifications').catch(() => null),
        user.emailVerified ? apiRequest('/matches?limit=4').catch(() => null) : Promise.resolve(null),
      ]);
      setWallet(wRes?.data?.wallet || null);
      setLedger(lRes?.data?.entries || []);
      setProfile(pRes?.data?.profile || null);
      setSessions(sRes?.data?.sessions || []);
      setNotifications(nRes?.data?.notifications || nRes?.data?.items || []);
      setMatches(mRes?.data?.items || []);
      setError('');
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    const t = setTimeout(() => {
      void loadWorkspace();
    }, 0);

    const socket = getSocket();
    const onWalletUpdated = (nextWallet) => {
      if (nextWallet && typeof nextWallet.balance === 'number') {
        setWallet(nextWallet);
      }
      apiRequest('/wallet/me/ledger?limit=8')
        .then((res) => setLedger(res?.data?.entries || []))
        .catch(() => {});
    };
    const onSessionUpdated = ({ session }) => {
      if (!session?._id) return;
      const sid = String(session._id);
      setSessions((prev) => {
        const exists = prev.some((s) => String(s._id) === sid);
        return exists
          ? prev.map((s) => (String(s._id) === sid ? session : s))
          : [session, ...prev];
      });
    };
    const onNotificationNew = ({ notification }) => {
      if (!notification) return;
      const nid = String(notification.id || notification._id);
      setNotifications((prev) => [
        notification,
        ...prev.filter((n) => String(n.id || n._id) !== nid),
      ]);
    };
    const onNotificationRead = () => {
      apiRequest('/notifications')
        .then((res) => setNotifications(res?.data?.notifications || res?.data?.items || []))
        .catch(() => {});
    };

    socket.on('wallet:updated', onWalletUpdated);
    socket.on('session:updated', onSessionUpdated);
    socket.on('notification:new', onNotificationNew);
    socket.on('notification:read', onNotificationRead);

    return () => {
      clearTimeout(t);
      socket.off('wallet:updated', onWalletUpdated);
      socket.off('session:updated', onSessionUpdated);
      socket.off('notification:new', onNotificationNew);
      socket.off('notification:read', onNotificationRead);
    };
  }, [user, loadWorkspace]);

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    } catch {
      // ignore
    }
  };

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <div className="h-32 animate-pulse rounded-[24px] border border-border bg-surface" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const availableHours = wallet ? (wallet.available / 60).toFixed(1) : '0.0';
  const heldHours = wallet ? (wallet.held / 60).toFixed(1) : '0.0';
  const pendingHours = wallet?.pendingBonus ? (wallet.pendingBonus / 60).toFixed(1) : null;

  const offered = profile?.offered || [];
  const wanted = profile?.wanted || [];
  const checks = [
    Boolean(user.name),
    Boolean(user.emailVerified),
    offered.length > 0,
    wanted.length > 0,
    (profile?.availability?.length || 0) > 0,
  ];
  const completion = Math.round((checks.filter(Boolean).length / checks.length) * 100);

  const incomingRequests = sessions.filter(
    (s) => s.status === 'requested' && String(s.teacherId) === String(user.id),
  );
  const outgoingRequests = sessions.filter(
    (s) => s.status === 'requested' && String(s.learnerId) === String(user.id),
  );
  const upcomingSessions = sessions.filter((s) => ['scheduled', 'in_progress'].includes(s.status));
  const recentActivity = sessions.slice(0, 5);
  const unreadNotifs = notifications.filter((n) => !n.readAt);

  return (
    <div className="min-h-screen bg-bg px-4 py-10 text-ink md:px-6 md:py-14">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome & Credits Header */}
        <header className="rounded-[24px] border border-border bg-surface p-6 shadow-sm md:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
                Your SkillSwap workspace
              </p>
              <h1 className="mt-2 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.06] text-ink">
                Welcome back, {user.name?.split(' ')[0] || 'member'}.
              </h1>
              <p className="mt-2 text-sm text-ink-2">
                {!user.emailVerified
                  ? 'Verify your email to unlock your 3 welcome credit hours and start booking exchanges.'
                  : 'Track your skills, partner matches, exchange requests, and credit balance in one place.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/explore"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
              >
                <span>Explore skills</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/share-skills"
                className="inline-flex h-11 items-center rounded-full border border-border-strong bg-bg px-5 text-sm font-semibold text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
              >
                Manage skills
              </Link>
            </div>
          </div>

          {/* KPI row */}
          <div className="mt-6 grid gap-4 border-t border-border pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-bg-subtle p-4">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-ink-muted">
                <span>Available credits</span>
                <Coins size={16} className="text-credit" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-ink">{availableHours} h</p>
              <p className="mt-1 text-xs text-ink-2">
                {pendingHours ? `${pendingHours} h pending verification` : `${heldHours} h held in escrow`}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-bg-subtle p-4">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-ink-muted">
                <span>Profile readiness</span>
                <CheckCircle size={16} className="text-success" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-ink">{completion}%</p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${completion}%` }} />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-bg-subtle p-4">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-ink-muted">
                <span>Upcoming sessions</span>
                <CalendarCheck size={16} className="text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-ink">{upcomingSessions.length}</p>
              <p className="mt-1 text-xs text-ink-2">
                {incomingRequests.length} incoming · {outgoingRequests.length} outgoing
              </p>
            </div>

            <div className="rounded-xl border border-border bg-bg-subtle p-4">
              <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-ink-muted">
                <span>Unread alerts</span>
                <Bell size={16} className="text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-ink">{unreadNotifs.length}</p>
              <p className="mt-1 text-xs text-ink-2">
                <Link to="/messages" className="font-medium text-brand hover:underline">
                  Open messages
                </Link>
              </p>
            </div>
          </div>
        </header>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-danger-soft px-4 py-3 text-sm text-danger">
            <WarningCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Skills Offered & Wanted */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-[20px] border border-border bg-surface p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-ink">Skills I Can Teach</h2>
              <Link to="/share-skills" className="text-xs font-semibold text-brand hover:underline">
                Edit
              </Link>
            </div>
            {loading ? (
              <div className="mt-4 h-16 animate-pulse rounded-xl bg-bg-subtle" />
            ) : offered.length === 0 ? (
              <div className="mt-4 rounded-xl border border-border bg-bg-subtle p-4 text-sm text-ink-2">
                <p>You haven&apos;t added any teaching skills yet.</p>
                <Link to="/share-skills" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
                  <PlusCircle size={14} aria-hidden="true" /> Add a skill you can teach
                </Link>
              </div>
            ) : (
              <ul className="mt-4 flex flex-wrap gap-2">
                {offered.map((item) => (
                  <li
                    key={item.skillId}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink"
                  >
                    <span>{item.name || 'Skill'}</span>
                    <span className="capitalize text-ink-muted">· {item.level}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[20px] border border-border bg-surface p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-ink">Skills I Want to Learn</h2>
              <Link to="/share-skills" className="text-xs font-semibold text-brand hover:underline">
                Edit
              </Link>
            </div>
            {loading ? (
              <div className="mt-4 h-16 animate-pulse rounded-xl bg-bg-subtle" />
            ) : wanted.length === 0 ? (
              <div className="mt-4 rounded-xl border border-border bg-bg-subtle p-4 text-sm text-ink-2">
                <p>No learning goals added yet.</p>
                <Link to="/explore" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
                  Browse skills to learn
                </Link>
              </div>
            ) : (
              <ul className="mt-4 flex flex-wrap gap-2">
                {wanted.map((item) => (
                  <li
                    key={item.skillId}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-brand-soft px-3.5 py-1.5 text-xs font-medium text-brand-ink"
                  >
                    <span>{item.name || 'Skill'}</span>
                    <span className="capitalize opacity-80">· {item.level}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Recommended Partners */}
        <section className="rounded-[20px] border border-border bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkle size={18} className="text-brand" aria-hidden="true" />
              <h2 className="font-display text-2xl text-ink">Recommended Skill Partners</h2>
            </div>
            <Link to="/explore" className="text-xs font-semibold text-brand hover:underline">
              Explore all skills
            </Link>
          </div>
          {!user.emailVerified ? (
            <p className="mt-4 text-sm text-ink-2">
              Verify your email to unlock personalized skill-partner recommendations.
            </p>
          ) : matches.length === 0 ? (
            <p className="mt-4 text-sm text-ink-2">
              No partner matches yet. Add skills you want to learn so we can rank compatible teachers for you.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {matches.map((m) => (
                <Link
                  key={m.id}
                  to={`/profiles/${m.id}`}
                  className="rounded-xl border border-border bg-bg-subtle p-4 transition-colors hover:border-brand focus-visible:shadow-focus focus-visible:outline-none"
                >
                  <p className="font-semibold text-ink">{m.name}</p>
                  {m.headline && <p className="mt-1 line-clamp-2 text-xs text-ink-2">{m.headline}</p>}
                  <p className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand-ink">
                    <ArrowsLeftRight size={13} aria-hidden="true" />
                    Match score {m.score}%
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Requests & Upcoming Sessions */}
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-[20px] border border-border bg-surface p-6">
            <h2 className="font-display text-2xl text-ink">Incoming Requests</h2>
            {incomingRequests.length === 0 ? (
              <p className="mt-3 text-sm text-ink-2">No pending teaching requests.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {incomingRequests.map((s) => (
                  <li key={s._id} className="rounded-xl border border-border bg-bg-subtle p-3 text-xs">
                    <p className="font-semibold text-ink">{s.title || 'Skill exchange request'}</p>
                    <p className="mt-1 text-ink-2">
                      {new Date(s.startsAt).toLocaleString()} · {s.durationMin} min
                    </p>
                    <Link to="/messages" className="mt-2 inline-block font-semibold text-brand hover:underline">
                      Review in Messages
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[20px] border border-border bg-surface p-6">
            <h2 className="font-display text-2xl text-ink">Outgoing Requests</h2>
            {outgoingRequests.length === 0 ? (
              <p className="mt-3 text-sm text-ink-2">No pending requests sent.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {outgoingRequests.map((s) => (
                  <li key={s._id} className="rounded-xl border border-border bg-bg-subtle p-3 text-xs">
                    <p className="font-semibold text-ink">{s.title || 'Requested exchange'}</p>
                    <p className="mt-1 text-ink-2">
                      {new Date(s.startsAt).toLocaleString()} · {s.durationMin} min
                    </p>
                    <Link to="/messages" className="mt-2 inline-block font-semibold text-brand hover:underline">
                      Open thread
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[20px] border border-border bg-surface p-6">
            <h2 className="font-display text-2xl text-ink">Upcoming Sessions</h2>
            {upcomingSessions.length === 0 ? (
              <p className="mt-3 text-sm text-ink-2">No scheduled sessions yet.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {upcomingSessions.map((s) => (
                  <li key={s._id} className="rounded-xl border border-border bg-bg-subtle p-3 text-xs">
                    <p className="font-semibold text-ink">{s.title || 'Scheduled exchange'}</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-ink-2">
                      <Clock size={13} aria-hidden="true" />
                      {new Date(s.startsAt).toLocaleString()} · {s.durationMin} min
                    </p>
                    <Link to="/messages" className="mt-2 block font-semibold text-brand hover:underline">
                      Open session chat
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Recent Activity & Notifications */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-[20px] border border-border bg-surface p-6">
            <h2 className="font-display text-2xl text-ink">Recent Activity</h2>
            {recentActivity.length === 0 ? (
              <p className="mt-3 text-sm text-ink-2">No recent session activity yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {recentActivity.map((s) => (
                  <li key={s._id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="truncate font-medium text-ink">{s.title || 'Skill exchange'}</span>
                    <span className="rounded-full border border-border bg-bg-subtle px-2.5 py-0.5 text-xs capitalize text-ink-2">
                      {s.status.replace('_', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[20px] border border-border bg-surface p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-ink">Notifications</h2>
              {unreadNotifs.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-ink-2">You&apos;re all caught up.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {notifications.slice(0, 6).map((n) => (
                  <li key={n._id || n.id} className="py-2.5 text-xs">
                    <span className={`font-medium ${n.readAt ? 'text-ink-2' : 'text-ink'}`}>
                      {String(n.type || 'Notification').replace(/_/g, ' ')}
                    </span>
                    <span className="ml-2 text-ink-muted">
                      {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Wallet Transaction History */}
        <section className="rounded-[20px] border border-border bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl text-ink">Time Wallet History</h2>
              <p className="text-xs text-ink-2">
                Available: <span className="font-mono font-semibold text-ink">{availableHours} h</span> · Reserved in escrow:{' '}
                <span className="font-mono font-semibold text-ink">{heldHours} h</span>
              </p>
            </div>
          </div>
          {ledger.length === 0 ? (
            <p className="mt-4 text-sm text-ink-2">No wallet transactions yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {ledger.map((entry) => {
                const hours = (Number(entry.amount || 0) / 60).toFixed(1);
                const sign =
                  entry.direction === 'credit' || entry.direction === 'unhold'
                    ? '+'
                    : entry.direction === 'debit' || entry.direction === 'hold'
                      ? '-'
                      : '';
                return (
                  <li key={entry._id || entry.idempotencyKey} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{entry.reason || entry.type.replace(/_/g, ' ')}</p>
                      <p className="text-xs text-ink-muted">
                        {entry.type} · {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold ${
                        entry.direction === 'credit' || entry.direction === 'unhold'
                          ? 'text-success'
                          : entry.direction === 'debit'
                            ? 'text-danger'
                            : 'text-credit'
                      }`}
                    >
                      {sign}{hours} h
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
