import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, clearCsrfToken } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import FormAlert from './FormAlert';
import FormField from './FormField';
import PasswordInput from './PasswordInput';
import SubmitButton from './SubmitButton';
import { validateEmail, validateLoginPassword } from './validators';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitAlert, setSubmitAlert] = useState({ title: '', items: [] });
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const handleBlur = (field) => {
    if (field === 'email') {
      setErrors((prev) => ({ ...prev, email: validateEmail(email) }));
    } else if (field === 'password') {
      setErrors((prev) => ({ ...prev, password: validateLoginPassword(password) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const nextErrors = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    };
    const messages = Object.values(nextErrors).filter(Boolean);
    setErrors(nextErrors);

    if (messages.length > 0) {
      setSubmitAlert({ title: 'Please fix the following:', items: messages });
      if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    setSubmitAlert({ title: '', items: [] });
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      clearCsrfToken();
      const user = res?.data?.user || null;
      setUser(user);
      navigate('/explore', { replace: true });
    } catch (err) {
      setSubmitAlert({
        title: 'Unable to log in',
        items: [err?.message || 'Email or password is incorrect'],
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormAlert title={submitAlert.title} items={submitAlert.items} />

      <FormField
        ref={emailRef}
        id="login-email"
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onBlur={() => handleBlur('email')}
        error={errors.email}
        disabled={submitting}
      />

      <PasswordInput
        ref={passwordRef}
        id="login-password"
        label="Password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onBlur={() => handleBlur('password')}
        error={errors.password}
        disabled={submitting}
      />

      <div className="flex items-center justify-between gap-3 pt-1">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-2">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            disabled={submitting}
            className="h-4 w-4 rounded border-border-input accent-brand focus-visible:shadow-focus focus-visible:outline-none"
          />
          <span>Remember me</span>
        </label>
        <Link
          to="/help"
          className="rounded-sm text-sm font-medium text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
        >
          Forgot password?
        </Link>
      </div>

      <div className="pt-2">
        <SubmitButton loading={submitting} idleLabel="Log in" loadingLabel="Logging in..." />
      </div>

      <p className="pt-2 text-center text-sm text-ink-2">
        New to SkillSwap?{' '}
        <Link
          to="/signup"
          className="rounded-sm font-semibold text-brand hover:underline focus-visible:shadow-focus focus-visible:outline-none"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
