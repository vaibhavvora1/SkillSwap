// src/components/hero/HeroScroll.jsx
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLink from '../auth/AuthLink';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import { DUR, EASE, STAGGER, HERO } from '../../lib/motion';
import frames from '../../config/frames.json';
import { CAPTIONS } from './captions';
import { preloadFrames } from './preloadFrames';
import { drawFrame } from './drawFrame';

const pickSet = () => (window.matchMedia('(max-width: 767px)').matches ? frames.sm : frames.lg);

const captionClass =
  'font-sans font-extrabold leading-[0.98] tracking-[-0.03em]';

function Caption({ c, innerRef, staticMode = false }) {
  const isFinal = Boolean(c.cta?.primary);
  const textColor = staticMode ? 'text-ink' : 'text-on-brand [text-shadow:0_2px_18px_rgba(28,21,18,0.68)]';
  const emColor = staticMode ? 'text-brand' : 'text-brand-soft';

  if (staticMode) {
    return (
      <div>
        <p className={`${captionClass} ${textColor} max-w-[15ch] text-[clamp(2rem,5vw,4rem)]`}>
          {c.text} <em className={`font-display font-normal italic ${emColor}`}>{c.em}</em>
        </p>
        {c.cta &&
          (c.cta.href === '/signup' ? (
            <AuthLink
              intent="default"
              authedLabel="Go to Dashboard"
              className={`mt-5 inline-flex items-center rounded-full bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none ${
                isFinal ? 'h-12 px-8 text-base shadow-md' : 'h-11 px-6 text-sm'
              }`}
            >
              {c.cta.label}
            </AuthLink>
          ) : (
            <Link
              to={c.cta.href}
              className={`mt-5 inline-flex items-center rounded-full bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none ${
                isFinal ? 'h-12 px-8 text-base shadow-md' : 'h-11 px-6 text-sm'
              }`}
            >
              {c.cta.label}
            </Link>
          ))}
      </div>
    );
  }

  return (
    <div
      ref={innerRef}
      style={{ visibility: 'hidden', opacity: 0 }}
      className="pointer-events-none absolute inset-0 flex items-center px-5 pt-16 pb-10 md:px-10 lg:px-12"
    >
      <div className="mx-auto w-full max-w-[1200px]">
        <div className="max-w-[34rem]">
          <p className={`${captionClass} ${textColor} text-[clamp(2.25rem,5.4vw,4.75rem)]`}>
            {c.text} <em className={`font-display font-normal italic ${emColor}`}>{c.em}</em>
          </p>
          {c.cta &&
            (c.cta.href === '/signup' ? (
              <AuthLink
                intent="default"
                authedLabel="Go to Dashboard"
                className={`pointer-events-auto mt-6 inline-flex items-center rounded-full bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none ${
                  isFinal ? 'h-12 px-8 text-base shadow-md' : 'h-11 px-6 text-sm shadow-sm'
                }`}
              >
                {c.cta.label}
              </AuthLink>
            ) : (
              <Link
                to={c.cta.href}
                className={`pointer-events-auto mt-6 inline-flex items-center rounded-full bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none ${
                  isFinal ? 'h-12 px-8 text-base shadow-md' : 'h-11 px-6 text-sm shadow-sm'
                }`}
              >
                {c.cta.label}
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}

function ScrollHero({ set }) {
  const root = useRef(null);
  const canvasRef = useRef(null);
  const blurRef = useRef(null);
  const introRef = useRef(null);
  const hintRef = useRef(null);
  const barRef = useRef(null);
  const captionRefs = useRef([]);
  const s = useRef({ frame: 0, lastDrawn: -1, images: [], active: -1 });
  const [ready, setReady] = useState(false);

  // 1. Size canvas to viewport (DPR capped at 1.5); ignore tiny mobile URL-bar height shifts.
  useEffect(() => {
    const canvas = canvasRef.current;
    let lastW = 0;
    let lastH = 0;
    const fit = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === lastW && Math.abs(h - lastH) < 80) return;
      lastW = w;
      lastH = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      s.current.lastDrawn = -1;
      drawFrame(canvas, s.current.images, s.current.frame);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  // 2. Preload frames without blocking scroll; mark ready after min intro duration or timeout.
  useEffect(() => {
    let alive = true;
    const t0 = performance.now();

    preloadFrames(set, {
      timeoutMs: HERO.preloadTimeoutMs,
      concurrency: HERO.concurrency,
      onFirst: (img) => {
        s.current.images[0] = img;
        drawFrame(canvasRef.current, s.current.images, 0);
      },
      onProgress: (p) => {
        if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      },
    }).then((images) => {
      if (!alive) return;
      s.current.images = images;
      const wait = Math.max(0, HERO.introMinMs - (performance.now() - t0));
      setTimeout(() => alive && setReady(true), wait);
    });

    return () => {
      alive = false;
    };
  }, [set]);

  // 3. Intro reveal animation (smooth opacity + scale entrance).
  useGSAP(() => {
    gsap.from(introRef.current.children, {
      y: 14,
      scale: 0.96,
      opacity: 0,
      duration: DUR.slow,
      ease: EASE.out,
      stagger: STAGGER.base,
    });
  }, { scope: root });

  // 4. Single primary pinned timeline: completes full frame sequence before releasing pin.
  useGSAP(() => {
    const canvas = canvasRef.current;
    const total = set.count - 1;
    const render = () => {
      const idx = Math.round(s.current.frame);
      if (idx === s.current.lastDrawn) return;
      s.current.lastDrawn = idx;
      drawFrame(canvas, s.current.images, idx);
    };

    captionRefs.current.forEach((el) => {
      if (el) gsap.set(el, { autoAlpha: 0, y: 24 });
    });

    const showCaption = (progress, direction) => {
      const idx = CAPTIONS.findIndex((c) => progress >= c.from && progress < c.to);
      const prev = s.current.active;
      if (idx === prev) return;
      s.current.active = idx;
      const d = direction >= 0 ? 1 : -1;

      captionRefs.current.forEach((el, i) => {
        if (!el || i === idx) return;
        if (i === prev) {
          gsap.to(el, {
            autoAlpha: 0,
            y: -18 * d,
            duration: DUR.fast,
            ease: 'power2.in',
            overwrite: true,
          });
        } else {
          gsap.set(el, { autoAlpha: 0, overwrite: true });
        }
      });

      if (idx >= 0 && captionRefs.current[idx]) {
        gsap.fromTo(
          captionRefs.current[idx],
          { autoAlpha: 0, y: 24 * d, visibility: 'visible' },
          { autoAlpha: 1, y: 0, visibility: 'visible', duration: DUR.base, ease: EASE.out, overwrite: true },
        );
      }
    };

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * set.pinVh}`,
        pin: true,
        pinSpacing: true,
        scrub: 0.4,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => showCaption(self.progress, self.direction),
      },
    });

    // Frame sequence runs across the full 0 -> 1 timeline so pin releases only after final frame.
    tl.to(s.current, { frame: total, duration: 1, onUpdate: render }, 0)
      .to(blurRef.current, { autoAlpha: 0, duration: HERO.introScrollShare }, 0)
      .to(introRef.current, { autoAlpha: 0, y: -40, scale: 1.04, duration: HERO.introScrollShare }, 0)
      .to(hintRef.current, { autoAlpha: 0, duration: HERO.introScrollShare / 2 }, 0);

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }, { scope: root, dependencies: [set.count, set.pinVh] });

  return (
    <>
      <section ref={root} id="hero" className="relative z-10 h-[100svh] overflow-hidden bg-bg">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 z-0 h-full w-full" />

        {/* Intro blur layer (28px): gradually clears on first 8% of scroll */}
        <div ref={blurRef} aria-hidden="true" className="absolute inset-0 z-10 bg-bg/55 backdrop-blur-[28px]" />

        {/* Intro: logo, brand name, tagline, description, and preload bar */}
        <div ref={introRef} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 px-5 text-center">
          <img src="/logo-mark.png" alt="" width="112" height="112" loading="eager" className="h-20 w-20 object-contain md:h-28 md:w-28" />
          <h1 className="font-display text-[clamp(3.25rem,10vw,7.5rem)] leading-none tracking-[-0.02em] text-ink">
            SkillSwap
          </h1>
          <p className="text-sm font-semibold tracking-[0.04em] text-brand md:text-base">
            Share Skills. Exchange Knowledge. Grow Together.
          </p>
          <p className="max-w-[50ch] text-sm leading-relaxed text-ink-2 md:text-base">
            A community where everyone has something to teach and something to learn. Exchange your time, share your
            knowledge, and grow together.
          </p>
          <div aria-hidden="true" className="mt-2 h-px w-44 overflow-hidden bg-border-strong">
            <div ref={barRef} className="h-full origin-left scale-x-0 bg-brand" />
          </div>
        </div>

        {/* Left-aligned, vertically centered captions directly over the video */}
        <div className="pointer-events-none absolute inset-0 z-30">
          {CAPTIONS.map((c, i) => (
            <Caption key={c.em} c={c} innerRef={(el) => (captionRefs.current[i] = el)} />
          ))}
        </div>

        {/* Scroll cue */}
        <div ref={hintRef} className="absolute inset-x-0 bottom-6 z-30 flex justify-center">
          <p className={`text-xs font-semibold uppercase tracking-[0.1em] text-ink transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-65'}`}>
            Scroll
          </p>
        </div>
      </section>
      <div id="hero-end" className="h-px" />
    </>
  );
}

// Reduced motion: one still frame, no pin, captions + CTAs as normal text.
function StaticHero({ set }) {
  return (
    <section id="hero" className="bg-bg">
      <div className="relative flex min-h-[100svh] flex-col items-center justify-center gap-4 px-5 text-center">
        <img src={`${set.dir}/f_0001.webp`} alt="" loading="eager" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-bg/70" />
        <img src="/logo-mark.png" alt="" width="112" height="112" loading="eager" className="relative h-20 w-20 object-contain md:h-28 md:w-28" />
        <h1 className="relative font-display text-[clamp(3.25rem,10vw,7.5rem)] leading-none tracking-[-0.02em] text-ink">
          SkillSwap
        </h1>
        <p className="relative text-sm font-semibold tracking-[0.04em] text-brand md:text-base">
          Share Skills. Exchange Knowledge. Grow Together.
        </p>
        <p className="relative max-w-[50ch] text-sm leading-relaxed text-ink-2 md:text-base">
          A community where everyone has something to teach and something to learn. Exchange your time, share your
          knowledge, and grow together.
        </p>
      </div>
      <div className="mx-auto max-w-[1200px] space-y-12 px-5 py-16 md:px-10">
        {CAPTIONS.map((c) => (
          <Caption key={c.em} c={c} staticMode />
        ))}
      </div>
      <div id="hero-end" className="h-px" />
    </section>
  );
}

export default function HeroScroll() {
  const [set] = useState(pickSet);
  return prefersReducedMotion() ? <StaticHero set={set} /> : <ScrollHero set={set} />;
}
