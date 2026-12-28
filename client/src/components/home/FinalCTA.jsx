import { ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import AuthLink from '../auth/AuthLink';
import { HOME_IMAGES } from '../../data/homeContent';
import HomeReveal from './HomeReveal';

export default function FinalCTA() {
  return (
    <section id="signup" className="home-section home-final-cta">
      <HomeReveal className="home-container home-final-cta__panel">
        <div className="home-final-cta__copy">
          <p className="home-overline" data-home-reveal>Share Skills. Grow Together.</p>
          <h2 className="home-display" data-home-reveal>
            Ready to Share What You Know?
          </h2>
          <p className="home-lead" data-home-reveal>
            Your next learning opportunity might be just one skill exchange away.
          </p>
          <div className="home-final-cta__actions" data-home-reveal>
            <AuthLink intent="default" authedLabel="Go to Dashboard" className="home-button home-button--primary">
              Join SkillSwap
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </AuthLink>
            <Link to="/explore" className="home-button home-button--secondary">
              Explore Skills
              <ArrowUpRight size={18} weight="regular" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <figure className="home-photo home-final-cta__photo" data-home-image>
          <img
            src={HOME_IMAGES.intro.src}
            alt={HOME_IMAGES.intro.alt}
            width={HOME_IMAGES.intro.width}
            height={HOME_IMAGES.intro.height}
            loading="lazy"
            decoding="async"
          />
          <figcaption className="home-photo__label">Share Skills. Grow Together.</figcaption>
        </figure>
      </HomeReveal>
    </section>
  );
}
