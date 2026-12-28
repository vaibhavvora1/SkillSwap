import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PencilSimple, Trash } from '@phosphor-icons/react';
import AvailabilityManager from '../components/skills/AvailabilityManager';
import LearningMatchForm from '../components/skills/LearningMatchForm';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';
import { useAuthStore } from '../store/authStore';

const CATEGORIES = ['Development', 'Design', 'Marketing', 'Business', 'Photography', 'Video Editing', 'Education', 'Other'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Professional'];
const TEACHING_EXP = ['No previous experience', 'Less than 1 year', '1–3 years', '3+ years'];
const FORMATS = ['Online', 'Offline', 'Both'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TIME_SLOTS = ['Morning', 'Afternoon', 'Evening', 'Custom time'];
const DURATIONS = ['30 minutes', '1 hour', '2 hours', 'Custom duration'];

const INITIAL_FORM = {
  skillName: '',
  category: 'Development',
  description: '',
  experienceLevel: 'Intermediate',
  teachingExperience: '1–3 years',
  preferredFormat: 'Online',
  availableDays: ['Monday', 'Wednesday'],
  timeSlots: ['Evening'],
  sessionDuration: '1 hour',
  exchangeWant: '',
  portfolioUrl: '',
};

export default function ShareSkills() {
  usePageMeta(
    'Share Your Skills | SkillSwap',
    'Submit skills you can teach, manage your time availability, and find learning matches on SkillSwap.',
  );

  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);

  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [mySkills, setMySkills] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loadedForUser, setLoadedForUser] = useState('');
  const loadingSkills = authStatus === 'authenticated' && loadedForUser !== user?.id;
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const [profileIsPublic, setProfileIsPublic] = useState(true);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !user?.id) return;
    let alive = true;
    Promise.all([apiRequest('/skills/mine'), apiRequest('/users/me/profile')])
      .then(([skillsRes, profileRes]) => {
        if (!alive) return;
        setMySkills(skillsRes?.data?.skills || []);
        setProfileIsPublic(profileRes?.data?.profile?.isPublic !== false);
        setLoadedForUser(user.id);
      })
      .catch((err) => {
        if (!alive) return;
        setError(err?.message || 'Unable to load your skills.');
        setLoadedForUser(user.id);
      });
    return () => {
      alive = false;
    };
  }, [authStatus, user?.id]);

  const toggleArrayField = (field, val) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(val)
        ? prev[field].filter((x) => x !== val)
        : [...prev[field], val],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (
      form.skillName.trim().length < 2 ||
      form.description.trim().length < 10 ||
      form.exchangeWant.trim().length < 2 ||
      form.availableDays.length === 0 ||
      form.timeSlots.length === 0
    ) {
      setError('Add a skill name, a description, exchange preference, at least one available day, and a time slot.');
      return;
    }
    setSubmitting(true);

    try {
      if (editingId) {
        const res = await apiRequest(`/skills/${editingId}`, { method: 'PATCH', body: form });
        setMySkills((prev) => prev.map((s) => (s.id === editingId ? res.data.skill : s)));
        setEditingId(null);
        setSuccessMsg('Skill updated on your profile.');
      } else {
        const res = await apiRequest('/skills', { method: 'POST', body: form });
        setMySkills((prev) => [res.data.skill, ...prev]);
        setSuccessMsg('Skill added to your profile and Explore Skills!');
      }
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err.message || 'Unable to save skill. Make sure you are signed in.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (sk) => {
    setEditingId(sk.id);
    setSuccessMsg('');
    setError('');
    setForm({
      skillName: sk.skillName,
      category: sk.category,
      description: sk.description,
      experienceLevel: sk.experienceLevel,
      teachingExperience: sk.teachingExperience,
      preferredFormat: sk.preferredFormat,
      availableDays: sk.availableDays || [],
      timeSlots: sk.timeSlots || [],
      sessionDuration: sk.sessionDuration,
      exchangeWant: sk.exchangeWant,
      portfolioUrl: sk.portfolioUrl || '',
    });
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/skills/${id}`, { method: 'DELETE' });
      setMySkills((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err.message || 'Unable to remove skill.');
    }
  };

  const handleVisibilityChange = async (event) => {
    const nextValue = event.target.checked;
    const previousValue = profileIsPublic;
    setProfileIsPublic(nextValue);
    setVisibilitySaving(true);
    setError('');
    try {
      await apiRequest('/users/me/profile', {
        method: 'PATCH',
        body: { isPublic: nextValue },
      });
      setSuccessMsg(nextValue ? 'Your public profile is visible to the community.' : 'Your profile and listings are now private.');
    } catch (err) {
      setProfileIsPublic(previousValue);
      setError(err.message || 'Unable to update profile visibility.');
    } finally {
      setVisibilitySaving(false);
    }
  };

  return (
    <div className="bg-bg px-4 py-16 text-ink md:px-6 md:py-24">
      <div className="mx-auto max-w-[1100px] space-y-12">
        <header>
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            Share your skills
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[1.05] tracking-[-0.02em] text-ink">
            Teach what you know. <em className="italic text-brand">Grow</em> together.
          </h1>
          <p className="mt-3 max-w-[60ch] text-base leading-relaxed text-ink-2">
            Add the skills you can share, set your weekly availability, and tell us what you
            want to learn next.
          </p>
          {authStatus === 'authenticated' && (
            <Link to="/exchange-requests" className="mt-4 inline-flex h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-sm font-semibold text-ink hover:bg-bg-subtle">
              Manage exchange requests
            </Link>
          )}
        </header>

        {authStatus === 'unauthenticated' && !user && (
          <div className="rounded-[20px] border border-brand-soft bg-surface-pink p-6">
            <p className="text-sm font-medium text-ink">
              Sign in to save your skills, availability, and learning matches to your profile.
            </p>
            <div className="mt-3 flex gap-3">
              <Link to="/login" className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-on-brand">
                Log In
              </Link>
              <Link to="/signup" className="inline-flex h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-xs font-semibold text-ink">
                Create Account
              </Link>
            </div>
          </div>
        )}

        {authStatus === 'authenticated' && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-border bg-surface px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Public profile visibility</h2>
              <p className="mt-1 text-xs text-ink-2">
                Private profiles and their skill listings are hidden from community discovery.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-3 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={profileIsPublic}
                onChange={handleVisibilityChange}
                disabled={visibilitySaving}
                className="h-4 w-4 accent-brand"
              />
              {visibilitySaving ? 'Saving...' : profileIsPublic ? 'Public' : 'Private'}
            </label>
          </section>
        )}

        {/* 1. Share Your Skills Form */}
        <section className="rounded-[28px] border border-border bg-surface p-6 shadow-md md:p-8">
          <h2 className="font-display text-3xl text-ink">
            {editingId ? 'Edit Skill Listing' : 'Add a Skill You Can Teach'}
          </h2>

          {error && (
            <p role="alert" className="mt-4 rounded-md bg-danger-soft px-4 py-2.5 text-xs font-medium text-danger">
              {error}
            </p>
          )}
          {successMsg && (
            <p role="status" className="mt-4 rounded-md bg-success-soft px-4 py-2.5 text-xs font-medium text-success">
              {successMsg}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="sk-name" className="block text-sm font-medium text-ink">Skill Name</label>
                <input
                  id="sk-name"
                  type="text"
                  required
                  placeholder="e.g. React Development"
                  value={form.skillName}
                  onChange={(e) => setForm({ ...form, skillName: e.target.value })}
                  className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sk-cat" className="block text-sm font-medium text-ink">Skill Category</label>
                <select
                  id="sk-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="sk-desc" className="block text-sm font-medium text-ink">Skill Description</label>
              <textarea
                id="sk-desc"
                rows={3}
                required
                placeholder="Explain what you can teach and who it is best suited for."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1.5 w-full rounded-md border-[1.5px] border-border-input bg-surface p-3.5 text-sm"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <div>
                <label htmlFor="sk-exp" className="block text-xs font-medium text-ink">Experience Level</label>
                <select
                  id="sk-exp"
                  value={form.experienceLevel}
                  onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                  className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
                >
                  {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="sk-teach" className="block text-xs font-medium text-ink">Teaching Experience</label>
                <select
                  id="sk-teach"
                  value={form.teachingExperience}
                  onChange={(e) => setForm({ ...form, teachingExperience: e.target.value })}
                  className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
                >
                  {TEACHING_EXP.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="sk-fmt" className="block text-xs font-medium text-ink">Preferred Format</label>
                <select
                  id="sk-fmt"
                  value={form.preferredFormat}
                  onChange={(e) => setForm({ ...form, preferredFormat: e.target.value })}
                  className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
                >
                  {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="sk-dur" className="block text-xs font-medium text-ink">Session Duration</label>
                <select
                  id="sk-dur"
                  value={form.sessionDuration}
                  onChange={(e) => setForm({ ...form, sessionDuration: e.target.value })}
                  className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
                >
                  {DURATIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink">Available Days</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleArrayField('availableDays', d)}
                    className={`h-8 rounded-full px-3 text-xs font-medium ${
                      form.availableDays.includes(d)
                        ? 'bg-brand text-on-brand'
                        : 'border border-border bg-surface text-ink-2'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink">Available Time Slots</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleArrayField('timeSlots', slot)}
                    className={`h-8 rounded-full px-3 text-xs font-medium ${
                      form.timeSlots.includes(slot)
                        ? 'bg-brand text-on-brand'
                        : 'border border-border bg-surface text-ink-2'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="sk-want" className="block text-sm font-medium text-ink">
                  What would you like in exchange?
                </label>
                <input
                  id="sk-want"
                  type="text"
                  required
                  placeholder="e.g. I can teach React and want to learn UI/UX Design."
                  value={form.exchangeWant}
                  onChange={(e) => setForm({ ...form, exchangeWant: e.target.value })}
                  className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sk-url" className="block text-sm font-medium text-ink">
                  Portfolio / LinkedIn URL (optional)
                </label>
                <input
                  id="sk-url"
                  type="url"
                  placeholder="https://..."
                  value={form.portfolioUrl}
                  onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                  className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting || authStatus !== 'authenticated'}
                className="inline-flex h-11 items-center rounded-full bg-brand px-7 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
              >
                {submitting ? 'Saving...' : editingId ? 'Update Skill' : 'Add My Skill'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => { setEditingId(null); setForm(INITIAL_FORM); }}
                  className="inline-flex h-11 items-center rounded-full border border-border-strong px-5 text-sm font-medium text-ink"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {loadingSkills && <p className="mt-6 text-sm text-ink-2">Loading your saved skills...</p>}
          {!loadingSkills && mySkills.length > 0 && (
            <div className="mt-8 border-t border-border pt-6">
              <h3 className="font-display text-2xl text-ink">Your Submitted Skills</h3>
              <ul className="mt-4 space-y-3">
                {mySkills.map((sk) => (
                  <li key={sk.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg-subtle/40 p-4">
                    <div>
                      <p className="font-semibold text-ink">{sk.skillName} <span className="text-xs font-normal text-ink-muted">({sk.category} • {sk.experienceLevel})</span></p>
                      <p className="text-xs text-ink-2">Wants: {sk.exchangeWant} • {sk.sessionDuration} • {sk.preferredFormat}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(sk)}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-border-strong bg-surface px-3 text-xs font-medium text-ink"
                      >
                        <PencilSimple size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sk.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-danger px-3 text-xs font-medium text-danger"
                      >
                        <Trash size={14} /> Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* 2. Time Availability System */}
        <AvailabilityManager />

        {/* 3. What Are You Looking For? */}
        <LearningMatchForm />
      </div>
    </div>
  );
}
