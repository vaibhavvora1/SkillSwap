import { Link } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';

export default function NotFound() {
  return (
    <section className="min-h-[calc(100vh-72px)] overflow-hidden bg-bg text-ink">
      <div className="mx-auto grid min-h-[calc(100vh-72px)] max-w-[1200px] items-center px-5 py-16 md:grid-cols-[0.8fr_1.2fr] md:px-8">
        <div className="relative z-10">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-brand-ink">
            404 / Route not found
          </p>
          <h1 className="mt-4 font-display text-[clamp(3.5rem,8vw,7.5rem)] leading-[0.82] tracking-[-0.035em] text-ink">
            Lost in
            <br />
            <em className="text-brand">the exchange?</em>
          </h1>
          <p className="mt-7 max-w-[46ch] text-base leading-relaxed text-ink-2">
            The link may have moved or no longer exists. Continue from a familiar place or find a new skill to explore.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            >
              <ArrowLeft size={16} weight="bold" aria-hidden="true" />
              <span>Back to home</span>
            </Link>
            <Link
              to="/explore"
              className="inline-flex h-11 items-center rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
            >
              Explore skills
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="relative hidden h-[520px] md:block">
          <div className="absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border-strong" />
          <div className="absolute top-1/2 left-1/2 h-52 w-52 -translate-x-[58%] -translate-y-[62%] rounded-full bg-brand-soft mix-blend-multiply" />
          <div className="absolute top-1/2 left-1/2 h-40 w-40 -translate-x-[12%] -translate-y-[12%] rounded-full border-[28px] border-bg-blush bg-transparent" />
          <span className="absolute top-[22%] left-[20%] font-mono text-xs text-brand-ink">SKILLS / 404</span>
          <span className="absolute right-[12%] bottom-[18%] font-display text-5xl italic text-brand">Swap</span>
        </div>
      </div>
    </section>
  );
}
