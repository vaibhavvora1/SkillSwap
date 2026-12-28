import { Link } from 'react-router-dom';
import AuthLink from '../components/auth/AuthLink';
import { INFO_PAGES } from '../data/infoPages';

export default function InfoPage({ pageKey }) {
  const page = INFO_PAGES[pageKey];
  if (!page) return null;

  return (
    <section className="bg-bg px-4 py-16 text-ink md:px-6 md:py-24">
      <div className="mx-auto max-w-[760px]">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
          {page.eyebrow}
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.06] tracking-[-0.02em] text-ink">
          {page.title}
        </h1>
        <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-ink-2 md:text-lg">
          {page.lead}
        </p>

        <div className="mt-10 space-y-6">
          {page.sections.map((section) => (
            <article
              key={section.heading}
              className="rounded-lg border border-border bg-surface p-6 shadow-sm"
            >
              <h2 className="text-lg font-semibold text-ink">{section.heading}</h2>
              <p className="mt-2 text-base leading-relaxed text-ink-2">{section.body}</p>
            </article>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <AuthLink
            intent="default"
            authedLabel="Go to Dashboard"
            className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
          >
            Join SkillSwap
          </AuthLink>
          <Link
            to="/"
            className="inline-flex h-11 items-center rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
          >
            Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}
