import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CaretDown } from '@phosphor-icons/react';
import { HOME_FAQS } from '../../data/homeContent';
import HomeReveal from './HomeReveal';

export default function HomeFaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faq" className="bg-bg-blush px-4 py-16 text-ink md:px-6 md:py-24">
      <HomeReveal className="mx-auto max-w-[900px]">
        <header className="text-center" data-home-reveal>
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            Frequently asked questions
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] tracking-[-0.02em] text-ink">
            Honest answers before you <em className="italic text-brand">start.</em>
          </h2>
          <p className="mx-auto mt-3 max-w-[54ch] text-base leading-relaxed text-ink-2">
            Everything you need to know about time credits, teaching, learning, and safety.
          </p>
        </header>

        <div className="mt-10 divide-y divide-border rounded-[20px] border border-border bg-surface shadow-sm" data-home-reveal>
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `home-faq-panel-${idx}`;
            const btnId = `home-faq-btn-${idx}`;
            return (
              <div key={item.q}>
                <h3>
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-base font-semibold text-ink transition-colors hover:bg-surface-hover focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    <span>{item.q}</span>
                    <CaretDown
                      size={18}
                      aria-hidden="true"
                      className={`shrink-0 text-ink-muted transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-brand' : ''
                      }`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className="px-6 pb-5 text-sm leading-relaxed text-ink-2"
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center" data-home-reveal>
          <Link
            to="/faq"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
          >
            <span>View full FAQ by topic</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </HomeReveal>
    </section>
  );
}
