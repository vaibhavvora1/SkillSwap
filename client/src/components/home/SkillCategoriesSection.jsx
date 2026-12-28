import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Camera,
  ChartLineUp,
  ChatCircleDots,
  Code,
  FilmStrip,
  Layout,
  Megaphone,
  MusicNotes,
  PaintBrush,
  PenNib,
  Sparkle,
  TerminalWindow,
  Translate,
} from '@phosphor-icons/react';
import { POPULAR_CATEGORIES } from '../../data/homeContent';
import HomeReveal from './HomeReveal';

const ICONS = {
  Code,
  TerminalWindow,
  Layout,
  PaintBrush,
  Camera,
  FilmStrip,
  Megaphone,
  PenNib,
  Translate,
  ChatCircleDots,
  Briefcase,
  MusicNotes,
  Sparkle,
  ChartLineUp,
};

export default function SkillCategoriesSection() {
  return (
    <section id="categories" className="bg-bg-blush px-4 py-16 text-ink md:px-6 md:py-24">
      <HomeReveal className="mx-auto max-w-[1200px]">
        <header className="flex flex-col justify-between gap-6 md:flex-row md:items-end" data-home-reveal>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
              Popular skill categories
            </p>
            <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.06] tracking-[-0.02em] text-ink">
              Skills across craft, code, and <em className="italic text-brand">communication.</em>
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
          >
            <span>Browse all skills</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {POPULAR_CATEGORIES.map((cat) => {
            const Icon = ICONS[cat.icon] || Sparkle;
            return (
              <Link
                key={cat.name}
                to="/explore"
                data-home-reveal
                className="group flex flex-col rounded-[20px] border border-border bg-surface p-5 shadow-sm transition duration-[250ms] ease-luxe hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md focus-visible:shadow-focus focus-visible:outline-none motion-reduce:transition-none"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                  <Icon size={20} weight="regular" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink group-hover:text-brand">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{cat.description}</p>
              </Link>
            );
          })}
        </div>
      </HomeReveal>
    </section>
  );
}
