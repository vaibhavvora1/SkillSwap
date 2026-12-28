import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PlusCircle } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';
import HomeReveal from './HomeReveal';

export default function FeaturedSkillsSection() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest('/skills/offerings')
      .then((res) => {
        if (active) setSkills((res?.data?.skills || []).slice(0, 6));
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="featured-skills" className="home-section bg-bg-subtle/60">
      <HomeReveal className="home-container">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <header className="max-w-2xl">
            <p className="home-overline" data-home-reveal>Featured skills</p>
            <h2 className="home-display" data-home-reveal>
              Skills People Love to Share.
            </h2>
          </header>
          <Link to="/explore" className="home-button home-button--secondary" data-home-reveal>
            <span>View All Skills</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-[20px] border border-border bg-surface" />
            ))}
          </div>
        ) : skills.length === 0 ? (
          <div className="mt-8 rounded-[20px] border border-border bg-surface p-8 text-center">
            <p className="text-base font-medium text-ink">No member skill offerings published yet.</p>
            <p className="mt-1 text-sm text-ink-2">
              Be one of the first members to share what you know and inspire the community.
            </p>
            <Link
              to="/share-skills"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover"
            >
              <PlusCircle size={18} aria-hidden="true" />
              <span>Start Sharing Skills</span>
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {skills.map((s) => (
              <article
                key={s.id}
                className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6 transition-colors hover:border-brand"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink">
                      {s.category}
                    </span>
                    <span className="text-xs font-medium text-ink-muted">{s.experienceLevel}</span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl text-ink">{s.skillName}</h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-2">{s.description}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-bg-subtle font-display text-sm font-semibold text-ink">
                      {s.teacherName?.charAt(0)?.toUpperCase() || 'M'}
                    </span>
                    <span className="text-xs font-medium text-ink">{s.teacherName}</span>
                  </div>
                  <Link
                    to="/explore"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    <span>Explore</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </HomeReveal>
    </section>
  );
}
