import { ArrowDown, ArrowRight } from '@phosphor-icons/react';
import { EXCHANGE_STEPS } from '../../data/homeContent';
import HomeReveal from './HomeReveal';

export default function ExchangeSteps() {
  return (
    <section id="exchange-process" className="home-section home-process">
      <HomeReveal className="home-container">
        <header className="home-section-heading">
          <p className="home-overline" data-home-reveal>The exchange, step by step</p>
          <h2 className="home-display" data-home-reveal>From curious to confident.</h2>
          <p className="home-lead home-section-heading__lead" data-home-reveal>
            A simple path from finding a skill to sharing what you have learned.
          </p>
        </header>

        <ol className="exchange-steps">
          {EXCHANGE_STEPS.map((step, index) => (
            <li
              className={'exchange-step' + (index % 2 ? ' exchange-step--reverse' : '')}
              key={step.number}
            >
              <figure className="home-photo exchange-step__photo" data-home-image>
                <img
                  src={step.image.src}
                  alt={step.image.alt}
                  width={step.image.width}
                  height={step.image.height}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption className="home-photo__label">
                  {step.visualLabel}
                </figcaption>
              </figure>
              <div className="exchange-step__copy" data-home-reveal>
                <p className="exchange-step__number">
                  <span>{step.number}</span>
                  <span className="exchange-step__number-line" aria-hidden="true" />
                  Step
                </p>
                <h3>{step.title}</h3>
                <p className="home-lead">{step.description}</p>
                {index < EXCHANGE_STEPS.length - 1 && (
                  <span className="exchange-step__next" aria-hidden="true">
                    <span>Then keep going</span>
                    <ArrowRight size={16} weight="regular" />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
        <div className="exchange-steps__end" aria-hidden="true">
          <ArrowDown size={16} weight="regular" />
          <span>Discover what comes next</span>
        </div>
      </HomeReveal>
    </section>
  );
}
