import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BookOpen, ChalkboardTeacher, Check, CheckCircle } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';
import { useAuthStore } from '../store/authStore';

export function MyLearningPage() {
  usePageMeta('My Learning | SkillSwap');
  const user = useAuthStore((s) => s.user);
  const [profile, setProfile] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/users/me/profile').catch(() => null),
      apiRequest('/sessions').catch(() => null),
    ])
      .then(([pRes, sRes]) => {
        if (!active) return;
        setProfile(pRes?.data?.profile || null);
        setSessions(
          (sRes?.data?.sessions || []).filter((s) => String(s.learnerId) === String(user?.id)),
        );
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-6">
      <div className="rounded-[20px] border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BookOpen size={20} className="text-brand" aria-hidden="true" />
            <h2 className="font-display text-2xl text-ink">Skills I Want to Learn</h2>
          </div>
          <Link to="/share-skills" className="text-xs font-semibold text-brand hover:underline">
            Update goals
          </Link>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-ink-2">Loading learning goals...</p>
        ) : (profile?.wanted || []).length === 0 ? (
          <p className="mt-4 text-sm text-ink-2">
            No learning goals saved yet.{' '}
            <Link to="/explore" className="font-semibold text-brand hover:underline">
              Explore skills
            </Link>
          </p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {profile.wanted.map((w) => (
              <li
                key={w.skillId}
                className="rounded-full bg-brand-soft px-3.5 py-1.5 text-xs font-medium text-brand-ink"
              >
                {w.name} · <span className="capitalize">{w.level}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-[20px] border border-border bg-surface p-6">
        <h2 className="font-display text-2xl text-ink">Learning Sessions</h2>
        {sessions.length === 0 ? (
          <p className="mt-3 text-sm text-ink-2">No learning sessions booked yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {sessions.map((s) => (
              <li key={s._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{s.title || 'Learning session'}</p>
                  <p className="text-xs text-ink-2">
                    {new Date(s.startsAt).toLocaleString()} · {s.durationMin} min
                  </p>
                </div>
                <span className="rounded-full border border-border bg-bg-subtle px-3 py-1 text-xs capitalize text-ink">
                  {s.status.replace('_', ' ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function MyTeachingPage() {
  usePageMeta('My Teaching | SkillSwap');
  const user = useAuthStore((s) => s.user);
  const [profile, setProfile] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/users/me/profile').catch(() => null),
      apiRequest('/sessions').catch(() => null),
    ])
      .then(([pRes, sRes]) => {
        if (!active) return;
        setProfile(pRes?.data?.profile || null);
        setSessions(
          (sRes?.data?.sessions || []).filter((s) => String(s.teacherId) === String(user?.id)),
        );
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-6">
      <div className="rounded-[20px] border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ChalkboardTeacher size={20} className="text-brand" aria-hidden="true" />
            <h2 className="font-display text-2xl text-ink">Skills I Teach</h2>
          </div>
          <Link to="/share-skills" className="text-xs font-semibold text-brand hover:underline">
            Manage offerings
          </Link>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-ink-2">Loading teaching profile...</p>
        ) : (profile?.offered || []).length === 0 ? (
          <p className="mt-4 text-sm text-ink-2">
            No teaching skills added yet.{' '}
            <Link to="/share-skills" className="font-semibold text-brand hover:underline">
              Share a skill
            </Link>
          </p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {profile.offered.map((o) => (
              <li
                key={o.skillId}
                className="rounded-full border border-border bg-bg-subtle px-3.5 py-1.5 text-xs font-medium text-ink"
              >
                {o.name} · <span className="capitalize">{o.level}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-[20px] border border-border bg-surface p-6">
        <h2 className="font-display text-2xl text-ink">Teaching Sessions & Requests</h2>
        {sessions.length === 0 ? (
          <p className="mt-3 text-sm text-ink-2">No teaching sessions yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {sessions.map((s) => (
              <li key={s._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{s.title || 'Teaching session'}</p>
                  <p className="text-xs text-ink-2">
                    {new Date(s.startsAt).toLocaleString()} · {s.durationMin} min
                  </p>
                </div>
                <span className="rounded-full border border-border bg-bg-subtle px-3 py-1 text-xs capitalize text-ink">
                  {s.status.replace('_', ' ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  usePageMeta('Notifications | SkillSwap');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest('/notifications')
      .then((res) => {
        if (active) setItems(res?.data?.notifications || res?.data?.items || []);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const markOne = async (id) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'POST' }).catch(() => {});
    setItems((prev) =>
      prev.map((n) => (String(n._id || n.id) === String(id) ? { ...n, readAt: new Date().toISOString() } : n)),
    );
  };

  const markAll = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' }).catch(() => {});
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-6">
      <div className="rounded-[20px] border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bell size={20} className="text-brand" aria-hidden="true" />
            <h2 className="font-display text-2xl text-ink">Notification Center</h2>
          </div>
          {items.some((n) => !n.readAt) && (
            <button
              type="button"
              onClick={markAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-bg px-4 text-xs font-semibold text-ink hover:bg-bg-subtle"
            >
              <Check size={14} aria-hidden="true" /> Mark all read
            </button>
          )}
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-ink-2">Loading notifications...</p>
        ) : items.length === 0 ? (
          <p className="mt-4 text-sm text-ink-2">No notifications yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {items.map((n) => {
              const id = n._id || n.id;
              return (
                <li key={id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className={n.readAt ? 'text-ink-2' : 'font-semibold text-ink'}>
                      {String(n.type || 'Notification').replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                  {!n.readAt && (
                    <button
                      type="button"
                      onClick={() => markOne(id)}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ProfileSettingsPage() {
  usePageMeta('Profile & Settings | SkillSwap');
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState(user?.name || '');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/users/me/profile')
      .then((res) => {
        if (!active || !res?.data?.profile) return;
        const p = res.data.profile;
        setHeadline(p.headline || '');
        setBio(p.bio || '');
        setTimezone(p.timezone || 'Asia/Kolkata');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const [meRes] = await Promise.all([
        apiRequest('/users/me', { method: 'PATCH', body: { name: name.trim() } }),
        apiRequest('/users/me/profile', {
          method: 'PATCH',
          body: { headline: headline.trim(), bio: bio.trim(), timezone: timezone.trim() },
        }),
      ]);
      if (meRes?.data?.user) setUser(meRes.data.user);
      setSaved(true);
    } catch (err) {
      setError(err?.message || 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 md:px-6">
      <form onSubmit={handleSave} className="space-y-5 rounded-[20px] border border-border bg-surface p-6">
        <h2 className="font-display text-2xl text-ink">Profile & Settings</h2>

        <div>
          <label htmlFor="prof-name" className="block text-sm font-medium text-ink">Full name</label>
          <input
            id="prof-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prof-headline" className="block text-sm font-medium text-ink">Headline</label>
          <input
            id="prof-headline"
            type="text"
            maxLength={120}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Full-stack developer learning UI/UX"
            className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-sm font-medium text-ink">Bio</label>
          <textarea
            id="prof-bio"
            rows={4}
            maxLength={1000}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-border-input bg-bg p-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prof-tz" className="block text-sm font-medium text-ink">Timezone</label>
          <input
            id="prof-tz"
            type="text"
            maxLength={64}
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
          />
        </div>

        {error && <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        {saved && (
          <p className="inline-flex items-center gap-1.5 rounded-lg bg-success-soft px-3 py-2 text-sm text-success">
            <CheckCircle size={16} aria-hidden="true" /> Profile updated
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
          <Link to="/share-skills" className="text-sm font-semibold text-brand hover:underline">
            Edit skills & availability
          </Link>
        </div>
      </form>
    </div>
  );
}
