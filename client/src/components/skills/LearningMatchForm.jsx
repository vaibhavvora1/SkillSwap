import { useEffect, useState } from 'react';
import { MagnifyingGlass, PencilSimple, Trash } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';

const CATEGORIES = ['Development', 'Design', 'Marketing', 'Business', 'Photography', 'Video Editing', 'Education', 'Other'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function LearningMatchForm() {
  const authStatus = useAuthStore((s) => s.status);
  const [skillName, setSkillName] = useState('');
  const [category, setCategory] = useState('Development');
  const [currentLevel, setCurrentLevel] = useState('Beginner');
  const [goals, setGoals] = useState('');
  const [preferredFormat, setPreferredFormat] = useState('Online');
  const [availableDays, setAvailableDays] = useState(['Saturday']);
  const [preferredTime, setPreferredTime] = useState('Evening');
  const [sessionDuration, setSessionDuration] = useState('1 hour');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [matches, setMatches] = useState(null);
  const [preferences, setPreferences] = useState([]);
  const [editingId, setEditingId] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined;
    let active = true;
    apiRequest('/users/me/profile')
      .then((res) => {
        if (active) setPreferences(res?.data?.profile?.learningPreferences ?? []);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load your learning preferences.');
      });
    return () => {
      active = false;
    };
  }, [authStatus]);

  const toggleDay = (d) => {
    setAvailableDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!skillName.trim() || goals.trim().length < 5 || availableDays.length === 0) {
      setError('Enter the skill you want to learn, your goals, and at least one available day.');
      return;
    }

    setSubmitting(true);
    try {
      const body = {
        skillName: skillName.trim(),
        category,
        currentLevel,
        goals: goals.trim(),
        preferredFormat,
        availableDays,
        preferredTime,
        sessionDuration,
        notes: notes.trim() || undefined,
      };
      const res = await apiRequest(
        editingId ? `/users/me/learning-preferences/${editingId}` : '/users/me/learning-preferences',
        {
        method: editingId ? 'PATCH' : 'POST',
        body,
        },
      );
      const preference = res?.data?.preference;
      if (preference) {
        setPreferences((prev) =>
          editingId
            ? prev.map((item) => (item.id === editingId ? preference : item))
            : [preference, ...prev],
        );
      }
      setMatches(res?.data?.matches ?? null);
      setSuccess(editingId ? 'Learning preference updated.' : 'Learning preference saved.');
      setEditingId('');
      setSkillName('');
      setGoals('');
      setNotes('');
    } catch (err) {
      setError(err.message || 'Unable to save learning preference.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (preference) => {
    setEditingId(preference.id);
    setSkillName(preference.skillName);
    setCategory(preference.category);
    setCurrentLevel(preference.currentLevel);
    setGoals(preference.goals);
    setPreferredFormat(preference.preferredFormat);
    setAvailableDays(preference.availableDays ?? []);
    setPreferredTime(preference.preferredTime);
    setSessionDuration(preference.sessionDuration);
    setNotes(preference.notes ?? '');
    setError('');
    setSuccess('');
    setMatches(null);
  };

  const deletePreference = async (preferenceId) => {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/users/me/learning-preferences/${preferenceId}`, { method: 'DELETE' });
      setPreferences((prev) => prev.filter((preference) => preference.id !== preferenceId));
      if (editingId === preferenceId) {
        setEditingId('');
        setSkillName('');
        setGoals('');
        setNotes('');
      }
      setSuccess('Learning preference removed.');
    } catch (err) {
      setError(err.message || 'Unable to remove learning preference.');
    }
  };

  return (
    <div className="rounded-[28px] border border-brand-soft bg-surface-pink p-6 shadow-sm md:p-8">
      <div className="flex items-center gap-2.5">
        <MagnifyingGlass size={22} className="text-brand" aria-hidden="true" />
        <h2 className="font-display text-3xl text-ink">What Are You Looking For?</h2>
      </div>
      <p className="mt-1 text-sm text-ink-2">
        Save what you want to learn and see matching skills from the community.
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-danger-soft px-3.5 py-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-4 rounded-md bg-success-soft px-3.5 py-2 text-xs font-medium text-success">
          {success}
        </p>
      )}

      {authStatus !== 'authenticated' && (
        <p className="mt-4 rounded-md border border-border bg-surface px-3.5 py-2 text-xs text-ink-2">
          Sign in to save and manage learning preferences.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="learn-skill" className="block text-xs font-medium text-ink">Skill to Learn</label>
            <input
              id="learn-skill"
              type="text"
              required
              placeholder="e.g. UI/UX Design"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="learn-cat" className="block text-xs font-medium text-ink">Category</label>
            <select
              id="learn-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="learn-lvl" className="block text-xs font-medium text-ink">Current Knowledge Level</label>
            <select
              id="learn-lvl"
              value={currentLevel}
              onChange={(e) => setCurrentLevel(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="learn-goals" className="block text-xs font-medium text-ink">Learning Goals</label>
          <textarea
            id="learn-goals"
            rows={2}
            required
            placeholder="What would you like to achieve?"
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            className="mt-1 w-full rounded-md border-[1.5px] border-border-input bg-surface p-3 text-sm"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="learn-fmt" className="block text-xs font-medium text-ink">Preferred Format</label>
            <select
              id="learn-fmt"
              value={preferredFormat}
              onChange={(e) => setPreferredFormat(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              <option value="Online">Online</option>
              <option value="Offline">Offline</option>
              <option value="In Person">In Person</option>
              <option value="Both">Both</option>
            </select>
          </div>
          <div>
            <label htmlFor="learn-time" className="block text-xs font-medium text-ink">Preferred Time</label>
            <select
              id="learn-time"
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
            </select>
          </div>
          <div>
            <label htmlFor="learn-dur" className="block text-xs font-medium text-ink">Session Duration</label>
            <select
              id="learn-dur"
              value={sessionDuration}
              onChange={(e) => setSessionDuration(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
            >
              <option value="30 minutes">30 minutes</option>
              <option value="1 hour">1 hour</option>
              <option value="2 hours">2 hours</option>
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
                onClick={() => toggleDay(d)}
                className={`h-8 rounded-full px-3 text-xs font-medium ${
                  availableDays.includes(d)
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
          <label htmlFor="learn-notes" className="block text-xs font-medium text-ink">Additional Information (optional)</label>
          <input
            id="learn-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || authStatus !== 'authenticated'}
          className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
        >
          {submitting ? 'Saving...' : editingId ? 'Update Learning Preference' : 'Save & Find Matches'}
        </button>
        {editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId('');
              setSkillName('');
              setGoals('');
              setNotes('');
            }}
            className="ml-3 inline-flex h-11 items-center rounded-full border border-border-strong px-5 text-sm font-medium text-ink"
          >
            Cancel
          </button>
        )}
      </form>

      {preferences.length > 0 && (
        <section className="mt-7 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-ink">Your learning preferences</h3>
          <ul className="mt-3 space-y-2">
            {preferences.map((preference) => (
              <li key={preference.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface p-3">
                <div>
                  <p className="font-semibold text-ink">
                    {preference.skillName} <span className="text-xs font-normal text-ink-muted">({preference.category} · {preference.currentLevel})</span>
                  </p>
                  <p className="mt-1 text-xs text-ink-2">{preference.goals}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => startEdit(preference)} className="inline-flex h-8 items-center gap-1 rounded-full border border-border-strong px-3 text-xs font-medium text-ink">
                    <PencilSimple size={14} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" onClick={() => deletePreference(preference.id)} className="inline-flex h-8 items-center gap-1 rounded-full border border-danger px-3 text-xs font-medium text-danger">
                    <Trash size={14} aria-hidden="true" /> Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {matches !== null && (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-ink">
            Preference saved — {matches.length} matching skill{matches.length === 1 ? '' : 's'} found
          </h3>
          {matches.length > 0 && (
            <ul className="mt-3 space-y-2">
              {matches.map((m) => (
                <li key={m.id} className="rounded-md border border-border bg-surface p-3 text-sm">
                  <p className="font-semibold text-ink">{m.skillName} <span className="text-xs font-normal text-ink-muted">({m.category})</span></p>
                  <p className="text-xs text-ink-2">Shared by {m.teacherName} • Wants: {m.exchangeWant}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
