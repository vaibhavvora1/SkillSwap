import { ArrowRight, Clock, User } from '@phosphor-icons/react';
import { useRef } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';
import { DUR, EASE } from '../../lib/motion';
import { useReducedMotionPreference } from '../../lib/useReducedMotionPreference';
import HomeReveal from './HomeReveal';

const CREDIT_RULES = [
  {
    number: '01',
    title: 'Teach to earn',
    description: 'Share a skill and earn one credit minute for each minute you teach.',
  },
  {
    number: '02',
    title: 'Learn with credits',
    description: 'Use one credit minute for each minute of learning you book.',
  },
  {
    number: '03',
    title: 'Keep the cycle going',
    description: 'When a session is completed, its held credits go to the person who taught.',
  },
];

function CreditExchange() {
  const root = useRef(null);
  const reducedMotion = useReducedMotionPreference();

  useGSAP(() => {
    if (reducedMotion || !root.current) return;
    const token = root.current.querySelector('[data-credit-token]');
    if (!token) return;

    gsap.fromTo(
      token,
      { autoAlpha: 0, x: -20, scale: 0.88 },
      {
        autoAlpha: 1,
        x: 0,
        scale: 1,
        duration: DUR.slow,
        ease: EASE.out,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: root.current,
          start: 'top 78%',
          toggleActions: 'play none none reverse',
        },
      },
    );
  }, { scope: root, dependencies: [reducedMotion] });

  return (
    <div ref={root} className="credit-exchange" role="group" aria-label="A one-hour credit exchange">
      <div className="credit-exchange__person">
        <span className="credit-exchange__avatar"><User size={20} aria-hidden="true" /></span>
        <strong>User A teaches graphic design</strong>
        <span>60 minutes</span>
      </div>
      <ArrowRight className="credit-exchange__arrow" size={22} aria-hidden="true" />
      <div className="credit-exchange__token" data-credit-token>
        <Clock size={19} weight="regular" aria-hidden="true" />
        <strong>+60 min</strong>
        <span>time credit</span>
      </div>
      <ArrowRight className="credit-exchange__arrow" size={22} aria-hidden="true" />
      <div className="credit-exchange__person">
        <span className="credit-exchange__avatar"><User size={20} aria-hidden="true" /></span>
        <strong>User A learns photography</strong>
        <span>Uses 60 minutes</span>
      </div>
      <ArrowRight className="credit-exchange__arrow" size={22} aria-hidden="true" />
      <div className="credit-exchange__person credit-exchange__person--receiver">
        <span className="credit-exchange__avatar"><User size={20} aria-hidden="true" /></span>
        <strong>User B teaches</strong>
        <span>Receives 60 minutes</span>
      </div>
    </div>
  );
}

export default function CreditExplanation() {
  return (
    <section id="credits" className="home-section home-credits">
      <HomeReveal className="home-container">
        <header className="home-section-heading home-section-heading--center">
          <p className="home-overline" data-home-reveal>Understanding SkillSwap credits</p>
          <h2 className="home-display" data-home-reveal>Your time is your currency.</h2>
          <p className="home-lead home-section-heading__lead" data-home-reveal>
            At SkillSwap, you don’t need money to learn. You exchange your time and
            knowledge through a simple credit system.
          </p>
        </header>

        <div className="credit-rules">
          {CREDIT_RULES.map((rule) => (
            <article className="credit-rule" key={rule.number} data-home-reveal>
              <span className="credit-rule__number">{rule.number}</span>
              <h3>{rule.title}</h3>
              <p>{rule.description}</p>
            </article>
          ))}
        </div>

        <div className="credit-example" data-home-reveal>
          <div className="credit-example__heading">
            <p className="home-overline">A one-hour example</p>
            <p>60 minutes taught earns 60 minutes to learn.</p>
          </div>
          <CreditExchange />
          <p className="credit-example__note">
            Credits measure learning time; they are not money. When a session is
            booked, credits are held and released to the teacher after the session
            is completed.
          </p>
        </div>
        <p className="credit-welcome" data-home-reveal>
          New accounts receive <strong>180 credit minutes</strong> by default, enough
          for three hours of learning. The server setting can change this amount.
        </p>
      </HomeReveal>
    </section>
  );
}
