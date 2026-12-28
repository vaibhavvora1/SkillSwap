import { useEffect, useState } from 'react';
import { Clock, Plus, Trash } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function minToTime(min) {
  const h = String(Math.floor(min / 60)).padStart(2, '0');
  const m = String(min % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function timeToMin(str) {
  const [h, m] = str.split(':').map(Number);
  return h * 60 + m;
}

export default function AvailabilityManager() {
  const [slots, setSlots] = useState([]);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [preferredDurationMin, setPreferredDurationMin] = useState(60);
  const [formatPreference, setFormatPreference] = useState('Online');

  const [day, setDay] = useState(1);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    let alive = true;
    apiRequest('/users/me/profile')
      .then((res) => {
        if (!alive) return;
        const p = res?.data?.profile;
        if (p) {
          setSlots(p.availability || []);
          if (p.timezone) setTimezone(p.timezone);
          if (p.availabilityMeta?.preferredDurationMin) {
            setPreferredDurationMin(p.availabilityMeta.preferredDurationMin);
          }
          if (p.availabilityMeta?.formatPreference) {
            setFormatPreference(p.availabilityMeta.formatPreference);
          }
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const addSlot = () => {
    setError('');
    setSavedMsg('');
    const startMin = timeToMin(startTime);
    const endMin = timeToMin(endTime);
    if (Number.isNaN(startMin) || Number.isNaN(endMin) || startMin >= endMin) {
      setError('End time must be after start time.');
      return;
    }
    setSlots((prev) => [...prev, { day: Number(day), startMin, endMin }]);
  };

  const removeSlot = (idx) => {
    setSavedMsg('');
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      await apiRequest('/users/me/profile', {
        method: 'PATCH',
        body: {
          timezone,
          availability: slots,
          availabilityMeta: {
            preferredDurationMin: Number(preferredDurationMin),
            formatPreference,
          },
        },
      });
      setSavedMsg('Availability saved to your profile.');
    } catch (err) {
      setError(err.message || 'Unable to save availability.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-[28px] border border-border bg-surface p-6 shadow-sm md:p-8">
      <div className="flex items-center gap-2.5">
        <Clock size={22} className="text-brand" aria-hidden="true" />
        <h2 className="font-display text-3xl text-ink">Time Availability</h2>
      </div>
      <p className="mt-1 text-sm text-ink-2">
        Add your weekly time slots so learning partners know when you are free.
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-danger-soft px-3.5 py-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {savedMsg && (
        <p role="status" className="mt-4 rounded-md bg-success-soft px-3.5 py-2 text-xs font-medium text-success">
          {savedMsg}
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="avail-tz" className="block text-xs font-medium text-ink">Time Zone</label>
          <input
            id="avail-tz"
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="avail-dur" className="block text-xs font-medium text-ink">Preferred Session Duration</label>
          <select
            id="avail-dur"
            value={preferredDurationMin}
            onChange={(e) => setPreferredDurationMin(Number(e.target.value))}
            className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          >
            <option value={30}>30 minutes</option>
            <option value={60}>1 hour</option>
            <option value={90}>90 minutes</option>
            <option value={120}>2 hours</option>
          </select>
        </div>
        <div>
          <label htmlFor="avail-fmt" className="block text-xs font-medium text-ink">Format Preference</label>
          <select
            id="avail-fmt"
            value={formatPreference}
            onChange={(e) => setFormatPreference(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          >
            <option value="Online">Online</option>
            <option value="In Person">In Person</option>
            <option value="Both">Both</option>
          </select>
        </div>
      </div>

      {/* Add slot row */}
      <div className="mt-5 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-bg-subtle/40 p-4">
        <div>
          <label htmlFor="slot-day" className="block text-xs font-medium text-ink">Day</label>
          <select
            id="slot-day"
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
            className="mt-1 h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          >
            {DAYS.map((d, i) => (
              <option key={d} value={i}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="slot-start" className="block text-xs font-medium text-ink">Start Time</label>
          <input
            id="slot-start"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="mt-1 h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="slot-end" className="block text-xs font-medium text-ink">End Time</label>
          <input
            id="slot-end"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="mt-1 h-10 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={addSlot}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-bg-subtle"
        >
          <Plus size={15} aria-hidden="true" />
          <span>Add slot</span>
        </button>
      </div>

      {/* Slots list */}
      <ul className="mt-4 space-y-2">
        {slots.length === 0 ? (
          <li className="text-xs text-ink-muted">No availability slots added yet.</li>
        ) : (
          slots.map((s, idx) => (
            <li
              key={`${s.day}-${s.startMin}-${s.endMin}-${idx}`}
              className="flex items-center justify-between rounded-md border border-border bg-surface px-4 py-2.5 text-sm"
            >
              <span>
                <strong className="text-ink">{DAYS[s.day]}:</strong>{' '}
                <span className="font-mono text-xs text-ink-2">
                  {minToTime(s.startMin)} – {minToTime(s.endMin)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => removeSlot(idx)}
                aria-label={`Remove ${DAYS[s.day]} slot`}
                className="rounded p-1 text-ink-muted hover:text-danger"
              >
                <Trash size={15} aria-hidden="true" />
              </button>
            </li>
          ))
        )}
      </ul>

      <div className="mt-5">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Availability'}
        </button>
      </div>
    </div>
  );
}
