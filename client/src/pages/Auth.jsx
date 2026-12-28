import AuthLayout from '../components/auth/AuthLayout';
import LoginForm from '../components/auth/LoginForm';
import RegisterForm from '../components/auth/RegisterForm';

export default function Auth({ mode = 'login' }) {
  const isSignup = mode === 'signup';

  return (
    <AuthLayout>
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
        {isSignup ? 'Get started' : 'Welcome back'}
      </p>
      <h1 className="mt-2 font-display text-[clamp(2rem,4vw,2.75rem)] leading-[1.08] tracking-[-0.02em] text-ink">
        {isSignup ? 'Create your account' : 'Log in to SkillSwap'}
      </h1>
      <p className="mt-2 mb-6 text-sm text-ink-2">
        {isSignup
          ? 'Join the peer-to-peer time exchange and start learning.'
          : 'Pick up where you left off with your credit hours.'}
      </p>

      {isSignup ? <RegisterForm key="signup" /> : <LoginForm key="login" />}
    </AuthLayout>
  );
}
