import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenText } from '@phosphor-icons/react';
import { usePageMeta } from '../lib/usePageMeta';

const RESOURCE_CATEGORIES = [
  'All',
  'Learning & Development',
  'Technology & Programming',
  'Design & Creativity',
  'Digital Marketing',
  'Career Growth',
  'Entrepreneurship',
  'AI & Emerging Technologies',
  'Personal Development',
];

const ARTICLES = [];

export default function ResourcesPage() {
  usePageMeta(
    'Resources & Blog | SkillSwap',
    'Guides, learning frameworks, and peer-to-peer teaching insights from the SkillSwap community.',
    { canonicalPath: '/resources' },
  );

  const [category, setCategory] = useState('All');
  const filtered =
    category === 'All' ? ARTICLES : ARTICLES.filter((article) => article.category === category);

  return (
    <div className="min-h-screen bg-bg px-4 py-14 text-ink md:px-6 md:py-20">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Resources</p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.06] tracking-[-0.02em]">
            Guides for Better Learning & Teaching
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-2">
            Practical resources to help you structure a 60-minute swap, mentor effectively, and
            grow your skills alongside peers.
          </p>
        </header>

        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Resource categories">
          {RESOURCE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface text-ink-2 hover:bg-bg-subtle hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-[24px] border border-border bg-surface p-10 text-center">
            <BookOpenText size={36} className="mx-auto text-brand" aria-hidden="true" />
            <h2 className="mt-4 font-display text-2xl text-ink">
              Editorial articles are on the way
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-2">
              We only publish real community guides—no placeholder posts. In the meantime, explore
              how exchanges work or browse live skills.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/how-it-works"
                className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover"
              >
                How SkillSwap Works
              </Link>
              <Link
                to="/explore"
                className="inline-flex h-11 items-center rounded-full border border-border-strong bg-bg px-6 text-sm font-semibold text-ink hover:bg-bg-subtle"
              >
                Explore Skills
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((article) => (
              <article key={article.slug} className="rounded-[20px] border border-border bg-surface p-6">
                <span className="text-xs font-semibold text-brand-ink">{article.category}</span>
                <h2 className="mt-2 font-display text-2xl text-ink">{article.title}</h2>
                <p className="mt-2 text-sm text-ink-2">{article.description}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
