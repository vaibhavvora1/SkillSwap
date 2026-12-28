import { ArrowRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import HomeReveal from './HomeReveal';

export default function TeachAndLearnBands() {
  return (
    <section className="bg-bg-blue px-4 py-16 text-ink md:px-6 md:py-24">
      <HomeReveal className="mx-auto grid max-w-[1200px] gap-6 md:grid-cols-2">
        {/* Teach Something You Love */}
        <article
          data-home-reveal
          className="flex flex-col justify-between rounded-[28px] border border-border bg-surface p-8 shadow-sm md:p-10"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
              Teach something you love
            </p>
            <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] tracking-[-0.02em] text-ink">
              You Don&apos;t Need to Know Everything to Teach Something.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-2">
              You already have skills that someone else wants to learn. Share your
              experience, help someone grow, and become part of a community that values
              knowledge.
            </p>
          </div>
          <div className="mt-8">
            <Link
              to="/become-a-mentor"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            >
              <span>Become a Skill Sharer</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Learn Something New */}
        <article
          data-home-reveal
          className="flex flex-col justify-between rounded-[28px] border border-brand-soft bg-surface-pink p-8 shadow-sm md:p-10"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
              Learn something new
            </p>
            <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] tracking-[-0.02em] text-ink">
              Your Next Skill Is Just One Connection Away.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-2">
              From technology and creativity to communication and personal development,
              discover people who can help you explore something new.
            </p>
          </div>
          <div className="mt-8">
            <Link
              to="/explore"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border-strong bg-surface px-6 text-sm font-semibold text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
            >
              <span>Discover Skills</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </article>
      </HomeReveal>
    </section>
  );
}
