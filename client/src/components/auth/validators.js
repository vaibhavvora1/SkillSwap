const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value) {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter your email address.';
  if (!EMAIL_RE.test(trimmed)) return 'Enter a valid email address.';
  return '';
}

export function validateName(value) {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter your full name.';
  if (trimmed.length < 2) return 'Name must be at least 2 characters.';
  return '';
}

export function validateLoginPassword(value) {
  if (!value) return 'Enter your password.';
  return '';
}

export function validateSignupPassword(value) {
  if (!value) return 'Create a password.';
  if (value.length < 10) return 'Password must be at least 10 characters.';
  return '';
}

export function validateTerms(accepted) {
  return accepted ? '' : 'Accept the Terms of Service and Privacy Policy to continue.';
}

export function getPasswordStrength(value) {
  const checks = [
    { key: 'length', label: '10+ characters', met: value.length >= 10 },
    { key: 'case', label: 'Upper & lowercase', met: /[a-z]/.test(value) && /[A-Z]/.test(value) },
    { key: 'number', label: 'At least one number', met: /\d/.test(value) },
    { key: 'symbol', label: 'At least one symbol', met: /[^A-Za-z0-9]/.test(value) },
  ];
  const score = checks.filter((c) => c.met).length;

  let label = 'Weak';
  if (score >= 4) label = 'Strong';
  else if (score >= 2 && value.length >= 10) label = 'Okay';

  return { label, checks, score };
}

export function mapAuthError(status) {
  if (status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
  if (status === 401 || status === 400) return 'Email or password is incorrect.';
  return 'Unable to connect right now. Check your connection and try again.';
}
