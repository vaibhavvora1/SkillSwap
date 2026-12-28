import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import { SKILL_MENU_ITEMS } from '../../data/homeContent';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';

const InfiniteMenu = lazy(() => import('../reactbits/InfiniteMenu'));

function MenuPreview() {
  const firstSkill = SKILL_MENU_ITEMS[0];

  return (
    <div className="skills-menu__preview">
      <img
        src={firstSkill.image}
        alt={firstSkill.alt}
        width={firstSkill.width}
        height={firstSkill.height}
        loading="lazy"
        decoding="async"
      />
      <div className="skills-menu__preview-copy">
        <span className="home-overline">Explore a shared skill</span>
        <p>Drag the menu to find something you would love to learn.</p>
        <Link to="/explore" className="home-button home-button--secondary">
          Explore skills
          <ArrowRight size={18} weight="regular" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function MenuLoading() {
  return (
    <div className="skills-menu__preview" role="status">
      <img
        src={SKILL_MENU_ITEMS[0].image}
        alt=""
        width={SKILL_MENU_ITEMS[0].width}
        height={SKILL_MENU_ITEMS[0].height}
        loading="lazy"
        decoding="async"
      />
      <div className="skills-menu__preview-copy">
        <span className="home-overline">Loading the skill menu</span>
        <p>Explore coding, design, music, photography, and more.</p>
      </div>
    </div>
  );
}

export default function InfiniteSkillsMenu() {
  const root = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(
    () => typeof window !== 'undefined' && !('IntersectionObserver' in window),
  );
  const reducedMotion = useReducedMotionPreference();
  const navigate = useNavigate();
  const handleItemClick = useCallback(() => navigate('/explore'), [navigate]);

  useEffect(() => {
    const node = root.current;
    if (!node) return undefined;
    if (!('IntersectionObserver' in window)) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShouldLoad(true);
        observer.disconnect();
      },
      { rootMargin: '480px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={root} className="skills-menu">
      {shouldLoad ? (
        <Suspense fallback={<MenuLoading />}>
          <InfiniteMenu
            key={reducedMotion ? 'reduced-motion' : 'motion-ok'}
            items={SKILL_MENU_ITEMS}
            count={72}
            tileSize={0.82}
            roundness={0.18}
            zoom={1.3}
            pullBack={0.55}
            stretch={0.15}
            inertia={0.35}
            autoplay={reducedMotion ? 0 : 6}
            grayscale={false}
            dim={0.2}
            intro={false}
            theme="light"
            accentColor="#8E2554"
            backgroundColor="var(--bg-blush)"
            onItemClick={handleItemClick}
            className="skills-menu__webgl"
          />
        </Suspense>
      ) : (
        <MenuPreview />
      )}
      <p className="skills-menu__hint" aria-hidden="true">
        Drag or swipe to explore · Focus the menu and use the arrow keys
      </p>
    </div>
  );
}
