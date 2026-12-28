import { useRef } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';
import { DUR, EASE, STAGGER, DIST } from '../../lib/motion';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';

export default function ScrollReveal({ children, className = '', selector = '[data-scroll-reveal]' }) {
  const root = useRef(null);
  const reducedMotion = useReducedMotionPreference();

  useGSAP(() => {
    if (reducedMotion || !root.current) return;
    const targets = gsap.utils.toArray(selector, root.current);
    if (!targets.length) return;

    gsap.from(targets, {
      autoAlpha: 0,
      y: DIST.md,
      duration: DUR.slow,
      ease: EASE.out,
      stagger: STAGGER.base,
      clearProps: 'transform,opacity,visibility',
      scrollTrigger: {
        trigger: root.current,
        start: 'top 86%',
        toggleActions: 'play none none reverse',
        invalidateOnRefresh: true,
      },
    });
  }, { scope: root, dependencies: [reducedMotion, selector] });

  return <div ref={root} className={className}>{children}</div>;
}
