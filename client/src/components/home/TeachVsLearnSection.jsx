import { ArrowRight, BookOpenText, ChalkboardTeacher } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import HomeReveal from './HomeReveal';

const CAN_TEACH = [
  'React Development',
  'Video Editing',
  'Graphic Design',
  'Photography',
  'Python Programming',
];

const WANT_TO_LEARN = [
  'UI/UX Design',
  'Public Speaking',
  'Digital Marketing',
  'Business Skills',
  'Animation',
];

export default function TeachVsLearnSection() {
  return (
    <section className="bg-bg px-4 py-16 text-ink md:px-6 md:py-24">
      <HomeReveal className="mx-auto max-w-[1200px]">
        <header className="mx-auto max-w-[44rem] text-center" data-home-reveal>
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            Two-way skill exchange
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.06] tracking-[-0.02em] text-ink">
            Your Knowledge Is Someone Else&apos;s <em className="italic text-brand">Opportunity.</em>
          </h2>
        </header>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <article
            data-home-reveal
            className="rounded-[28px] border border-border bg-surface p-8 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                <ChalkboardTeacher size={20} aria-hidden="true" />
              </span>
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-ink">
                I can teach
              </h3>
            </div>
            <ul className="mt-6 space-y-3">
              {CAN_TEACH.map((item) => (
                <li
                  key={item}
                  className="flex items-center justify-between rounded-md border border-border bg-bg-subtle/50 px-4 py-3 text-sm font-medium text-ink"
                >
                  <span>{item}</span>
                  <span className="font-mono text-xs text-credit-ink">+1 h credit</span>
                </li>
              ))}
            </ul>
          </article>

          <article
            data-home-reveal
            className="rounded-[28px] border border-brand-soft bg-surface-pink p-8 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface text-brand">
                <BookOpenText size={20} aria-hidden="true" />
              </span>
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-ink">
                I want to learn
              </h3>
            </div>
            <ul className="mt-6 space-y-3">
              {WANT_TO_LEARN.map((item) => (
                <li
                  key={item}
                  className="flex items-center justify-between rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-ink"
                >
                  <span>{item}</span>
                  <span className="font-mono text-xs text-ink-muted">1 h credit</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        <div className="mt-8 text-center" data-home-reveal>
          <Link
            to="/share-skills"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
          >
            <span>Start Your Skill Exchange</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </HomeReveal>
    </section>
  );
}
