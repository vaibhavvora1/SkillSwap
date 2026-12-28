import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Lifebuoy, Question, ShieldCheck, Wrench } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';

const ISSUE_CATEGORIES = [
  'Account Issues',
  'Skill Submission',
  'Finding a Learning Partner',
  'Scheduling Problems',
  'Technical Issues',
  'Report a User',
  'General Inquiry',
  'Other',
];

const SUPPORT_CARDS = [
  { icon: Lifebuoy, title: 'Account Assistance', body: 'Help with verification, login access, or profile updates.', to: '/help' },
  { icon: Wrench, title: 'Technical Support', body: 'Report bugs, scheduling glitches, or unexpected errors.', to: '#support-form' },
  { icon: ShieldCheck, title: 'Community Guidelines', body: 'Standards for respectful, safe peer-to-peer exchanges.', to: '/community-guidelines' },
  { icon: Question, title: 'Frequently Asked Questions', body: 'Quick answers about credits, sessions, and availability.', to: '/faq' },
];

export default function SupportPage() {
  usePageMeta(
    'Support | SkillSwap',
    'Get help with your SkillSwap account, skill submissions, scheduling, or safety concerns.',
  );

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim() || subject.trim().length < 3 || message.trim().length < 10) {
      setError('Please complete all fields (message must be at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/support', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), category, subject: subject.trim(), message: message.trim() },
      });
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Unable to send message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-bg px-4 py-16 text-ink md:px-6 md:py-24">
      <div className="mx-auto max-w-[1200px]">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Support</p>
        <h1 className="mt-3 font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[1.05] tracking-[-0.02em] text-ink">
          We&apos;re Here to <em className="italic text-brand">Help.</em>
        </h1>
        <p className="mt-3 max-w-[58ch] text-base leading-relaxed text-ink-2">
          Have a question, facing an issue, or need assistance? Our support team is here to help you.
        </p>

        {/* Support info cards */}
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SUPPORT_CARDS.map(({ icon: Icon, title, body, to }) => (
            <Link
              key={title}
              to={to}
              className="rounded-[20px] border border-border bg-surface p-5 shadow-sm transition hover:border-border-strong hover:shadow-md focus-visible:shadow-focus focus-visible:outline-none"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                <Icon size={20} aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-ink">{title}</h2>
              <p className="mt-1 text-sm text-ink-2">{body}</p>
            </Link>
          ))}
        </div>

        {/* Contact Support Form */}
        <div id="support-form" className="mt-12 rounded-[28px] border border-border bg-surface p-6 shadow-md md:p-10">
          <h2 className="font-display text-3xl text-ink">Contact Support</h2>
          <p className="mt-1 text-sm text-ink-2">Send us a message and we will review it promptly.</p>

          {submitted ? (
            <div className="mt-8 rounded-lg border border-border bg-bg-subtle p-8 text-center">
              <CheckCircle size={40} className="mx-auto text-brand" aria-hidden="true" />
              <h3 className="mt-3 font-display text-2xl text-ink">Message received</h3>
              <p className="mt-1 text-sm text-ink-2">
                Thank you, {name}. Your support request has been saved.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setSubject('');
                  setMessage('');
                }}
                className="mt-5 inline-flex h-10 items-center rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink hover:bg-bg"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div role="alert" className="rounded-md bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
                  {error}
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="sup-name" className="block text-sm font-medium text-ink">Full Name</label>
                  <input
                    id="sup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="sup-email" className="block text-sm font-medium text-ink">Email Address</label>
                  <input
                    id="sup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="sup-cat" className="block text-sm font-medium text-ink">Issue Category</label>
                  <select
                    id="sup-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-3 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                  >
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sup-subject" className="block text-sm font-medium text-ink">Subject</label>
                  <input
                    id="sup-subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-sm text-ink focus:border-brand focus:shadow-focus focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sup-msg" className="block text-sm font-medium text-ink">Message</label>
                <textarea
                  id="sup-msg"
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
                className="inline-flex h-11 items-center rounded-full bg-brand px-7 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
