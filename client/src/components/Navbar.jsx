// src/components/Navbar.jsx
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { List, X } from '@phosphor-icons/react';
import { prefersReducedMotion } from '../lib/gsap';
import { getLenis } from '../lib/lenis';
import NotificationCenter from './notifications/NotificationCenter';
import { useAuthStore } from '../store/authStore';

// Main navigation items
const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore Skills' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/community', label: 'Community' },
  { to: '/about', label: 'About Us' },
  { to: '/resources', label: 'Resources' },
  { to: '/faq', label: 'FAQ' },
];

// Frosted cream "glass" behind each nav group while it floats over the hero.
const GLASS =
  'border border-[rgba(196,179,150,0.55)] bg-[rgba(245,238,224,0.82)] shadow-sm backdrop-blur-[12px]';
const NO_GLASS = 'border border-transparent';

export default function Navbar() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isAdmin = user?.role === 'admin' || user?.role === 'owner';
  const isHome = pathname === '/';
  const [heroPassed, setHeroPassed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(() => (typeof window !== 'undefined' ? window.scrollY > 12 : false));
  const [openForPath, setOpenForPath] = useState(null);

  const mobileOpen = openForPath === pathname;
  const solid = !isHome || heroPassed || isScrolled;
  const chip = solid || mobileOpen ? NO_GLASS : GLASS;

  // Track scroll position for smooth background, border, and shadow transitions.
  // The navbar remains permanently visible at the top of the viewport at all times.
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  // Floating glass groups over the hero; one solid blurred cream bar once scrolled or past the hero.
  useEffect(() => {
    if (!isHome) {
      setHeroPassed(false);
      return undefined;
    }
    const end = document.getElementById('hero-end');
    if (!end) return undefined;
    const io = new IntersectionObserver(
      ([e]) => setHeroPassed(!e.isIntersecting && e.boundingClientRect.top < 0),
      { rootMargin: '-72px 0px 0px 0px' },
    );
    io.observe(end);
    return () => io.disconnect();
  }, [isHome]);

  const handleLinkClick = (e, to) => {
    setOpenForPath(null);
    if (to.startsWith('/#') && isHome) {
      e.preventDefault();
      const target = document.querySelector(to.slice(1));
      if (target) {
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(target, { offset: -80 });
        else target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
      navigate(to);
    }
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-luxe ${
        solid || mobileOpen
          ? `border-border bg-[rgba(245,238,224,0.92)] backdrop-blur-[14px] ${
              isScrolled || mobileOpen ? 'shadow-sm' : ''
            }`
          : 'border-transparent bg-transparent'
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 md:px-6">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => setOpenForPath(null)}
          aria-label="SkillSwap home"
          className={`inline-flex shrink-0 items-center gap-2.5 rounded-full py-1 pl-1.5 pr-4 outline-none transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500 focus-visible:shadow-focus ${chip}`}
        >
          <img
            src="/logo-mark.png"
            alt=""
            width="42"
            height="42"
            className="h-10 w-10 shrink-0 object-contain md:h-11 md:w-11"
          />
          {/* Instrument Serif only has weight 400: no font-bold, or the browser fakes it and smudges the letters */}
          <span className="font-display text-[1.75rem] leading-none tracking-[-0.01em] text-ink md:text-[2rem]">
            SkillSwap
          </span>
        </Link>

        {/* Desktop links: from 1280px up, smaller screens use the menu button */}
        <ul
          className={`hidden items-center gap-1 rounded-full px-2 py-1 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500 xl:flex ${chip}`}
        >
          {LINKS.map((l) => {
            const isHashLink = l.to.startsWith('/#');
            const active = isHashLink ? isHome && hash === l.to.slice(1) : pathname === l.to && !hash;
            return (
              <li key={l.to}>
                <Link
                  to={l.to}
                  onClick={(e) => handleLinkClick(e, l.to)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold tracking-[-0.01em] transition-colors after:absolute after:inset-x-3 after:bottom-0.5 after:h-[2px] after:origin-left after:bg-brand after:transition-transform after:duration-300 after:ease-luxe focus-visible:shadow-focus focus-visible:outline-none motion-reduce:after:transition-none ${
                    active
                      ? 'text-brand after:scale-x-100'
                      : 'text-ink after:scale-x-0 hover:text-brand hover:after:scale-x-100 focus-visible:after:scale-x-100'
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Auth actions + menu button */}
        <div className="flex shrink-0 items-center gap-3">
          <div
            className={`hidden items-center gap-1 rounded-full p-1 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500 sm:flex ${chip}`}
          >
            {isAdmin && (
              <Link
                to="/admin"
                className="whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold text-brand transition-colors hover:bg-brand-soft focus-visible:shadow-focus focus-visible:outline-none"
              >
                Admin
              </Link>
            )}
            {user ? (
              <>
                <Link
                  to="/exchange-requests"
                  className="whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold text-ink transition-colors hover:text-brand focus-visible:shadow-focus focus-visible:outline-none"
                >
                  Exchanges
                </Link>
                <Link
                  to="/messages"
                  className="whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold text-ink transition-colors hover:text-brand focus-visible:shadow-focus focus-visible:outline-none"
                >
                  Messages
                </Link>
                <Link
                  to="/dashboard"
                  className="whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold text-ink transition-colors hover:text-brand focus-visible:shadow-focus focus-visible:outline-none"
                >
                  {user.name?.split(' ')[0] || 'Account'}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  className="inline-flex h-10 items-center whitespace-nowrap rounded-full border border-border-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold text-ink transition-colors hover:text-brand focus-visible:shadow-focus focus-visible:outline-none"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                >
                  Join SkillSwap
                </Link>
              </>
            )}
          </div>

          <NotificationCenter />

          <button
            type="button"
            onClick={() => setOpenForPath(mobileOpen ? null : pathname)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-surface text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none xl:hidden"
          >
            {mobileOpen ? <X size={20} weight="bold" aria-hidden="true" /> : <List size={20} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {/* Menu drawer (below 1280px) */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-border bg-[rgba(245,238,224,0.98)] px-4 py-5 shadow-md backdrop-blur-[14px] xl:hidden">
          <ul className="flex flex-col gap-2">
            {LINKS.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  onClick={(e) => handleLinkClick(e, l.to)}
                  className="block rounded-md px-3 py-2.5 text-base font-bold text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                >
                  {l.label}
                </Link>
              </li>
            ))}
            {isAdmin && (
              <li>
                <Link
                  to="/admin"
                  onClick={() => setOpenForPath(null)}
                  className="block rounded-md px-3 py-2.5 text-base font-bold text-brand hover:bg-brand-soft focus-visible:shadow-focus focus-visible:outline-none"
                >
                  Admin
                </Link>
              </li>
            )}
            {user && (
              <>
                <li>
                  <Link
                    to="/exchange-requests"
                    onClick={() => setOpenForPath(null)}
                    className="block rounded-md px-3 py-2.5 text-base font-bold text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    Exchanges
                  </Link>
                </li>
                <li>
                  <Link
                    to="/messages"
                    onClick={() => setOpenForPath(null)}
                    className="block rounded-md px-3 py-2.5 text-base font-bold text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    Messages
                  </Link>
                </li>
              </>
            )}
            <li className="mt-2 grid grid-cols-2 gap-3 border-t border-border pt-4">
              {user ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setOpenForPath(null)}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong bg-surface px-4 text-sm font-bold text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setOpenForPath(null);
                      await logout();
                      navigate('/');
                    }}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setOpenForPath(null)}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong bg-surface px-4 text-sm font-bold text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    Log In
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setOpenForPath(null)}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
