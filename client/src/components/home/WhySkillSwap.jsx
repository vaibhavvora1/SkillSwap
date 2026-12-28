import { ArrowRight, CheckCircle } from '@phosphor-icons/react';
import { HOME_IMAGES } from '../../data/homeContent';
import HomeReveal from './HomeReveal';

const FEATURE_CARDS = [
  {
    title: 'Learn Something New',
    description: 'Discover practical skills directly from people who have real experience.',
  },
  {
    title: 'Share Your Knowledge',
    description: 'Turn your expertise into an opportunity to help others.',
  },
  {
    title: 'No Traditional Course Fees',
    description: 'Exchange knowledge through a community-driven learning system.',
  },
  {
    title: 'Build Real Connections',
    description: 'Connect with people who share your interests and goals.',
  },
];

const EXCHANGE_BENEFITS = [
  'Learn through practical experience.',
  'Save money through knowledge exchange.',
  'Improve communication and collaboration.',
  'Build your professional network.',
  'Discover new career opportunities.',
  'Develop confidence by teaching others.',
];

export default function WhySkillSwap() {
  return (
    <section id="why-skillswap" className="home-section home-why">
      <HomeReveal className="home-container space-y-14">
        <div className="home-why__layout">
          <figure className="home-photo home-why__photo" data-home-image>
            <img
              src={HOME_IMAGES.cta.src}
              alt={HOME_IMAGES.cta.alt}
              width={HOME_IMAGES.cta.width}
              height={HOME_IMAGES.cta.height}
              loading="lazy"
              decoding="async"
            />
            <figcaption className="home-photo__label">Knowledge moves both ways</figcaption>
          </figure>
          <div className="home-why__copy">
            <p className="home-overline" data-home-reveal>Why SkillSwap?</p>
            <h2 className="home-display" data-home-reveal>
              Why Learn Alone When You Can Grow Together?
            </h2>
            <p className="home-lead" data-home-reveal>
              Bring what you know. Leave with stronger practical skills, new perspectives,
              and connections made along the way.
            </p>
            <ul className="benefit-list">
              {FEATURE_CARDS.map((card, index) => (
                <li key={card.title} data-home-reveal>
                  <span className="benefit-list__number">0{index + 1}</span>
                  <div>
                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                  </div>
                  <ArrowRight className="benefit-list__arrow" size={18} aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Benefits of Skill Exchange */}
        <div className="rounded-[28px] border border-border bg-surface p-8 shadow-sm" data-home-reveal>
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            Benefits of skill exchange
          </p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EXCHANGE_BENEFITS.map((text) => (
              <li key={text} className="flex items-start gap-2.5 text-sm font-medium text-ink-2">
                <CheckCircle size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </HomeReveal>
    </section>
  );
}
