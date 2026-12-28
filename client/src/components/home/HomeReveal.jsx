import { useRef } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';
import { DUR, EASE } from '../../lib/motion';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';

export default function HomeReveal({ children, className = '' }) {
  const root = useRef(null);
  const reducedMotion = useReducedMotionPreference();

  useGSAP(() => {
    if (reducedMotion || !root.current) return;

    root.current.querySelectorAll('[data-home-reveal]').forEach((element) => {
      gsap.fromTo(
        element,
        { autoAlpha: 0, y: 18 },
        {
          autoAlpha: 1,
          y: 0,
          duration: DUR.slow,
          ease: EASE.out,
          clearProps: 'transform,opacity,visibility',
          scrollTrigger: {
            trigger: element,
            start: 'top 88%',
            toggleActions: 'play none none reverse',
          },
        },
      );
    });

    root.current.querySelectorAll('[data-home-image]').forEach((frame) => {
      const image = frame.querySelector('img');
      gsap.fromTo(
        frame,
        { autoAlpha: 0, scale: 0.975, clipPath: 'inset(5% round 28px)' },
        {
          autoAlpha: 1,
          scale: 1,
          clipPath: 'inset(0% round 28px)',
          duration: DUR.slow,
          ease: EASE.out,
          clearProps: 'clipPath,opacity,visibility',
          scrollTrigger: {
            trigger: frame,
            start: 'top 88%',
            toggleActions: 'play none none reverse',
          },
        },
      );

      if (image) {
        gsap.to(image, {
          yPercent: 4,
          ease: 'none',
          scrollTrigger: {
            trigger: frame,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.35,
          },
        });
      }
    });
  }, { scope: root, dependencies: [reducedMotion] });

  return <div ref={root} className={className}>{children}</div>;
}
