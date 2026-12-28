import { useState } from 'react';
import { CheckCircle } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2 || !email.trim() || message.trim().length < 10) {
      setError('Please enter your name, a valid email, and a message of at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/support', {
        method: 'POST',
        body: {
          name: name.trim(),
          email: email.trim(),
          category: 'General Inquiry',
          subject: `Contact request from ${name.trim()}`,
          message: message.trim(),
        },
      });
      setSubmitted(true);
    } catch (err) {
      setError(err?.message || 'We could not send your message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-bg px-4 pt-28 pb-20 text-ink md:px-6 md:pt-36">
      <div className="mx-auto grid max-w-[1200px] items-start gap-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            Contact
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.5rem,5vw,4rem)] leading-[1.05] tracking-[-0.02em] text-ink">
            Questions about <em className="italic text-brand">SkillSwap?</em>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-2">
            Reach out about community guidelines, skill suggestions, or feedback on the exchange experience.
          </p>
          <div className="mt-8 overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <img
              src="/images.jpg"
              alt="Illustration of two minds exchanging ideas"
              loading="lazy"
              decoding="async"
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-6 shadow-sm md:col-span-7 md:p-8">
          {submitted ? (
            <div className="py-10 text-center">
              <CheckCircle size={40} className="mx-auto text-brand" aria-hidden="true" />
              <h2 className="mt-4 font-display text-3xl text-ink">Message received</h2>
              <p className="mt-2 text-sm text-ink-2">
                Thanks, {name}. Your message was sent to the SkillSwap support team.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="mt-6 inline-flex h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink hover:bg-bg-subtle"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div role="alert" className="rounded-md bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
                  {error}
                </div>
              )}
              <div>
                <label htmlFor="contact-name" className="block text-sm font-medium text-ink">
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-sm font-medium text-ink">
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-ink">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mt-1.5 w-full rounded-md border-[1.5px] border-border-input bg-surface p-4 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center rounded-full bg-brand px-7 text-sm font-medium text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
              >
                {submitting ? 'Sending...' : 'Send message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
