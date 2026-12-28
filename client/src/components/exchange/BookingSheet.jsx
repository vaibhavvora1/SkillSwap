import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from '@phosphor-icons/react';
import { apiRequest, newIdempotencyKey } from '../../lib/api';

const DURATIONS = [30, 60, 90];

export default function BookingSheet({ teacher, skill, onClose }) {
  const navigate = useNavigate();
  const [durationMin, setDurationMin] = useState(60);
  const [startsAt, setStartsAt] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [message, setMessage] = useState('');
  const [wallet, setWallet] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey] = useState(() => newIdempotencyKey());

  const learnerTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const teacherTz = teacher?.timezone || 'Asia/Kolkata';

  useEffect(() => {
    let active = true;
    apiRequest('/wallet/me')
      .then((res) => {
        if (active) setWallet(res?.data?.wallet || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const formatInTz = (isoLocal, tz) => {
    try {
      const dt = new Date(isoLocal);
      if (Number.isNaN(dt.getTime())) return '—';
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: tz,
      }).format(dt);
    } catch {
      return '—';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const res = await apiRequest('/sessions', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          teacherId: teacher.userId,
          skillId: skill.id,
          startsAt: new Date(startsAt).toISOString(),
          durationMin,
          message: message.trim() || undefined,
        },
      });
      const convId = res?.data?.conversationId || res?.data?.conversation?._id;
      onClose();
      if (convId) {
        navigate(`/messages/${convId}`);
      } else {
        navigate('/messages');
      }
    } catch (err) {
      if (err?.code === 'EMAIL_NOT_VERIFIED') {
        setError('Please verify your email address before requesting a session.');
      } else if (err?.code === 'INSUFFICIENT_CREDITS') {
        const available = wallet?.available ?? 0;
        setError(`Not enough credits. You need ${durationMin} min and have ${available} min available.`);
      } else {
        setError(err?.message || 'Unable to request exchange.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const available = wallet?.available ?? 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-end bg-[rgba(28,21,18,0.45)] backdrop-blur-[4px] md:items-stretch"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Request exchange with ${teacher.name}`}
        className="w-full max-w-md overflow-y-auto rounded-t-[24px] border border-border bg-surface p-6 text-ink shadow-xl md:rounded-t-none md:rounded-l-[24px]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
              Request exchange
            </p>
            <h2 className="mt-1 font-display text-2xl text-ink">{skill.name}</h2>
            <p className="text-sm text-ink-2">with {teacher.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking sheet"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-ink hover:bg-bg-subtle"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label htmlFor="book-starts" className="block text-sm font-medium text-ink">
              Date & time ({learnerTz})
            </label>
            <input
              id="book-starts"
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-border-input bg-bg px-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-ink-2">
              Teacher time ({teacherTz}): {formatInTz(startsAt, teacherTz)}
            </p>
          </div>

          <div>
            <p className="text-sm font-medium text-ink">Duration & credit cost</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDurationMin(d)}
                  className={`h-11 rounded-lg border text-sm font-semibold transition-colors ${
                    durationMin === d
                      ? 'border-brand bg-brand-soft text-brand-ink'
                      : 'border-border bg-bg text-ink-2 hover:bg-bg-subtle'
                  }`}
                >
                  {d} min
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-2">
              Available credits: <span className="font-mono font-semibold text-ink">{available} min</span>
              {wallet?.pendingBonus > 0 && ` (${wallet.pendingBonus} min waiting on email verification)`}
            </p>
          </div>

          <div>
            <label htmlFor="book-message" className="block text-sm font-medium text-ink">
              Intro message
            </label>
            <textarea
              id="book-message"
              rows={4}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share what you want to learn and your goals for this session..."
              className="mt-1.5 w-full rounded-lg border border-border-input bg-bg p-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:shadow-focus focus:outline-none"
            />
            <p className="mt-1 text-right text-xs text-ink-muted">{message.length}/500</p>
          </div>

          {error && (
            <div className="rounded-lg border border-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            {submitting ? 'Requesting exchange...' : `Request exchange (${durationMin} min)`}
          </button>
        </form>
      </div>
    </div>
  );
}
