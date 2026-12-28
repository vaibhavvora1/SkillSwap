import { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import { DUR, EASE, STAGGER, DIST } from '../../lib/motion';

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
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: root.current, start: 'top 85%', once: true },
    });
  }, { scope: root });

  return <div ref={root} className={className}>{children}</div>;
}
