import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const bootstrapAuth = useAuthStore((s) => s.bootstrapAuth);
  const user = useAuthStore((s) => s.user);
  const [state, setState] = useState(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(token ? '' : 'Missing verification token.');

  useEffect(() => {
    if (!token) return;
    let active = true;

    apiRequest('/auth/verify-email', {
      method: 'POST',
      body: { token },
    })
      .then(async () => {
        if (!active) return;
        await bootstrapAuth();
        if (active) setState('success');
      })
      .catch((err) => {
        if (!active) return;
        setState('error');
        setMessage(err?.message || 'This link is expired or was already used.');
      });

    return () => {
      active = false;
    };
  }, [token, bootstrapAuth]);

  return (
    <section className="mx-auto max-w-xl px-6 py-20">
      <div className="rounded-[20px] border border-border bg-surface p-8 text-center">
        {state === 'verifying' && (
          <>
            <h1 className="font-display text-3xl text-ink">Verifying your email...</h1>
            <p className="mt-2 text-sm text-ink-2">Please wait a moment.</p>
          </>
        )}

        {state === 'success' && (
          <>
            <CheckCircle size={40} weight="regular" className="mx-auto text-brand" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl text-ink">Email verified</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Your 3 free credit hours (180 credit minutes) have been added to your wallet.
            </p>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
            >
              {user ? 'Go to dashboard' : 'Log in'}
            </Link>
          </>
        )}

        {state === 'error' && (
          <>
            <WarningCircle size={40} weight="regular" className="mx-auto text-danger" aria-hidden="true" />
            <h1 className="mt-4 font-display text-3xl text-ink">Verification link invalid</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">{message}</p>
            <Link
              to="/login"
              className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
            >
              Back to log in
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
