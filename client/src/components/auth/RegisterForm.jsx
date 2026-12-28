import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, clearCsrfToken } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import FormAlert from './FormAlert';
import FormField from './FormField';
import PasswordInput from './PasswordInput';
import SubmitButton from './SubmitButton';
import { validateEmail, validateName, validateSignupPassword, validateTerms } from './validators';

export default function RegisterForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitAlert, setSubmitAlert] = useState({ title: '', items: [] });
  const [submitting, setSubmitting] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);
  const [resendState, setResendState] = useState('idle'); // idle | sending | sent
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const termsRef = useRef(null);
  const submittingRef = useRef(false);

  const handleBlur = (field) => {
    if (field === 'name') setErrors((prev) => ({ ...prev, name: validateName(name) }));
    else if (field === 'email') setErrors((prev) => ({ ...prev, email: validateEmail(email) }));
    else if (field === 'password') setErrors((prev) => ({ ...prev, password: validateSignupPassword(password) }));
    else if (field === 'terms') setErrors((prev) => ({ ...prev, terms: validateTerms(agreed) }));
  };

  // Asks for a new verification link. The server answers the same way whether or not the address exists.
  const resendVerification = async () => {
    setResendState('sending');
    try {
      await apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: { email: email.trim().toLowerCase() },
      });
    } catch {
      // The answer is intentionally the same either way; ignore failures here.
    }
    setResendState('sent');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;

    const nextErrors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validateSignupPassword(password),
      terms: validateTerms(agreed),
    };
    const messages = Object.values(nextErrors).filter(Boolean);
    setErrors(nextErrors);
    setEmailTaken(false);
    setResendState('idle');

    if (messages.length > 0) {
      setSubmitAlert({ title: 'Please fix the following:', items: messages });
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      else if (nextErrors.terms) termsRef.current?.focus();
      return;
    }

    setSubmitAlert({ title: '', items: [] });
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: { name: name.trim(), email: normalizedEmail, password },
      });
      clearCsrfToken();
      const user = res?.data?.user || null;
      setUser(user);
      navigate(user?.emailVerified ? '/explore' : '/check-email', {
        replace: true,
        state: { emailSent: res?.data?.emailSent },
      });
    } catch (err) {
      if (err?.code === 'CONFLICT') {
        // The email already has an account. Say so under the email field and offer the next step.
        const message = 'An account with this email already exists.';
        setEmailTaken(true);
        setErrors((prev) => ({ ...prev, email: message }));
        setSubmitAlert({ title: 'This email is already registered', items: [message] });
        emailRef.current?.focus();
      } else {
        const fieldIssue = (err?.details ?? []).find((d) => Array.isArray(d?.path) && d.path.length > 0);
        if (fieldIssue) {
          const field = fieldIssue.path[fieldIssue.path.length - 1];
          setErrors((prev) => ({ ...prev, [field]: fieldIssue.message }));
        }
        setSubmitAlert({
          title: 'Unable to create account',
          items: [err?.message || 'Please check your details and try again.'],
        });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormAlert title={submitAlert.title} items={submitAlert.items} />

      {emailTaken && (
        <div role="status" className="rounded-md bg-surface-pink px-3 py-3 text-sm text-ink-2">
          <p>
            <Link
              to="/login"
              className="font-semibold text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
            >
              Log in with this email
            </Link>{' '}
            instead. Never verified it?
          </p>
          <button
            type="button"
            onClick={resendVerification}
            disabled={resendState !== 'idle'}
            className="mt-2 inline-flex min-h-11 items-center rounded-full border-[1.5px] border-border-strong bg-surface px-4 font-medium text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-60"
          >
            {resendState === 'sending' ? 'Sending...' : 'Resend verification email'}
          </button>
          {resendState === 'sent' && (
            <p className="mt-2" role="status">
              If that address has an unverified account, a new verification link was requested.
            </p>
          )}
        </div>
      )}

      <FormField
        ref={nameRef}
        id="signup-name"
        label="Full name"
        type="text"
        autoComplete="name"
        placeholder="Aarav Mehta"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => handleBlur('name')}
        error={errors.name}
        disabled={submitting}
      />

      <FormField
        ref={emailRef}
        id="signup-email"
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (emailTaken) {
            setEmailTaken(false);
            setErrors((prev) => ({ ...prev, email: '' }));
          }
        }}
        onBlur={() => handleBlur('email')}
        error={errors.email}
        disabled={submitting}
      />

      <PasswordInput
        ref={passwordRef}
        id="signup-password"
        label="Password"
        autoComplete="new-password"
        placeholder="At least 10 characters"
        helper="Use 10+ characters with mixed case, a number, and a symbol."
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onBlur={() => handleBlur('password')}
        error={errors.password}
        disabled={submitting}
        showStrength
      />

      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug text-ink-2">
          <input
            ref={termsRef}
            id="signup-terms"
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            onBlur={() => handleBlur('terms')}
            disabled={submitting}
            aria-invalid={Boolean(errors.terms)}
            aria-describedby={errors.terms ? 'signup-terms-error' : undefined}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-input accent-brand focus-visible:shadow-focus focus-visible:outline-none"
          />
          <span>
            I agree to the{' '}
            <Link
              to="/terms"
              className="font-medium text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              to="/privacy"
              className="font-medium text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
            >
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {errors.terms && (
          <p
            id="signup-terms-error"
            className="mt-1.5 rounded-sm bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger"
          >
            {errors.terms}
          </p>
        )}
      </div>

      <div className="pt-2">
        <SubmitButton loading={submitting} idleLabel="Create account" loadingLabel="Creating account..." />
      </div>

      <p className="text-center text-xs text-ink-muted">
        Get 3 free credit hours when you join.
      </p>

      <p className="text-center text-sm text-ink-2">
        Already have an account?{' '}
        <Link
          to="/login"
          className="rounded-sm font-semibold text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
