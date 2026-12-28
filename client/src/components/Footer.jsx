// src/components/Footer.jsx
import { ArrowUp, EnvelopeSimple, GithubLogo, InstagramLogo, LinkedinLogo, XLogo, YoutubeLogo } from '@phosphor-icons/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getLenis } from '../lib/lenis';
import { useReducedMotionPreference } from '../lib/useReducedMotionPreference';
import { useAuthStore } from '../store/authStore';
import { RevealGroup } from './motion/RevealGroup';

const BRAND_NAME = 'SkillSwap';

const SOCIALS = [
  { label: 'Instagram', href: import.meta.env.VITE_INSTAGRAM_URL, Icon: InstagramLogo },
  { label: 'LinkedIn', href: import.meta.env.VITE_LINKEDIN_URL, Icon: LinkedinLogo },
  { label: 'X', href: import.meta.env.VITE_X_URL, Icon: XLogo },
  { label: 'YouTube', href: import.meta.env.VITE_YOUTUBE_URL, Icon: YoutubeLogo },
  { label: 'GitHub', href: import.meta.env.VITE_GITHUB_URL, Icon: GithubLogo },
].filter((item) => Boolean(item.href));

const SECTIONS = [
  {
    title: 'Explore',
    links: [
      { to: '/explore', label: 'Explore Skills' },
      { to: '/explore', label: 'Popular Categories' },
      { to: '/share-skills', label: 'Share Your Skills' },
      { to: '/dashboard', label: 'My Dashboard', authOnly: true },
    ],
  },
  {
    title: 'Community',
    links: [
      { to: '/how-it-works', label: 'How It Works' },
      { to: '/community', label: 'Community' },
      { to: '/become-a-mentor', label: 'Become a Teacher' },
      { to: '/signup', label: 'Join SkillSwap', guestOnly: true },
    ],
  },
  {
    title: 'Resources',
    links: [
      { to: '/resources', label: 'Blog' },
      { to: '/resources', label: 'Learning Resources' },
      { to: '/faq', label: 'FAQs' },
      { to: '/help', label: 'Help Center' },
    ],
  },
  {
    title: 'Company',
    links: [
      { to: '/about', label: 'About Us' },
      { to: '/contact', label: 'Contact Us' },
      { to: '/support', label: 'Support' },
      { to: '/community-guidelines', label: 'Community Guidelines' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { to: '/privacy', label: 'Privacy Policy' },
      { to: '/terms', label: 'Terms & Conditions' },
      { to: '/cookies', label: 'Cookie Policy' },
      { to: '/safety', label: 'Safety & Trust' },
    ],
  },
];

const linkClass =
  'group relative inline-block py-1 text-base font-semibold text-[#E8DCC8] transition-colors duration-200 hover:text-[#F4D9D2] focus-visible:text-[#F4D9D2] focus-visible:outline-none';

export default function Footer() {
  const reducedMotion = useReducedMotionPreference();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const status = useAuthStore((s) => s.status);
  const isAuthed = status === 'authenticated';

  const handleClick = (e, to) => {
    if (to && to.startsWith('/#') && pathname === '/') {
      e.preventDefault();
      const target = document.querySelector(to.slice(1));
      if (target) {
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(target, { offset: -72, immediate: reducedMotion });
        else target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      navigate(to);
    }
  };

  const scrollToTop = () => {
    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(0, { immediate: reducedMotion });
    } else {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <footer className="relative overflow-hidden bg-[#1E1A17] text-[#E8DCC8]">
      {/* Subtle gold accent line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#1E1A17] via-[#B8893B] to-[#1E1A17]" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <RevealGroup className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Brand Column */}
          <div data-reveal className="lg:col-span-4">
            <Link
              to="/"
              className="inline-flex items-center gap-3 rounded-md focus-visible:outline-none"
            >
              <img src="/logo-mark.png" alt="" width="40" height="40" className="h-10 w-10 rounded-lg object-contain" />
              <span className="font-display text-3xl text-[#FFFAF0]">{BRAND_NAME}</span>
            </Link>
            <p className="mt-3 text-sm font-semibold uppercase tracking-[0.12em] text-[#B8893B]">
              Share Skills. Grow Together.
            </p>
            <p className="mt-4 max-w-[38ch] text-sm leading-relaxed text-[#E8DCC8]/80">
              SkillSwap is a community-driven platform that connects people who want to learn with people
              who are willing to teach. Share your knowledge, discover new opportunities, and grow together
              through meaningful skill exchanges.
            </p>

            {/* Support CTA */}
            <div className="mt-6">
              <Link
                to="/support"
                className="inline-flex items-center gap-2 rounded-full border border-[#B8893B]/50 bg-[#2A241F] px-4 py-2 text-xs font-semibold text-[#F4D9D2] transition-colors hover:border-[#B8893B] hover:bg-[#342C26]"
              >
                <EnvelopeSimple size={16} className="text-[#B8893B]" aria-hidden="true" />
                <span>Reach our Support Team</span>
              </Link>
            </div>

            {SOCIALS.length > 0 && (
              <ul className="mt-6 flex flex-wrap items-center gap-3" aria-label="Social links">
                {SOCIALS.map(({ label, href, Icon }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${label} (opens in a new tab)`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DCC8]/20 bg-[#2A241F] text-[#E8DCC8] transition-all duration-200 hover:scale-105 hover:border-[#B8893B] hover:text-[#B8893B]"
                    >
                      <Icon size={20} weight="regular" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 5 Navigation Columns */}
          <nav aria-label="Footer" data-reveal className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:col-span-8 lg:grid-cols-5">
            {SECTIONS.map((section) => {
              const visibleLinks = section.links.filter((item) => {
                if (item.authOnly && !isAuthed) return false;
                if (item.guestOnly && isAuthed) return false;
                return true;
              });
              return (
                <div key={section.title}>
                  <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#B8893B]">
                    {section.title}
                  </h2>
                  <ul className="mt-4 space-y-2.5">
                    {visibleLinks.map((item) => (
                      <li key={`${item.to}-${item.label}`}>
                        <Link
                          to={item.to}
                          onClick={(e) => handleClick(e, item.to)}
                          className={linkClass}
                        >
                          <span>{item.label}</span>
                          <span
                            aria-hidden="true"
                            className="block h-[1.5px] w-0 bg-[#B8893B] transition-all duration-200 group-hover:w-full"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </nav>
        </RevealGroup>

        <div className="mt-14 flex flex-col gap-4 border-t border-[#E8DCC8]/15 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#E8DCC8]/75">
            <span>© 2026 SkillSwap. All Rights Reserved.</span>
            <Link to="/privacy" className="hover:text-[#F4D9D2]">Privacy</Link>
            <Link to="/terms" className="hover:text-[#F4D9D2]">Terms</Link>
            <Link to="/cookies" className="hover:text-[#F4D9D2]">Cookies</Link>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-[#F4D9D2]/85">
              Made for learners, powered by community.
            </span>
            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E8DCC8]/25 bg-[#2A241F] px-4 text-xs font-semibold text-[#E8DCC8] transition-colors hover:border-[#B8893B] hover:text-[#B8893B]"
            >
              <ArrowUp size={14} weight="bold" aria-hidden="true" />
              <span>Top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
