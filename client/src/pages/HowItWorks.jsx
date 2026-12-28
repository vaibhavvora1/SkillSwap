import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import AuthLink from '../components/auth/AuthLink';
import { EXCHANGE_STEPS } from '../data/homeContent';
import { RevealGroup } from '../components/motion/RevealGroup';
import { usePageMeta } from '../lib/usePageMeta';

export default function HowItWorks() {
  usePageMeta(
    'How It Works | SkillSwap',
    'See how SkillSwap works in four steps: create your profile, discover skills, connect and exchange time credits, and grow together.',
  );

  return (
    <div className="bg-bg text-ink">
      <section className="px-4 py-16 md:px-6 md:py-24">
        <RevealGroup className="mx-auto max-w-[1200px]">
          <p data-reveal className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            How SkillSwap works
          </p>
          <h1
            data-reveal
            className="mt-3 max-w-[18ch] font-display text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.04] tracking-[-0.02em] text-ink"
          >
            Share an hour, <em className="italic text-brand">earn</em> an hour.
          </h1>
          <p data-reveal className="mt-4 max-w-[58ch] text-lg leading-relaxed text-ink-2">
            SkillSwap replaces fees with time credits. One minute taught equals one credit
            minute you can spend learning any skill in the community.
          </p>

          <div className="mt-14 border-y border-border">
            {EXCHANGE_STEPS.map((step, index) => (
              <article
                key={step.number}
                data-reveal
                className="grid gap-6 border-b border-border py-8 last:border-b-0 md:grid-cols-[0.18fr_0.82fr] md:items-center"
              >
                <div className="flex items-baseline gap-3 md:block">
                  <span className="font-mono text-sm font-semibold text-brand-ink">{step.number}</span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">Step</span>
                </div>
                <div className={`grid gap-6 md:grid-cols-[0.8fr_1fr] md:items-center ${index % 2 ? 'md:[&>*:first-child]:order-2' : ''}`}>
                  <div>
                    <h2 className="font-display text-[clamp(2rem,4vw,3.25rem)] leading-none text-ink">{step.title}</h2>
                    <p className="mt-3 max-w-[52ch] text-base leading-relaxed text-ink-2">{step.description}</p>
                  </div>
                  <figure className="overflow-hidden rounded-[24px] bg-bg-subtle">
                    <img
                      src={step.image.src}
                      alt={step.image.alt}
                      width={step.image.width}
                      height={step.image.height}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[16/10] h-full w-full object-cover"
                    />
                  </figure>
                </div>
              </article>
            ))}
          </div>

          <div data-reveal className="mt-12 flex flex-wrap gap-3">
            <AuthLink
              intent="default"
              authedLabel="Go to Dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            >
              <span>Create your account</span>
              <ArrowRight size={16} aria-hidden="true" />
            </AuthLink>
            <Link
              to="/explore"
              className="inline-flex h-11 items-center rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
            >
              Explore skills
            </Link>
          </div>
        </RevealGroup>
      </section>
    </div>
  );
}
