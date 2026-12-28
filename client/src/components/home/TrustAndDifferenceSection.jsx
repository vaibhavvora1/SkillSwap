import { Link } from 'react-router-dom';
import { ArrowsLeftRight, ShieldCheck, UsersThree } from '@phosphor-icons/react';
import HomeReveal from './HomeReveal';

const DIFFERENCES = [
  'Two-way learning where every member can teach and learn.',
  'People-focused connections rather than passive video playlists.',
  'Flexible 30, 60, or 90 minute collaborative sessions.',
  'Practical, hands-on knowledge sharing.',
  'Community collaboration built around mutual growth.',
];

const TRUST_PILLARS = [
  'Verified email accounts and transparent skill profiles',
  'Respectful communication backed by our Community Guidelines',
  'Escrow-protected time credits released only after confirmation',
  'Built-in blocking, session disputes, and moderation reporting',
];

export default function TrustAndDifferenceSection() {
  return (
    <section className="home-section bg-bg">
      <HomeReveal className="home-container grid gap-8 lg:grid-cols-2">
        <article className="rounded-[24px] border border-border bg-surface p-7 md:p-9">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
            <ArrowsLeftRight size={22} aria-hidden="true" />
          </div>
          <p className="mt-4 home-overline">What makes us different</p>
          <h2 className="mt-2 font-display text-3xl text-ink md:text-4xl">
            Not Another Online Learning Platform.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            Traditional courses talk at you. SkillSwap connects real people for live, two-way
            knowledge exchange powered by time credits instead of tuition fees.
          </p>
          <ul className="mt-5 space-y-2.5">
            {DIFFERENCES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                <UsersThree size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-[24px] border border-border bg-surface p-7 md:p-9">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-credit-soft text-credit-ink">
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <p className="mt-4 home-overline">Trust & Safety</p>
          <h2 className="mt-2 font-display text-3xl text-ink md:text-4xl">
            Growing Together Starts With Trust.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            Every exchange is designed around safety, privacy protection, and clear expectations
            between learners and teachers.
          </p>
          <ul className="mt-5 space-y-2.5">
            {TRUST_PILLARS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-credit" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/community-guidelines" className="text-xs font-semibold text-brand hover:underline">
              Read Community Guidelines
            </Link>
            <Link to="/safety" className="text-xs font-semibold text-ink-2 hover:text-brand hover:underline">
              Safety & Privacy
            </Link>
          </div>
        </article>
      </HomeReveal>
    </section>
  );
}
