import { useRef } from 'react';
import { Link } from 'react-router-dom';
import AuthLink from '../components/auth/AuthLink';
import {
  ArrowDown,
  ArrowRight,
  ArrowsLeftRight,
  BookOpen,
  ChatCircle,
  Coins,
  Handshake,
  Lightbulb,
  UsersThree,
} from '@phosphor-icons/react';
import ScrollReveal from '../components/motion/ScrollReveal';
import { HOME_IMAGES } from '../data/homeContent';
import { gsap, useGSAP } from '../lib/gsap';
import { DUR, EASE, STAGGER } from '../lib/motion';
import { useReducedMotionPreference } from '../lib/useReducedMotionPreference';
import './mentor.css';

const BENEFITS = [
  {
    icon: Lightbulb,
    title: 'Share Your Expertise',
    body: 'Pass on something you have learned through practice, curiosity, and time.',
  },
  {
    icon: Coins,
    title: 'Earn Learning Credits',
    body: 'Earn one credit minute for each minute you teach, then spend it learning from others.',
  },
  {
    icon: UsersThree,
    title: 'Build Your Community',
    body: 'Meet people who care about learning, making, and sharing what they know.',
  },
  {
    icon: BookOpen,
    title: 'Improve Your Own Skills',
    body: 'Teaching helps you explain your process and see familiar ideas in a new way.',
  },
  {
    icon: ChatCircle,
    title: 'Create Real Connections',
    body: 'Make learning personal through patient, one-to-one conversations.',
  },
  {
    icon: ArrowsLeftRight,
    title: 'Grow Together',
    body: 'Every exchange makes room for both people to teach and to learn.',
  },
];

const MENTOR_STEPS = [
  {
    number: '01',
    title: 'Create Your Mentor Profile.',
    body: 'Tell people a little about yourself and the kind of learning space you want to create.',
    image: HOME_IMAGES.community,
    label: 'Begin with your story',
  },
  {
    number: '02',
    title: 'Add Your Skills.',
    body: 'Choose the skills you can share and the ones you would like to learn next.',
    image: HOME_IMAGES.discover,
    label: 'Make your skills discoverable',
  },
  {
    number: '03',
    title: 'Connect With Learners.',
    body: 'Meet people whose goals and interests are a good match for what you can teach.',
    image: HOME_IMAGES.connect,
    label: 'Meet a curious learner',
  },
  {
    number: '04',
    title: 'Schedule a Session.',
    body: 'Set the time together and agree on a session length that works for both of you.',
    image: HOME_IMAGES.intro,
    label: 'Find a time that works',
  },
  {
    number: '05',
    title: 'Teach and Earn Credits.',
    body: 'Share what you know. After the session is confirmed, use the earned time to learn something new.',
    image: HOME_IMAGES.grow,
    label: 'Share what you know',
  },
];

function MentorHero() {
  const root = useRef(null);
  const reducedMotion = useReducedMotionPreference();

  useGSAP(() => {
    if (reducedMotion || !root.current) return;

    const revealTargets = root.current.querySelectorAll('[data-mentor-hero-reveal]');
    gsap.from(revealTargets, {
      autoAlpha: 0,
      y: 18,
      duration: DUR.slow,
      ease: EASE.out,
      stagger: STAGGER.base,
      clearProps: 'transform,opacity,visibility',
    });

    const imageFrame = root.current.querySelector('[data-mentor-hero-image]');
    const image = imageFrame?.querySelector('img');
    if (imageFrame && image) {
      gsap.fromTo(
        imageFrame,
        { autoAlpha: 0, scale: 0.98 },
        {
          autoAlpha: 1,
          scale: 1,
          duration: DUR.hero,
          delay: 0.12,
          ease: EASE.out,
          clearProps: 'transform,opacity,visibility',
        },
      );
      gsap.to(image, {
        yPercent: 4,
        ease: 'none',
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.35,
        },
      });
    }

    const chips = root.current.querySelectorAll('[data-mentor-chip]');
    if (chips.length) {
      gsap.from(chips, {
        autoAlpha: 0,
        y: 10,
        duration: DUR.base,
        delay: 0.4,
        stagger: 0.08,
        ease: EASE.out,
        clearProps: 'transform,opacity,visibility',
      });
    }
  }, { scope: root, dependencies: [reducedMotion] });

  return (
    <section ref={root} className="mentor-hero" aria-labelledby="mentor-hero-title">
      <div className="mentor-container mentor-hero__layout">
        <div className="mentor-hero__copy">
          <p className="mentor-eyebrow" data-mentor-hero-reveal>Become a mentor</p>
          <h1 id="mentor-hero-title" data-mentor-hero-reveal>
            Your knowledge has the power to change someone&apos;s <em>journey.</em>
          </h1>
          <p className="mentor-hero__lead" data-mentor-hero-reveal>
            Share what you know. Help someone grow. Earn credits while learning from others.
          </p>
          <div className="mentor-hero__actions">
            <AuthLink intent="share" authedLabel="Share a Skill" className="mentor-button mentor-button--primary" data-mentor-hero-reveal>
              Become a Mentor
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </AuthLink>
            <Link to="/become-a-mentor#mentoring-steps" className="mentor-button mentor-button--secondary" data-mentor-hero-reveal>
              Explore How It Works
              <ArrowDown size={17} weight="regular" aria-hidden="true" />
            </Link>
          </div>
          <p className="mentor-hero__note" data-mentor-hero-reveal>
            No formal credentials required. Just a skill you are ready to share.
          </p>
        </div>

        <figure className="mentor-hero__visual" data-mentor-hero-image>
          <img
            src={HOME_IMAGES.community.src}
            alt={HOME_IMAGES.community.alt}
            width={HOME_IMAGES.community.width}
            height={HOME_IMAGES.community.height}
            loading="eager"
            decoding="async"
          />
          <span className="mentor-hero__chip mentor-hero__chip--one" data-mentor-chip aria-hidden="true">Design</span>
          <span className="mentor-hero__chip mentor-hero__chip--two" data-mentor-chip aria-hidden="true">Languages</span>
          <span className="mentor-hero__chip mentor-hero__chip--three" data-mentor-chip aria-hidden="true">Web development</span>
          <figcaption>Learning grows when people share what they know.</figcaption>
        </figure>
      </div>
    </section>
  );
}

function CreditCounter() {
  const root = useRef(null);
  const counter = useRef(null);
  const reducedMotion = useReducedMotionPreference();

  useGSAP(() => {
    if (reducedMotion || !root.current || !counter.current) return;

    const value = { minutes: 0 };
    gsap.to(value, {
      minutes: 60,
      duration: 1.1,
      ease: EASE.out,
      onUpdate: () => {
        if (counter.current) counter.current.textContent = `+${Math.round(value.minutes)}`;
      },
      scrollTrigger: {
        trigger: root.current,
        start: 'top 82%',
        toggleActions: 'play none none reverse',
      },
    });
  }, { scope: root, dependencies: [reducedMotion] });

  return (
    <div ref={root} className="mentor-credit-flow" aria-hidden="true">
      <div className="mentor-credit-flow__node">
        <span>Teach</span>
        <strong>60 min</strong>
        <small>one session</small>
      </div>
      <ArrowRight className="mentor-credit-flow__arrow" size={22} weight="regular" />
      <div className="mentor-credit-flow__node mentor-credit-flow__node--credit">
        <span>Earn</span>
        <strong ref={counter}>+60</strong>
        <small>credit minutes</small>
      </div>
      <ArrowRight className="mentor-credit-flow__arrow" size={22} weight="regular" />
      <div className="mentor-credit-flow__node">
        <span>Learn</span>
        <strong>60 min</strong>
        <small>with another mentor</small>
      </div>
    </div>
  );
}

export default function BecomeMentor() {
  return (
    <div className="mentor-page">
      <MentorHero />

      <section className="mentor-benefits" aria-labelledby="mentor-benefits-title">
        <div className="mentor-container">
          <ScrollReveal className="mentor-section-content">
            <header className="mentor-section-heading" data-scroll-reveal>
              <p className="mentor-eyebrow">Why become a mentor?</p>
              <h2 id="mentor-benefits-title">Give your knowledge somewhere to go.</h2>
              <p>Teaching makes a useful skill part of someone else&apos;s story, too.</p>
            </header>
            <div className="mentor-benefit-grid">
              {BENEFITS.map(({ icon: Icon, title, body }) => (
                <article key={title} className="mentor-benefit-card" data-scroll-reveal>
                  <span className="mentor-benefit-card__icon" aria-hidden="true">
                    <Icon size={23} weight="regular" />
                  </span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section id="mentoring-steps" className="mentor-steps" aria-labelledby="mentor-steps-title">
        <div className="mentor-container">
          <header className="mentor-section-heading mentor-section-heading--wide">
            <ScrollReveal>
              <p className="mentor-eyebrow" data-scroll-reveal>How mentoring works</p>
              <h2 id="mentor-steps-title" data-scroll-reveal>Five steps to your first exchange.</h2>
              <p data-scroll-reveal>Start with what you know, then make time for someone else to grow.</p>
            </ScrollReveal>
          </header>

          <div className="mentor-step-list">
            {MENTOR_STEPS.map((step, index) => (
              <ScrollReveal
                key={step.number}
                className={`mentor-step${index % 2 ? ' mentor-step--reverse' : ''}`}
              >
                <figure className="mentor-step__image" data-scroll-reveal>
                  <img
                    src={step.image.src}
                    alt={step.image.alt}
                    width={step.image.width}
                    height={step.image.height}
                    loading="lazy"
                    decoding="async"
                  />
                  <figcaption>{step.label}</figcaption>
                </figure>
                <div className="mentor-step__copy" data-scroll-reveal>
                  <span className="mentor-step__number">{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mentor-credit" aria-labelledby="mentor-credit-title">
        <div className="mentor-container mentor-credit__layout">
          <ScrollReveal className="mentor-credit__copy">
            <p className="mentor-eyebrow" data-scroll-reveal>Time is the shared currency</p>
            <h2 id="mentor-credit-title" data-scroll-reveal>An hour shared earns an hour to learn.</h2>
            <p data-scroll-reveal>
              SkillSwap records credits minute by minute: one minute taught earns one credit minute.
              Teach a 60-minute session and earn 60 credit minutes, or one credit hour, to spend learning.
            </p>
            <p data-scroll-reveal>
              When a learner books, the session credits are held and released to the mentor after completion is confirmed.
            </p>
          </ScrollReveal>
          <ScrollReveal className="mentor-credit__visual-wrap">
            <CreditCounter />
            <p className="mentor-credit__caption" data-scroll-reveal>
              60 minutes taught = 60 credit minutes earned = 60 minutes available to learn.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <section className="mentor-stories" aria-labelledby="mentor-stories-title">
        <div className="mentor-container">
          <ScrollReveal className="mentor-stories__panel">
            <span className="mentor-stories__icon" aria-hidden="true">
              <ChatCircle size={26} weight="regular" />
            </span>
            <p className="mentor-eyebrow" data-scroll-reveal>Mentor stories</p>
            <h2 id="mentor-stories-title" data-scroll-reveal>Our first stories start with you.</h2>
            <p data-scroll-reveal>
              There are no published mentor stories in this preview yet. Share what you know and help shape the first ones.
            </p>
            <AuthLink intent="share" authedLabel="Share a Skill" className="mentor-button mentor-button--secondary" data-scroll-reveal>
              Become a Mentor
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </AuthLink>
          </ScrollReveal>
        </div>
      </section>

      <section className="mentor-final-cta" aria-labelledby="mentor-final-title">
        <div className="mentor-container">
          <ScrollReveal className="mentor-final-cta__panel">
            <span className="mentor-final-cta__mark" aria-hidden="true">
              <Handshake size={28} weight="regular" />
            </span>
            <p className="mentor-eyebrow" data-scroll-reveal>Share what you know</p>
            <h2 id="mentor-final-title" data-scroll-reveal>Someone is waiting to learn what you already know.</h2>
            <AuthLink intent="share" authedLabel="Share a Skill" className="mentor-button mentor-button--primary" data-scroll-reveal>
              Start Your Mentoring Journey
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </AuthLink>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
