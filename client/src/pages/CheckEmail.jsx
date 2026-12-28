import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { EnvelopeSimple } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function CheckEmail() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleResend = async () => {
    if (!user?.email || sending) return;
    setSending(true);
    setFeedback('');
    try {
      await apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: { email: user.email },
      });
      setFeedback('If your email is unverified, a fresh verification link was requested.');
    } catch (err) {
      setFeedback(err?.message || 'Please wait a moment before requesting another link.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mx-auto max-w-xl px-6 py-20">
      <div className="rounded-[20px] border border-border bg-surface p-8 text-center">
        <EnvelopeSimple size={40} weight="regular" className="mx-auto text-brand" aria-hidden="true" />
        <h1 className="mt-4 font-display text-3xl text-ink">Check your email</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          {location.state?.emailSent === false ? (
            'Your account was created, but we could not send a verification link just now. You can try resending, or log in and request one later.'
          ) : user?.email ? (
            <>
              We sent a verification link to <span className="font-medium text-ink">{user.email}</span>. Open the
              link to verify your email and unlock your <strong>3 free credit hours</strong>.
            </>
          ) : (
            'Open the verification link we sent to your email to unlock your 3 free credit hours.'
          )}
        </p>

        {feedback && (
          <p className="mt-4 rounded-lg border border-border bg-bg-subtle px-4 py-2.5 text-sm text-ink">
            {feedback}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {user?.email && (
            <button
              type="button"
              onClick={handleResend}
              disabled={sending}
              className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {sending ? 'Sending...' : 'Resend verification email'}
            </button>
          )}
          <Link
            to="/share-skills"
            className="inline-flex h-11 items-center rounded-full border border-border bg-bg px-6 text-sm font-semibold text-ink transition-colors hover:bg-bg-subtle"
          >
            Add your skills while waiting
          </Link>
        </div>
      </div>
    </section>
  );
}
