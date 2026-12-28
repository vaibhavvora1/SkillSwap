import { ArrowRight, ArrowsLeftRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import TextType from '../reactbits/TextType';
import { HOME_IMAGES } from '../../data/homeContent';
import HomeReveal from './HomeReveal';

const INTRO_PILLARS = [
  'Share your expertise',
  'Discover new abilities',
  'Exchange knowledge',
  'Build meaningful connections',
];

export default function HowItWorksIntro() {
  return (
    <section id="how-it-works" className="home-section home-intro">
      <HomeReveal className="home-container home-intro__grid">
        <figure className="home-photo home-intro__photo" data-home-image>
          <img
            src={HOME_IMAGES.intro.src}
            alt={HOME_IMAGES.intro.alt}
            width={HOME_IMAGES.intro.width}
            height={HOME_IMAGES.intro.height}
            loading="lazy"
            decoding="async"
          />
          <figcaption className="home-photo__label" data-home-reveal>
            <span className="home-photo__label-icon">
              <ArrowsLeftRight size={18} weight="regular" aria-hidden="true" />
            </span>
            Your skills are worth sharing
          </figcaption>
        </figure>

        <div className="home-intro__copy">
          <p className="home-overline" data-home-reveal>Share Skills. Grow Together.</p>
          <h2 className="home-display home-intro__title" data-home-reveal>
            Learning Should Be a Two-Way Street.
          </h2>
          <p className="home-lead" data-home-reveal>
            Traditional learning often happens in one direction. SkillSwap changes that by
            creating a community where everyone can become both a learner and a teacher.
          </p>
          <ul className="mt-5 grid grid-cols-1 gap-2 text-sm font-medium text-ink-2 sm:grid-cols-2" data-home-reveal>
            {INTRO_PILLARS.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="home-intro__support" data-home-reveal>
            <TextType
              as="span"
              text="Learn something new, teach what you love, and grow together."
              typingSpeed={26}
              initialDelay={120}
              loop={false}
              startOnVisible
              showCursor={false}
              typeEffect="fade"
              className="home-intro__typed"
            />
          </p>
          <div className="mt-6 flex flex-wrap gap-3" data-home-reveal>
            <Link to="/explore" className="home-button home-button--primary">
              Explore Skills
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </Link>
            <Link to="/become-a-mentor" className="home-button home-button--secondary">
              Start Sharing Your Skills
            </Link>
          </div>
        </div>
      </HomeReveal>
    </section>
  );
}
