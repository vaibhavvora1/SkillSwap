import { useState } from 'react';
import { CheckCircle, EnvelopeSimple } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';
import HomeReveal from './HomeReveal';

export default function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/support', {
        method: 'POST',
        body: {
          name: 'Community Subscriber',
          email: email.trim(),
          category: 'General Inquiry',
          subject: 'Newsletter Subscription',
          message: 'Please keep me updated with new SkillSwap community opportunities.',
        },
      });
      setSent(true);
      setEmail('');
    } catch (err) {
      setError(err?.message || 'Please enter a valid email address.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="home-section bg-bg-subtle/70">
      <HomeReveal className="home-container">
        <div className="mx-auto max-w-3xl rounded-[24px] border border-border bg-surface p-8 text-center md:p-12">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
            <EnvelopeSimple size={22} aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-3xl text-ink md:text-4xl">Never Stop Learning.</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-2">
            Stay connected with the SkillSwap community and discover new skills, learning
            opportunities, and platform updates.
          </p>

          {sent ? (
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-success-soft px-5 py-2.5 text-sm font-medium text-success">
              <CheckCircle size={18} aria-hidden="true" />
              <span>Thanks for subscribing! We&apos;ll keep you posted.</span>
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 flex-1 rounded-full border border-border-input bg-bg px-4 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:shadow-focus focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60"
              >
                {submitting ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
          )}

          {error && <p className="mt-3 text-xs font-medium text-danger">{error}</p>}
        </div>
      </HomeReveal>
    </section>
  );
}
