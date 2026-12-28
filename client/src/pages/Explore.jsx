import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MagnifyingGlass, PlusCircle, WarningCircle } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api';
import SkillOfferingCard from '../components/exchange/SkillOfferingCard';
import { usePageMeta } from '../lib/usePageMeta';
import { useAuthStore } from '../store/authStore';

const CATEGORIES = [
  'Development',
  'Design',
  'Marketing',
  'Business',
  'Photography',
  'Video Editing',
  'Education',
  'Other',
];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Professional'];
const FORMATS = ['Online', 'Offline', 'Both'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Explore() {
  usePageMeta(
    'Explore Skills | SkillSwap',
    'Browse real skills on SkillSwap, find people who teach what you want to learn, and request a credit-based exchange.',
  );

  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);
  const [offerings, setOfferings] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [mySkills, setMySkills] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [profileComplete, setProfileComplete] = useState(true);
  const [filters, setFilters] = useState({
    q: '',
    category: '',
    experienceLevel: '',
    format: '',
    availability: '',
    sort: 'recent',
    page: 1,
  });
  const [pageInfo, setPageInfo] = useState({ total: 0, pages: 0, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(filters.page), limit: '12', sort: filters.sort });
      for (const key of ['q', 'category', 'experienceLevel', 'format', 'availability']) {
        if (filters[key]) params.set(key, filters[key]);
      }

      setLoading(true);
      setError('');
      apiRequest(`/skills/offerings?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          const data = res?.data ?? {};
          setOfferings(data.items ?? []);
          setPageInfo({
            total: data.total ?? 0,
            pages: data.pages ?? 0,
            page: data.page ?? filters.page,
          });
        })
        .catch((err) => {
          if (!active) return;
          setError(err?.message || 'Unable to load community skills right now.');
          setOfferings([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filters, retry]);

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined;
    let active = true;
    Promise.all([
      apiRequest('/skills?limit=50'),
      apiRequest('/users/me/profile'),
      apiRequest('/skills/mine'),
      apiRequest('/exchange-requests/sent?limit=50'),
    ])
      .then(([skillsRes, profileRes, mineRes, requestsRes]) => {
        if (!active) return;
        setCatalog(skillsRes?.data?.items ?? []);
        setProfileComplete(Boolean(profileRes?.data?.profile?.profileComplete));
        setMySkills(mineRes?.data?.skills ?? []);
        setSentRequests(requestsRes?.data?.items ?? []);
      })
      .catch(() => {
        if (active) setCatalog([]);
      });
    return () => {
      active = false;
    };
  }, [authStatus]);

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const filteredCatalog = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    return catalog.filter((skill) => {
      const categoryMatches = !filters.category || skill.category === filters.category;
      const queryMatches =
        !query ||
        skill.name?.toLowerCase().includes(query) ||
        skill.category?.toLowerCase().includes(query);
      return categoryMatches && queryMatches;
    });
  }, [catalog, filters.category, filters.q]);

  const handleSkillClick = (id) => {
    navigate(user ? `/skills/${id}` : '/login');
  };

  const handleRequestCreated = (request) => {
    if (!request) return;
    setSentRequests((current) => [
      request,
      ...current.filter((item) => item.id !== request.id),
    ]);
  };

  return (
    <div className="min-h-screen bg-bg px-4 py-12 text-ink md:px-6 md:py-16">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Explore skills</p>
          <h1 className="mt-2 font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.06] tracking-[-0.02em] text-ink">
            Learn from your community
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-2">
            Discover active skills shared by verified members. Search by skill, category, description, or teacher.
          </p>
        </header>

        {user && !profileComplete && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-brand-soft bg-surface-pink px-5 py-4">
            <div className="flex items-center gap-3">
              <PlusCircle size={22} className="shrink-0 text-brand" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">
                Add the skills you can teach and want to learn so mutual-swap matches can find you.
              </p>
            </div>
            <Link
              to="/share-skills"
              className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-on-brand hover:bg-brand-hover"
            >
              Add your skills
            </Link>
          </div>
        )}

        <section aria-label="Community skill filters" className="mt-8 rounded-[20px] border border-border bg-surface p-4 md:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="relative sm:col-span-2 lg:col-span-1">
              <span className="sr-only">Search skills and teachers</span>
              <MagnifyingGlass
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filters.q}
                onChange={(event) => setFilter('q', event.target.value)}
                placeholder="Search skills, category, teacher..."
                className="h-11 w-full rounded-full border border-border-input bg-bg pr-4 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:shadow-focus focus:outline-none"
              />
            </label>
            <label>
              <span className="sr-only">Filter by category</span>
              <select value={filters.category} onChange={(event) => setFilter('category', event.target.value)} className="h-11 w-full rounded-full border border-border-input bg-bg px-4 text-sm">
                <option value="">All categories</option>
                {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by experience level</span>
              <select value={filters.experienceLevel} onChange={(event) => setFilter('experienceLevel', event.target.value)} className="h-11 w-full rounded-full border border-border-input bg-bg px-4 text-sm">
                <option value="">All experience levels</option>
                {LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by teaching format</span>
              <select value={filters.format} onChange={(event) => setFilter('format', event.target.value)} className="h-11 w-full rounded-full border border-border-input bg-bg px-4 text-sm">
                <option value="">Any format</option>
                {FORMATS.map((format) => <option key={format} value={format}>{format}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by availability</span>
              <select value={filters.availability} onChange={(event) => setFilter('availability', event.target.value)} className="h-11 w-full rounded-full border border-border-input bg-bg px-4 text-sm">
                <option value="">Any day</option>
                {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">Sort skill listings</span>
              <select value={filters.sort} onChange={(event) => setFilter('sort', event.target.value)} className="h-11 w-full rounded-full border border-border-input bg-bg px-4 text-sm">
                <option value="recent">Recently added</option>
                <option value="updated">Recently updated</option>
                <option value="alphabetical">Alphabetical</option>
              </select>
            </label>
          </div>
        </section>

        {loading && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading skills">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-64 animate-pulse rounded-[20px] border border-border bg-surface" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div role="alert" className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-border bg-danger-soft p-5 text-sm text-danger">
            <span className="flex items-center gap-3"><WarningCircle size={20} aria-hidden="true" />{error}</span>
            <button type="button" onClick={() => setRetry((value) => value + 1)} className="rounded-full border border-danger px-4 py-2 font-semibold">
              Retry
            </button>
          </div>
        )}

        {!loading && !error && offerings.length === 0 && (
          <div className="mt-8 rounded-[20px] border border-border bg-surface p-10 text-center">
            <h2 className="font-display text-2xl text-ink">{pageInfo.total ? 'No matching skills' : 'No skills shared yet'}</h2>
            <p className="mt-2 text-sm text-ink-2">
              {pageInfo.total ? 'Try adjusting your search or filters.' : 'Be the first to share a skill with the community.'}
            </p>
            {user && (
              <Link to="/share-skills" className="mt-5 inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-on-brand">
                Share a skill
              </Link>
            )}
          </div>
        )}

        {!loading && !error && offerings.length > 0 && (
          <>
            <div className="mt-7 flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-display text-2xl text-ink">Skills from the community</h2>
              <p className="text-xs text-ink-2">{pageInfo.total} listing{pageInfo.total === 1 ? '' : 's'}</p>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {offerings.map((offering) => (
                <SkillOfferingCard
                  key={offering.id}
                  offering={offering}
                  user={user}
                  mySkills={mySkills}
                  request={sentRequests.find((request) => request.contextSkill?.id === offering.id)}
                  onRequested={handleRequestCreated}
                />
              ))}
            </div>
            {pageInfo.pages > 1 && (
              <nav aria-label="Skill listing pages" className="mt-7 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={filters.page <= 1}
                  onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
                  className="rounded-full border border-border-strong bg-surface px-5 py-2 text-sm font-semibold text-ink disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-ink-2">Page {pageInfo.page} of {pageInfo.pages}</span>
                <button
                  type="button"
                  disabled={filters.page >= pageInfo.pages}
                  onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                  className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-5 py-2 text-sm font-semibold text-ink disabled:opacity-50"
                >
                  Next <ArrowRight size={15} aria-hidden="true" />
                </button>
              </nav>
            )}
          </>
        )}

        {user && filteredCatalog.length > 0 && (
          <section className="mt-14 border-t border-border pt-9">
            <h2 className="font-display text-2xl text-ink">Skill catalog</h2>
            <p className="mt-1 text-sm text-ink-2">Browse the catalog and see verified members offering each skill.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCatalog.map((skill) => (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => handleSkillClick(skill.id)}
                  className="group flex items-center justify-between rounded-[18px] border border-border bg-surface p-4 text-left hover:border-brand"
                >
                  <span>
                    <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-muted">{skill.category}</span>
                    <span className="mt-1 block font-semibold text-ink">{skill.name}</span>
                  </span>
                  <ArrowRight size={17} className="text-ink-muted group-hover:text-brand" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
