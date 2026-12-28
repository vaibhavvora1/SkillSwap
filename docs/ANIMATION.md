# SkillSwap Animation System

**Tools:** GSAP for UI motion and scroll, canvas for the scroll-scrubbed video hero, React Bits for selected animated components, and three.js (via `@react-three/fiber`) reserved for an optional 3D moment outside the hero.

The motion personality is calm, precise and premium: slow easing, small distances, no bounce. The visual treatment is bright and light: cream, beige, blush pink, pastel blue and restrained berry. No gold-toned video grading or gold particles.

## 1. Principles

1. **Purposeful.** Motion explains change; it never decorates without a reason.
2. **Quiet.** One hero moment per page: the scroll-video hero. Everything else is subtle.
3. **Fast.** UI feedback under 200ms; entrances 400–700ms.
4. **Safe.** Respect `prefers-reduced-motion`. Never block content on animation.
5. **Cheap.** Animate `transform` and `opacity` wherever possible. The hero blur is a fixed `backdrop-filter` layer whose opacity is animated.
6. **Consistent.** Keep the video bright and visually coherent across all frames. No gold, amber, bronze, copper, metallic effects or dark cinematic grading.

## 2. Motion Tokens

```js
// src/lib/motion.js
export const DUR = { instant: 0.12, fast: 0.2, base: 0.4, slow: 0.7, hero: 1.1 };
export const EASE = {
  out: 'power3.out',
  inOut: 'power2.inOut',
  expo: 'expo.out',
  soft: 'sine.inOut',
};
export const STAGGER = { tight: 0.04, base: 0.08, loose: 0.14 };
export const DIST = { sm: 8, md: 16, lg: 32 };

export const HERO = {
  introMinMs: 1200,
  preloadTimeoutMs: 15000,
  introScrollShare: 0.08,
  concurrency: 6,
};
```

## 3. GSAP Setup

```bash
npm install gsap @gsap/react
```

```js
// src/lib/gsap.js
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export { gsap, ScrollTrigger, useGSAP };
```

Always use `useGSAP` so animations and ScrollTriggers are scoped and cleaned up when components unmount. For a preference that may change while the page is open, subscribe to the media query with a React hook rather than relying only on a one-time render check.

## 4. Scroll-Video Hero

The landing page opens with a video converted into WebP frames, drawn on a `<canvas>` and scrubbed by scroll. Scrolling down plays forward; scrolling up plays backward.

### 4.1 Experience

| Step | Experience | Scroll |
| --- | --- | --- |
| 1. Enter | Blurred first frame, centered logo and “SkillSwap”, loading line. Navbar hidden. Lock scroll only while the initial loading gate is active. | none |
| 2. Ready | Frames are decoded or the preload timeout is reached. After at least 1.2s, unlock scroll and show “Scroll”. | none |
| 3. First scroll | Blur fades, intro drifts up and dissolves, frame sharpens, navbar appears. | 0–8% |
| 4. Story | Frames scrub with scroll; six captions change with progress. | 10–100% |
| 5. Leave | Hero unpins. Navbar gains a light translucent beige background and 12px blur. | after 100% |
| Back up | Frames and captions reverse. At the top, intro and blur return and navbar hides. | reverse |

Pin length: 6 viewport heights on desktop and 4 on mobile, stored per frame set in `frames.json`.

### 4.2 Video-to-WebP frame pipeline

Prerequisite: FFmpeg and FFprobe installed and available on PATH. On Windows:

```bash
winget install Gyan.FFmpeg
```

Reopen the terminal and verify:

```bash
ffmpeg -version
ffprobe -version
```

Put the source video somewhere such as `video/hero.mp4`, then run:

```bash
node scripts/make-frames.mjs video/hero.mp4
```

Use the following script:

```js
// scripts/make-frames.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const input = process.argv[2] ?? 'hero.mp4';
const OUT = 'public/frames';

const probe = (args) =>
  execFileSync('ffprobe', ['-v', 'error', ...args, '-of', 'csv=p=0', input]).toString().trim();

const duration = parseFloat(probe(['-show_entries', 'format=duration']));
const [srcW, srcH] = probe(['-select_streams', 'v:0', '-show_entries', 'stream=width,height'])
  .split(',')
  .map(Number);

const SETS = [
  { name: 'lg', width: 1600, maxFrames: 180, quality: 75, pinVh: 6 },
  { name: 'sm', width: 720, maxFrames: 90, quality: 70, pinVh: 4 },
];

const manifest = {};
for (const s of SETS) {
  const fps = Math.min(24, Math.max(6, Math.floor(s.maxFrames / duration)));
  const width = Math.min(s.width, srcW);
  const height = Math.round((srcH * width) / srcW / 2) * 2;
  const dir = join(OUT, s.name);

  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-i', input,
    '-vf', `fps=${fps},scale=${width}:-2:flags=lanczos`,
    '-an', '-c:v', 'libwebp', '-q:v', String(s.quality), '-compression_level', '6',
    join(dir, 'f_%04d.webp'),
  ]);

  const files = readdirSync(dir).filter((f) => f.endsWith('.webp'));
  const bytes = files.reduce((n, f) => n + statSync(join(dir, f)).size, 0);
  manifest[s.name] = { dir: `/frames/${s.name}`, count: files.length, width, height, pinVh: s.pinVh };
  console.log(`${s.name}: ${files.length} frames @ ${fps}fps, ${width}x${height}, ${(bytes / 1e6).toFixed(1)} MB`);
}

mkdirSync('src/config', { recursive: true });
writeFileSync('src/config/frames.json', JSON.stringify(manifest, null, 2));
console.log('wrote src/config/frames.json');
```

Output:

```text
public/frames/lg/f_0001.webp ... f_0180.webp
public/frames/sm/f_0001.webp ... f_0090.webp
src/config/frames.json
```

#### Video source requirements

- Length: 8–15 seconds.
- Aspect ratio: 16:9; source resolution 1080p or higher.
- No audio required.
- Steady, slow camera movement that scrubs smoothly.
- Keep bottom-left caption area light, calm and uncluttered.
- Use bright natural light and soft diffusion.
- Palette: cream, warm beige, blush pink, pastel blue and restrained berry.
- Absolutely avoid gold, metallic gold, amber, bronze, copper, gold particles, yellow-gold lighting, dark grading, neon and heavy glow.
- Maintain consistent exposure and color grade across the full clip.
- Re-run the script whenever the source video changes; it rebuilds both frame folders.
- Aim for under 12MB desktop and under 5MB mobile. If needed, reduce WebP quality or frame count.

Preload the first frame in `index.html`:

```html
<link rel="preload" as="image" href="/frames/lg/f_0001.webp" fetchpriority="high" media="(min-width: 768px)" />
<link rel="preload" as="image" href="/frames/sm/f_0001.webp" fetchpriority="high" media="(max-width: 767px)" />
```

### 4.3 Preloading all frames

```js
// src/components/hero/preloadFrames.js
export function preloadFrames(set, { onFirst, onProgress, timeoutMs = 15000, concurrency = 6 } = {}) {
  const url = (i) => `${set.dir}/f_${String(i + 1).padStart(4, '0')}.webp`;
  const images = new Array(set.count);
  let done = 0;

  const load = async (i) => {
    const img = new Image();
    img.src = url(i);
    try {
      await img.decode();
    } catch {
      // Failed frames are skipped; drawFrame falls back to an earlier loaded frame.
    }
    images[i] = img;
    onProgress?.(++done / set.count);
  };

  const all = (async () => {
    await load(0);
    onFirst?.(images[0]);
    let next = 1;
    const worker = async () => {
      while (next < set.count) await load(next++);
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
  })();

  const timeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
  return Promise.race([all, timeout]).then(() => images);
}
```

Notes:
- Keep frames as `Image` elements, not `ImageBitmap`, to avoid large decoded bitmap allocations.
- Frame 1 loads first so the intro background appears immediately.
- Six downloads run concurrently.
- On timeout, unlock the page while background loading continues.
- Missing frames must never clear the canvas; use the nearest earlier decoded frame.
- Ensure the preload promise and timeout are cleaned up safely on unmount.

### 4.4 Drawing a frame

```js
// src/components/hero/drawFrame.js
export function drawFrame(canvas, images, index) {
  let i = Math.round(index);
  let img = images[i];

  while ((!img || !img.naturalWidth) && i > 0) img = images[--i];
  if (!img || !img.naturalWidth) return;

  const ctx = canvas.getContext('2d');
  const { width: cw, height: ch } = canvas;
  const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;

  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
}
```

Size the canvas to the viewport multiplied by `min(devicePixelRatio, 1.5)`. Redraw on resize with `ResizeObserver`. Ensure the drawing context uses the same coordinate system as the canvas dimensions.

### 4.5 Captions

```js
// src/components/hero/captions.js
export const CAPTIONS = [
  { from: 0.10, to: 0.26, text: 'An hour for', em: 'an hour.' },
  { from: 0.26, to: 0.42, text: 'Everyone knows', em: 'something.' },
  { from: 0.42, to: 0.58, text: 'Find your', em: 'match.' },
  { from: 0.58, to: 0.74, text: 'Book in', em: 'seconds.' },
  { from: 0.74, to: 0.88, text: 'Teach an hour.', em: 'Earn an hour.' },
  { from: 0.88, to: 1.01, text: 'Rated by the people', em: 'you taught.', cta: { label: 'Start swapping', href: '/signup' } },
];
```

Each caption fades and slides according to scroll direction. Only one caption is exposed to assistive technology at a time; inactive captions must be hidden from both visual display and keyboard interaction. The CTA must not be focusable while its caption is inactive.

### 4.6 Hero component implementation

Use the implementation below as the architectural reference. Integrate it with the project's actual router, styling setup and error handling.

```jsx
// src/components/hero/HeroScroll.jsx
import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import { DUR, EASE, STAGGER, HERO } from '../../lib/motion';
import frames from '../../config/frames.json';
import { CAPTIONS } from './captions';
import { preloadFrames } from './preloadFrames';
import { drawFrame } from './drawFrame';

const pickSet = () =>
  window.matchMedia('(max-width: 767px)').matches ? frames.sm : frames.lg;

const captionClass = 'font-sans font-extrabold leading-[0.95] tracking-[-0.03em] text-ink';

function Caption({ c, innerRef }) {
  return (
    <div
      ref={innerRef}
      aria-hidden="true"
      className="invisible absolute inset-x-0 bottom-[12vh] px-4 opacity-0 md:px-6"
    >
      <div className="mx-auto max-w-[1200px]">
        <p className={`${captionClass} max-w-[14ch] text-[clamp(2.75rem,7vw,6.5rem)]`}>
          {c.text} <em className="font-display font-normal italic text-brand">{c.em}</em>
        </p>
        {c.cta && (
          <a
            href={c.cta.href}
            tabIndex={-1}
            className="pointer-events-auto mt-8 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-medium text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
          >
            {c.cta.label}
          </a>
        )}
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
  const state = useRef({ frame: 0, images: [], active: -1 });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      drawFrame(canvas, state.current.images, state.current.frame);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    let unlockTimer;
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    const startedAt = performance.now();

    preloadFrames(set, {
      timeoutMs: HERO.preloadTimeoutMs,
      concurrency: HERO.concurrency,
      onFirst: (img) => {
        if (!alive) return;
        state.current.images[0] = img;
        drawFrame(canvasRef.current, state.current.images, 0);
      },
      onProgress: (progress) => {
        if (alive && barRef.current) {
          barRef.current.style.transform = `scaleX(${progress})`;
        }
      },
    }).then((images) => {
      if (!alive) return;
      state.current.images = images;
      const wait = Math.max(0, HERO.introMinMs - (performance.now() - startedAt));
      unlockTimer = setTimeout(() => alive && setReady(true), wait);
    });

    return () => {
      alive = false;
      clearTimeout(unlockTimer);
      html.style.overflow = previousOverflow;
    };
  }, [set]);

  useEffect(() => {
    if (ready) document.documentElement.style.overflow = '';
  }, [ready]);

  useGSAP(() => {
    if (!introRef.current) return;
    gsap.from(introRef.current.children, {
      y: 16, opacity: 0, duration: DUR.slow, ease: EASE.out, stagger: STAGGER.base,
    });
  }, { scope: root });

  useGSAP(() => {
    if (!ready) return;

    const canvas = canvasRef.current;
    const total = set.count - 1;
    const render = () => drawFrame(canvas, state.current.images, state.current.frame);

    const showCaption = (progress, direction) => {
      const idx = CAPTIONS.findIndex((c) => progress >= c.from && progress < c.to);
      const previous = state.current.active;
      if (idx === previous) return;
      state.current.active = idx;
      const d = direction >= 0 ? 1 : -1;

      if (previous >= 0) {
        gsap.set(captionRefs.current[previous], { visibility: 'visible' });
        gsap.to(captionRefs.current[previous], {
          autoAlpha: 0, y: -24 * d, duration: DUR.base, ease: 'power2.in', overwrite: true,
          onComplete: () => gsap.set(captionRefs.current[previous], { visibility: 'hidden' }),
        });
      }

      if (idx >= 0) {
        gsap.set(captionRefs.current[idx], { visibility: 'visible' });
        gsap.fromTo(
          captionRefs.current[idx],
          { autoAlpha: 0, y: 32 * d },
          { autoAlpha: 1, y: 0, duration: DUR.slow, ease: EASE.out, overwrite: true },
        );
        const link = captionRefs.current[idx].querySelector('a');
        if (link) link.tabIndex = 0;
      }

      if (previous >= 0) {
        const oldLink = captionRefs.current[previous].querySelector('a');
        if (oldLink) oldLink.tabIndex = -1;
      }
    };

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: root.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * set.pinVh}`,
        pin: true,
        scrub: 0.5,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => showCaption(self.progress, self.direction),
      },
    });

    tl.to(state.current, { frame: total, duration: 1, onUpdate: render }, 0)
      .to(blurRef.current, { opacity: 0, duration: HERO.introScrollShare }, 0)
      .to(introRef.current, {
        opacity: 0, y: -48, scale: 1.06, duration: HERO.introScrollShare,
      }, 0)
      .to(hintRef.current, { opacity: 0, duration: HERO.introScrollShare / 2 }, 0);

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => tl.scrollTrigger?.kill();
  }, { scope: root, dependencies: [ready, set] });

  return (
    <>
      <section ref={root} id="hero" className="relative h-screen overflow-hidden bg-bg">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 z-0 h-full w-full" />
        <div ref={blurRef} aria-hidden="true" className="absolute inset-0 z-10 bg-bg/40 backdrop-blur-[28px]" />

        <div ref={introRef} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 px-4 text-center">
          <img src="/logo-mark.png" alt="" width="128" height="128" className="h-24 w-24 md:h-32 md:w-32" />
          <h1 className="font-display text-[clamp(3.5rem,11vw,9rem)] leading-none tracking-[-0.02em] text-ink">
            SkillSwap
          </h1>
          <div aria-hidden="true" className="h-px w-40 overflow-hidden bg-border-strong">
            <div ref={barRef} className="h-full origin-left scale-x-0 bg-brand" />
          </div>
        </div>

        <div className="pointer-events-none absolute inset-0 z-30">
          {CAPTIONS.map((c, i) => (
            <Caption key={c.em} c={c} innerRef={(el) => (captionRefs.current[i] = el)} />
          ))}
        </div>

        <div ref={hintRef} className="absolute inset-x-0 bottom-8 z-30 flex justify-center">
          <p className={`text-xs font-medium uppercase tracking-[0.08em] text-ink-muted transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}>
            Scroll
          </p>
        </div>
      </section>
      <div id="hero-end" className="h-px" />
    </>
  );
}

function StaticHero({ set }) {
  return (
    <section id="hero" className="bg-bg">
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
        <img src={`${set.dir}/f_0001.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-bg/60" />
        <img src="/logo-mark.png" alt="" width="128" height="128" className="relative h-24 w-24 md:h-32 md:w-32" />
        <h1 className="relative font-display text-[clamp(3.5rem,11vw,9rem)] leading-none tracking-[-0.02em] text-ink">
          SkillSwap
        </h1>
      </div>
      <div className="mx-auto max-w-[1200px] space-y-10 px-4 py-16 md:px-6">
        {CAPTIONS.map((c) => (
          <div key={c.em}>
            <p className={`${captionClass} text-[clamp(2rem,5vw,4rem)]`}>
              {c.text} <em className="font-display font-normal italic text-brand">{c.em}</em>
            </p>
            {c.cta && (
              <a href={c.cta.href} className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-medium text-on-brand hover:bg-brand-hover">
                {c.cta.label}
              </a>
            )}
          </div>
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
```

**Implementation notes:** Treat this as a reference implementation, not a drop-in guarantee. Verify focus handling when captions change, restore the document's previous overflow value on every exit path, and ensure the canvas is redrawn after images finish loading. Test React Strict Mode, route changes and resize behavior. For a production implementation, make the reduced-motion preference reactive and provide a no-JavaScript fallback.

Layer order: canvas z-0, blur z-10, intro z-20, captions and scroll cue z-30.

Use it first on the landing page with no padding above:

```jsx
import Navbar from './components/Navbar';
import HeroScroll from './components/hero/HeroScroll';

export default function Landing() {
  return (
    <>
      <Navbar />
      <HeroScroll />
      {/* Teach, Earn, Learn; community proof; closing CTA */}
    </>
  );
}
```

### 4.7 Transparent navbar

```jsx
// src/components/Navbar.jsx
import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../lib/gsap';
import { DUR, EASE } from '../lib/motion';

const LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#community', label: 'Community' },
];

export default function Navbar({ solid = false }) {
  const nav = useRef(null);
  const [pastHero, setPastHero] = useState(false);

  useGSAP(() => {
    if (solid || prefersReducedMotion()) {
      gsap.set(nav.current, { autoAlpha: 1, y: 0 });
      return;
    }

    gsap.set(nav.current, { autoAlpha: 0, y: -12 });
    const trigger = ScrollTrigger.create({
      start: 24,
      end: 'max',
      onUpdate: (self) => {
        const visible = self.scroll() > 24;
        gsap.to(nav.current, {
          autoAlpha: visible ? 1 : 0,
          y: visible ? 0 : -12,
          duration: DUR.slow,
          ease: EASE.out,
          overwrite: true,
        });
      },
    });

    return () => trigger.kill();
  }, { scope: nav, dependencies: [solid] });

  useEffect(() => {
    if (solid) return;
    const end = document.getElementById('hero-end');
    if (!end) return;

    const observer = new IntersectionObserver(
      ([entry]) => setPastHero(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: '-72px 0px 0px 0px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [solid]);

  return (
    <header
      ref={nav}
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-500 ${
        solid || pastHero
          ? 'border-border bg-bg/80 backdrop-blur-md'
          : 'border-transparent bg-transparent'
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-4 py-3 md:px-6">
        <a href="/" aria-label="SkillSwap home" className="group inline-flex items-center rounded-md outline-none focus-visible:shadow-focus">
          <img
            src="/logo-mark.png"
            alt=""
            width="40"
            height="40"
            className="h-10 w-10 object-contain transition-transform duration-[900ms] ease-luxe group-hover:rotate-180 group-focus-visible:rotate-180 motion-reduce:transition-none"
          />
          <span className="ml-0 max-w-0 -translate-x-2.5 overflow-hidden whitespace-nowrap font-display text-[1.75rem] leading-none text-ink opacity-0 transition-[max-width,margin,opacity,transform] duration-700 ease-luxe group-hover:ml-3 group-hover:max-w-[220px] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:ml-3 group-focus-visible:max-w-[220px] group-focus-visible:translate-x-0 group-focus-visible:opacity-100 [@media(hover:none)]:ml-2.5 [@media(hover:none)]:max-w-[220px] [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
            SkillSwap
          </span>
        </a>

        <ul className="hidden items-center gap-8 md:flex">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="relative py-1 text-sm font-medium text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-brand after:transition-transform after:duration-500 after:ease-luxe hover:after:scale-x-100 focus-visible:after:scale-x-100 motion-reduce:after:transition-none">
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <a href="/signup" className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-medium text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none">
          Join SkillSwap
        </a>
      </nav>
    </header>
  );
}
```

On auth, dashboard and other pages without the hero, use `<Navbar solid />`. Do not leave the non-hero navbar transparent or hidden.

### 4.8 Mobile and reduced motion

| Case | Behavior |
| --- | --- |
| Under 768px | Use `sm` frames (720px, max 90 frames) and 4-viewport pin. |
| Reduced motion | No preload, pin or scrub. Show one still frame, captions as normal text, navbar visible, 3D disabled and counters at final values. |
| JavaScript disabled | Provide a meaningful static HTML fallback or `<noscript>` content. |

Test mobile pin behavior with the browser address bar expanding and collapsing. Avoid forcing scroll lock for longer than the initial loading gate.

### 4.9 Accessibility and SEO

- Canvas and decorative blur are `aria-hidden`.
- Intro name is the page's single `<h1>`.
- Captions are real DOM text; do not put essential information only in video.
- Only the active caption is exposed to assistive technology.
- The caption CTA is keyboard-focusable only while its caption is active.
- Keyboard users can use Space, PageDown and arrow keys to scroll normally.
- Provide a static, meaningful fallback for reduced motion and JavaScript-disabled scenarios.
- Ensure navbar links and captions meet contrast requirements against every relevant video frame.

## 5. Reusable Patterns

### Reveal on scroll

```jsx
import { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap';
import { DUR, EASE, STAGGER, DIST } from '../lib/motion';

export function RevealGroup({ children, className }) {
  const root = useRef(null);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.from('[data-reveal]', {
      y: DIST.md,
      opacity: 0,
      duration: DUR.slow,
      ease: EASE.out,
      stagger: STAGGER.base,
      scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
    });
  }, { scope: root });

  return <div ref={root} className={className}>{children}</div>;
}
```

Use `data-reveal` for content below the hero. Never hide essential content indefinitely if JavaScript fails.

### Counter

Use React Bits `CountUp`, or animate a numeric object with GSAP. Always render the final value without motion when reduced motion is enabled.

### Card hover

Prefer CSS:

```jsx
<div className="rounded-lg border border-border bg-surface shadow-sm transition duration-[250ms] ease-luxe hover:-translate-y-1 hover:border-border-strong hover:shadow-md motion-reduce:transition-none" />
```

### Page transitions

- Route change: fade current page out (150ms), fade next page in with `y: 8px` to `0` (300ms).
- Keep layout stable.
- Do not animate the height or width of large blocks.
- Respect reduced motion.

### Credit movement

Use pastel-blue credit tokens, never gold:
- Earn: badge floats up 12px and fades; wallet figure counts up.
- Spend: figure counts down and badge slides left.
- Total interaction under 900ms.
- Always show the resulting credit balance in text.

### Session state change

On `session:updated`, status pill cross-fades using opacity and `y: 4px`; card receives a 600ms soft `--brand-soft` flash.

## 6. Where Each Tool Is Used

| Area | Tool |
| --- | --- |
| Hero video, intro, captions and navbar reveal | Canvas + GSAP ScrollTrigger |
| Headline text reveal | React Bits `SplitText` / `BlurText` |
| Section reveals and timelines | GSAP + ScrollTrigger |
| Stat counters | React Bits `CountUp` |
| Card hover | CSS; optional `SpotlightCard` |
| Primary CTA micro-interactions | CSS; optional `Magnet` / `ClickSpark` sparingly |
| Lists | GSAP stagger or `AnimatedList` |
| Modals and sheets | GSAP `y` and `opacity`, plus focus management |
| Optional 3D moment | three.js outside the hero |

Do not add animations merely to use a library. Keep the total motion system coherent and lightweight.

## 7. Optional three.js Moment (not in the hero)

The hero is video. The old 3D hero scene is retired. Use this only for a small secondary moment, such as behind “Teach, Earn, Learn”.

Concept: two softly lit orbs orbit and exchange subtle particles, representing two people swapping skills. Calm, slow, transparent canvas.

Palette:
- Orb 1: deep berry `#8E2554`.
- Orb 2: blush pink `#F9DDE2` or pastel blue `#DCEAF4`.
- Particles: cream, blush and pale blue.
- No gold, amber, bronze, copper, indigo or pure white.
- No metallic materials or dark backgrounds.

```bash
npm install three @react-three/fiber @react-three/drei
```

```jsx
// src/components/three/ExchangeScene.jsx
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, useMemo } from 'react';

function Orb({ radius, speed, color, phase }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * speed + phase;
    ref.current.position.set(Math.cos(t) * radius, Math.sin(t * 0.8) * 0.4, Math.sin(t) * radius);
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.55, 48, 48]} />
      <meshStandardMaterial color={color} roughness={0.65} metalness={0} />
    </mesh>
  );
}

function Flow({ count = 60 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const values = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      values[i * 3] = (Math.random() - 0.5) * 3;
      values[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
      values[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    return values;
  }, [count]);

  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.getElapsedTime() * 0.08;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" array={positions} count={count} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.035} color="#DCEAF4" transparent opacity={0.7} sizeAttenuation />
    </points>
  );
}

export default function ExchangeScene() {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 5], fov: 45 }} gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 5]} intensity={0.8} />
      <Orb radius={1.3} speed={0.35} color="#8E2554" phase={0} />
      <Orb radius={1.3} speed={0.35} color="#DCEAF4" phase={Math.PI} />
      <Flow />
    </Canvas>
  );
}
```

Load lazily, desktop only, and never alongside another heavy canvas:

```jsx
const ExchangeScene = lazy(() => import('../components/three/ExchangeScene'));

<Suspense fallback={null}>
  {!prefersReducedMotion() && isDesktop && <ExchangeScene />}
</Suspense>
```

Pause the scene when off-screen or when the browser tab is hidden.

## 8. Performance Budget

| Item | Budget |
| --- | --- |
| Hero frames, desktop | Under 12MB total, max 180 frames, 1600px wide |
| Hero frames, mobile | Under 5MB total, max 90 frames, 720px wide |
| Frame preload | 6 parallel downloads, 15s timeout, then background loading |
| Canvas DPR | Capped at 1.5 |
| Scroll frame rendering | Target 60fps on a mid-range laptop |
| Animated properties | Prefer `transform` and `opacity`; canvas draw is the controlled rendering exception |
| Pinned timelines | One on the landing page: the hero |
| LCP | Intro name and logo are HTML; first frame is preloaded in document head |
| three.js | Lazy loaded; keep bundle and GPU cost minimal; never run alongside hero |

Safeguards:
- Restore the prior scroll-lock/overflow state on every exit path.
- Scroll unlocks on timeout or unmount.
- Clean up ScrollTriggers on route change and unmount.
- Refresh ScrollTrigger after fonts load and layout changes.
- Avoid duplicate triggers under React Strict Mode.
- Pause secondary canvas work off-screen and when the tab is hidden.
- Do not preload all frames on reduced-motion devices.

## 9. Accessibility and Reduced Motion

When `prefers-reduced-motion: reduce`:
- Skip pinning, scrubbing and frame preloading.
- Show one still frame and captions as normal text.
- Make navbar visible immediately.
- Disable the optional 3D scene.
- Replace animated counters with final values.
- Disable nonessential transitions and smooth scrolling.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

No flashing content. The large moving area is the video, and it moves only in response to user scroll. Motion must never be the only way meaning or state is communicated.

## 10. QA Checklist

- [ ] First visit shows blurred first frame, centered logo and name.
- [ ] Progress line fills while frames load.
- [ ] Scroll lock is limited to the initial loading gate and always releases.
- [ ] Navbar is hidden during intro and fades in after the intro begins dissolving.
- [ ] Blur clears and intro dissolves during first 8% of scroll.
- [ ] Frames play smoothly forward and backward.
- [ ] Six captions appear at the correct progress in both directions.
- [ ] Only the active caption is exposed to assistive technology.
- [ ] Caption CTA is focusable only when its caption is active.
- [ ] At the top, intro and blur return and navbar hides.
- [ ] After the hero, navbar uses a light translucent background and blur.
- [ ] Mobile uses `sm` frames and pin behavior survives address-bar changes.
- [ ] Reduced-motion mode is tested.
- [ ] JavaScript-disabled fallback is meaningful.
- [ ] Fast 3G throttling: loader appears and page unlocks by timeout at the latest.
- [ ] No blank canvas when a frame fails to load.
- [ ] Caption and navbar contrast are checked on sampled frames.
- [ ] Video contains no gold, amber, bronze, copper, dark grading or neon effects.
- [ ] No layout shift after hero; `#hero-end` sentinel is correctly placed.
- [ ] Lighthouse mobile performance target: 90+.
- [ ] No console warnings or orphaned ScrollTriggers after navigation.
- [ ] Test keyboard navigation, screen reader visibility and focus restoration.

## 11. Final Motion and Video Color Rules

- Keep GSAP, canvas, ScrollTrigger and React Bits architecture.
- Keep the hero as the only pinned cinematic sequence.
- Use cream, beige, blush pink, pastel blue and restrained berry in the video.
- Do not use golden color, metallic gold, amber, bronze, copper or gold particles.
- Do not use dark cinematic grading, neon or heavy glow.
- Keep lighting bright, soft, natural and consistent across frames.
- Use no more than one optional 3D moment, outside the hero.
- Motion should remain calm, useful, accessible and performant.
