import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, UsersThree } from '@phosphor-icons/react';
import AuthLink from '../components/auth/AuthLink';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';

export default function CommunityPage() {
  usePageMeta(
    'Community | SkillSwap',
    'Connect with learners, teachers, and curious minds sharing real skills through time credits on SkillSwap.',
    { canonicalPath: '/community' },
  );

  const [stats, setStats] = useState(null);
  const [offerings, setOfferings] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/public/stats').catch(() => null),
      apiRequest('/skills/offerings').catch(() => null),
    ]).then(([st, off]) => {
      if (!active) return;
      if (st?.data) setStats(st.data);
      if (off?.data?.skills) setOfferings(off.data.skills.slice(0, 6));
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-bg px-4 py-14 text-ink md:px-6 md:py-20">
      <div className="mx-auto max-w-6xl space-y-12">
        <header className="max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Community</p>
          <h1 className="mt-3 font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.06] tracking-[-0.02em]">
            A Community Where Everyone Has Something to Offer.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-2">
            SkillSwap brings together students, creators, developers, designers, and curious minds
            who believe knowledge grows when shared.
          </p>
        </header>

        {stats && (
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[20px] border border-border bg-surface p-6">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">Active members</dt>
              <dd className="mt-2 font-mono text-3xl font-semibold text-ink">{stats.users}</dd>
            </div>
            <div className="rounded-[20px] border border-border bg-surface p-6">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">Approved skills</dt>
              <dd className="mt-2 font-mono text-3xl font-semibold text-ink">{stats.skills}</dd>
            </div>
            <div className="rounded-[20px] border border-border bg-surface p-6">
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">Completed exchanges</dt>
              <dd className="mt-2 font-mono text-3xl font-semibold text-ink">{stats.sessionsCompleted}</dd>
            </div>
          </dl>
        )}

        <section>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-3xl text-ink">Recently shared skills</h2>
            <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
              <span>Explore all skills</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {offerings.length === 0 ? (
            <div className="mt-5 rounded-[20px] border border-border bg-surface p-8 text-center">
              <UsersThree size={32} className="mx-auto text-brand" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink">No member offerings listed yet.</p>
              <p className="mt-1 text-xs text-ink-2">Share a skill from your profile to appear here.</p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {offerings.map((o) => (
                <article key={o.id} className="rounded-[20px] border border-border bg-surface p-5">
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-ink">
                    {o.category}
                  </span>
                  <h3 className="mt-2 font-display text-xl text-ink">{o.skillName}</h3>
                  <p className="mt-1 text-xs text-ink-2">Shared by {o.teacherName}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-2">{o.description}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-[24px] border border-border bg-surface p-8">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-ink">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Community Guidelines</span>
            </div>
            <h2 className="mt-2 font-display text-3xl text-ink">Built on mutual respect</h2>
            <p className="mt-2 text-sm text-ink-2">
              Honest skill representation, punctual sessions, and respectful communication keep
              every exchange rewarding.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/community-guidelines"
              className="inline-flex h-11 items-center rounded-full border border-border-strong bg-bg px-6 text-sm font-semibold text-ink hover:bg-bg-subtle"
            >
              Read Guidelines
            </Link>
            <AuthLink
              intent="default"
              authedLabel="Explore Skills"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover"
            >
              <span>Join SkillSwap</span>
              <ArrowRight size={16} aria-hidden="true" />
            </AuthLink>
          </div>
        </section>
      </div>
    </div>
  );
}
