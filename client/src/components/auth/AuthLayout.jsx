import { useRef } from 'react';
import { ArrowsLeftRight, Coins, UsersThree } from '@phosphor-icons/react';
import { gsap, useGSAP } from '../../lib/gsap';
import { DIST, DUR, EASE } from '../../lib/motion';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';

const BENEFITS = [
  { icon: Coins, text: 'Free to start with 3 credit hours' },
  { icon: UsersThree, text: 'Learn from real people' },
  { icon: ArrowsLeftRight, text: 'Teach to earn more hours' },
];

export default function AuthLayout({ children }) {
  const root = useRef(null);
  const reducedMotion = useReducedMotionPreference();

  useGSAP(
    () => {
      if (reducedMotion || !root.current) return;
      const targets = root.current.querySelectorAll('[data-auth-enter]');
      gsap.from(targets, {
        y: DIST.md,
        opacity: 0,
        duration: DUR.base,
        ease: EASE.out,
        stagger: 0.06,
        clearProps: 'transform,opacity',
      });
    },
    { scope: root, dependencies: [reducedMotion] },
  );

  return (
    <section ref={root} className="min-h-[calc(100vh-72px)] bg-bg text-ink lg:grid lg:grid-cols-12">
      {/* Desktop left brand panel */}
      <aside className="hidden bg-bg-blush px-8 py-16 lg:col-span-5 lg:flex lg:flex-col lg:justify-center lg:px-12 xl:px-16">
        <div data-auth-enter className="mx-auto w-full max-w-[400px]">
          <img
            src="/logo-mark.png"
            alt="SkillSwap"
            width="52"
            height="52"
            className="h-13 w-13 object-contain"
          />
          <h2 className="mt-8 font-display text-[clamp(2.5rem,3.6vw,3.5rem)] leading-[1.06] tracking-[-0.02em] text-ink">
            Teach an hour, <em className="italic text-brand">learn an hour.</em>
          </h2>
          <ul className="mt-8 space-y-4">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-base text-ink-2">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand shadow-sm">
                  <Icon size={18} weight="regular" aria-hidden="true" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Right column / mobile single column */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-6 md:py-16 lg:col-span-7 lg:px-12">
        {/* Mobile compact header */}
        <div data-auth-enter className="mb-6 flex items-center gap-3 lg:hidden">
          <img
            src="/logo-mark.png"
            alt=""
            width="36"
            height="36"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <p className="font-display text-2xl leading-tight tracking-[-0.01em] text-ink">
            Teach an hour, <em className="italic text-brand">learn an hour.</em>
          </p>
        </div>

        <div
          data-auth-enter
          className="w-full max-w-[440px] rounded-xl border border-border bg-surface p-6 shadow-md sm:p-8"
        >
          {children}
        </div>
      </div>
    </section>
  );
}
