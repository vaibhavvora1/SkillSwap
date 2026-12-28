import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarBlank, GraduationCap, UserCircle } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function PublicProfile() {
  const { id } = useParams();
  const [result, setResult] = useState({ id: null, profile: null, offerings: [], error: '' });
  const loading = result.id !== id;
  const profile = loading ? null : result.profile;
  const offerings = loading ? [] : result.offerings;
  const error = loading ? '' : result.error;

  usePageMeta(profile ? `${profile.name} | SkillSwap` : 'Community Profile | SkillSwap');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest(`/profiles/${id}`),
      apiRequest(`/skills/offerings?ownerId=${encodeURIComponent(id)}&limit=50`),
    ])
      .then(([profileResponse, offeringsResponse]) => {
        if (!active) return;
        setResult({
          id,
          profile: profileResponse?.data?.profile ?? null,
          offerings: offeringsResponse?.data?.items ?? [],
          error: '',
        });
      })
      .catch((err) => {
        if (!active) return;
        setResult({
          id,
          profile: null,
          offerings: [],
          error: err?.message || 'Unable to load this profile.',
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  return (
    <main className="min-h-screen bg-bg px-4 py-12 text-ink md:px-6 md:py-16">
      <div className="mx-auto max-w-5xl">
        <Link to="/explore" className="inline-flex items-center gap-2 text-sm font-medium text-ink-2 hover:text-brand">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Explore
        </Link>

        {loading && (
          <div className="mt-8 space-y-4" aria-label="Loading profile">
            <div className="h-52 animate-pulse rounded-[24px] border border-border bg-surface" />
            <div className="h-48 animate-pulse rounded-[24px] border border-border bg-surface" />
          </div>
        )}

        {!loading && error && (
          <section role="alert" className="mt-8 rounded-[24px] border border-border bg-danger-soft p-7 text-sm text-danger">
            {error}
            <p className="mt-2 text-xs">This profile may be private or no longer available.</p>
          </section>
        )}

        {!loading && !error && profile && (
          <>
            <header className="mt-7 rounded-[24px] border border-border bg-surface p-6 md:p-9">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover" />
                ) : (
                  <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft font-display text-2xl text-brand-ink">
                    {initials(profile.name)}
                  </span>
                )}
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Community member</p>
                  <h1 className="mt-1 font-display text-3xl text-ink md:text-4xl">{profile.name}</h1>
                  {profile.headline && <p className="mt-2 text-sm text-ink-2">{profile.headline}</p>}
                </div>
              </div>
              {profile.bio && <p className="mt-6 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-ink-2">{profile.bio}</p>}
              {profile.languages?.length > 0 && (
                <p className="mt-4 text-xs text-ink-muted">Languages: {profile.languages.join(', ')}</p>
              )}
            </header>

            <section className="mt-8">
              <div className="flex items-center gap-2">
                <GraduationCap size={21} className="text-brand" aria-hidden="true" />
                <h2 className="font-display text-2xl text-ink">Skills I can teach</h2>
              </div>
              {offerings.length === 0 ? (
                <p className="mt-4 rounded-[20px] border border-border bg-surface p-6 text-sm text-ink-2">
                  No active skill listings are available.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {offerings.map((offering) => (
                    <article key={offering.id} className="rounded-[20px] border border-border bg-surface p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-brand-ink">{offering.category}</span>
                        <span className="text-xs text-ink-2">{offering.preferredFormat}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold text-ink">{offering.skillName}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-2">{offering.description}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-ink-2">
                        <span className="rounded-full border border-border px-2.5 py-1">{offering.experienceLevel}</span>
                        <span className="rounded-full border border-border px-2.5 py-1">{offering.availableDays.join(', ')}</span>
                      </div>
                      <p className="mt-3 text-xs text-ink-2">Hopes to learn: {offering.exchangeWant}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="mt-9">
              <div className="flex items-center gap-2">
                <CalendarBlank size={20} className="text-brand" aria-hidden="true" />
                <h2 className="font-display text-2xl text-ink">Skills I want to learn</h2>
              </div>
              {profile.learningPreferences?.length ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {profile.learningPreferences.map((preference, index) => (
                    <article key={`${preference.skillName}-${index}`} className="rounded-[18px] border border-border bg-surface p-5">
                      <p className="text-xs font-medium uppercase tracking-wide text-brand-ink">{preference.category}</p>
                      <h3 className="mt-1 font-semibold text-ink">{preference.skillName}</h3>
                      {preference.goals && <p className="mt-2 text-sm text-ink-2">{preference.goals}</p>}
                      <p className="mt-3 text-xs text-ink-muted">
                        {preference.currentLevel} · {preference.preferredFormat} · {preference.availableDays.join(', ')}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-[20px] border border-border bg-surface p-6 text-sm text-ink-2">
                  This member has not added learning preferences.
                </p>
              )}
            </section>

            {(profile.offered?.length > 0 || profile.wanted?.length > 0) && (
              <section className="mt-9 rounded-[20px] border border-border bg-surface p-5">
                <div className="flex items-center gap-2">
                  <UserCircle size={20} className="text-brand" aria-hidden="true" />
                  <h2 className="font-display text-xl text-ink">Skill catalog interests</h2>
                </div>
                {profile.offered?.length > 0 && (
                  <p className="mt-3 text-sm text-ink-2">
                    Teaches: {profile.offered.map((skill) => skill.name).filter(Boolean).join(', ')}
                  </p>
                )}
                {profile.wanted?.length > 0 && (
                  <p className="mt-2 text-sm text-ink-2">
                    Wants to learn: {profile.wanted.map((skill) => skill.name).filter(Boolean).join(', ')}
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
