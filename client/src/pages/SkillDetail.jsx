import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowsLeftRight, Clock, Star } from '@phosphor-icons/react';
import BookingSheet from '../components/exchange/BookingSheet';
import { apiRequest } from '../lib/api';
import { usePageMeta } from '../lib/usePageMeta';

export default function SkillDetail() {
  const { id } = useParams();
  const [skill, setSkill] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState(null);

  usePageMeta(skill ? `${skill.name} | SkillSwap` : 'Skill | SkillSwap');

  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest(`/skills/${id}`),
      apiRequest(`/skills/${id}/teachers?limit=12`),
    ])
      .then(([skillRes, teachersRes]) => {
        if (!active) return;
        setError('');
        setSkill(skillRes?.data?.skill || null);
        setTeachers(teachersRes?.data?.items || []);
        setNextCursor(teachersRes?.data?.nextCursor || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load this skill.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest(
        `/skills/${id}/teachers?limit=12&cursor=${encodeURIComponent(nextCursor)}`,
      );
      setTeachers((prev) => [...prev, ...(res?.data?.items || [])]);
      setNextCursor(res?.data?.nextCursor || null);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg px-4 py-12 text-ink md:px-6 md:py-16">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-2 hover:text-brand"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Explore
        </Link>

        {loading && (
          <div className="mt-8 space-y-4">
            <div className="h-24 animate-pulse rounded-[20px] border border-border bg-surface" />
            <div className="h-36 animate-pulse rounded-[20px] border border-border bg-surface" />
          </div>
        )}

        {!loading && error && (
          <div className="mt-8 rounded-[20px] border border-border bg-danger-soft p-6 text-sm text-danger">
            {error}
          </div>
        )}

        {!loading && !error && skill && (
          <>
            <header className="mt-6 rounded-[24px] border border-border bg-surface p-7">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
                {skill.category}
              </p>
              <h1 className="mt-2 font-display text-4xl text-ink">{skill.name}</h1>
              <p className="mt-2 text-sm text-ink-2">
                {skill.teacherCount} {skill.teacherCount === 1 ? 'member offers' : 'members offer'} this skill.
              </p>
            </header>

            <section className="mt-8">
              <h2 className="font-display text-2xl text-ink">Available teachers</h2>

              {teachers.length === 0 ? (
                <div className="mt-4 rounded-[20px] border border-border bg-surface p-10 text-center">
                  <p className="text-sm font-medium text-ink">No active teachers found for {skill.name} yet.</p>
                  <p className="mt-1 text-xs text-ink-2">
                    Be the first to teach it or check back as more verified members join.
                  </p>
                  <Link
                    to="/share-skills"
                    className="mt-4 inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-on-brand hover:bg-brand-hover"
                  >
                    Share this skill
                  </Link>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {teachers.map((t) => (
                    <article
                      key={t.userId}
                      className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-6"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-semibold text-ink">{t.name}</h3>
                            {t.headline && <p className="text-sm text-ink-2">{t.headline}</p>}
                          </div>
                          {t.mutual && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink">
                              <ArrowsLeftRight size={13} aria-hidden="true" />
                              Mutual swap
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-2">
                          <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 capitalize text-ink">
                            {t.level}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Star size={14} className="text-brand" aria-hidden="true" />
                            {t.ratingCount > 0 ? `${t.ratingAvg.toFixed(1)} (${t.ratingCount})` : 'New'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={14} aria-hidden="true" />
                            {t.medianResponseMin ? `~${t.medianResponseMin}m reply` : 'Flexible'}
                          </span>
                        </div>

                        {t.note && <p className="mt-3 text-sm leading-relaxed text-ink-2">{t.note}</p>}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTeacher(t)}
                        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
                      >
                        Request exchange
                      </button>
                    </article>
                  ))}
                </div>
              )}

              {nextCursor && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="inline-flex h-11 items-center rounded-full border border-border-strong bg-surface px-6 text-sm font-semibold text-ink hover:bg-bg-subtle disabled:opacity-60"
                  >
                    {loadingMore ? 'Loading...' : 'Load more'}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {selectedTeacher && skill && (
        <BookingSheet
          teacher={selectedTeacher}
          skill={skill}
          onClose={() => setSelectedTeacher(null)}
        />
      )}
    </div>
  );
}
