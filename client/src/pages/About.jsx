import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import AuthLink from '../components/auth/AuthLink';
import CircularGallery from '../components/reactbits/CircularGallery';
import { RevealGroup } from '../components/motion/RevealGroup';
import { usePageMeta } from '../lib/usePageMeta';

const GALLERY_ITEMS = [
  {
    image: '/students-studying-together-stockcake.jpg',
    text: 'Peer Study Circles',
    description: 'Collaborative sessions where learners trade notes, debug ideas, and grow side by side.',
    alt: 'Students collaborating around a sunlit library table with laptops and notebooks',
  },
  {
    image: '/images.jpg',
    text: 'Mutual Knowledge Transfer',
    description: 'Two minds exchanging perspectives—teaching what you know while learning something new.',
    alt: 'Illustration of two profiles exchanging interlocking ideas and skills',
  },
  {
    image: '/images (1).jpg',
    text: 'Interactive Skill Mapping',
    description: 'Structured planning sessions to align learning goals, availability, and shared curiosity.',
    alt: 'People collaborating around a table with a visual planning board',
  },
  {
    image: '/images (2).jpg',
    text: 'Creative Studio Workshops',
    description: 'Hands-on artistic and craft skills passed directly from maker to learner.',
    alt: 'Learners gathered around a table working on colorful hands-on creative projects',
  },
  {
    image: '/frames/lg/f_0001.webp',
    text: 'One-on-One Mentorship',
    description: 'Focused, distraction-free lessons tailored to your pace, goals, and timezone.',
    alt: 'Warm SkillSwap mentorship atmosphere',
  },
  {
    image: '/frames/lg/f_0120.webp',
    text: 'Time-Backed Community',
    description: 'Every hour taught builds a trusted, money-free economy of shared expertise.',
    alt: 'Community skill exchange moment',
  },
];

const PILLARS = [
  {
    num: '01',
    title: 'Everyone is both teacher and learner',
    body: 'A guitarist can learn Python. A product designer can practice public speaking. SkillSwap removes the artificial wall between experts and beginners.',
  },
  {
    num: '02',
    title: 'One hour equals one hour',
    body: 'Time is our shared currency. Teaching an hour earns 60 credit minutes you can spend learning any skill across the community—no pricing tiers, no paywalls.',
  },
  {
    num: '03',
    title: 'Trust built into every exchange',
    body: 'Credits move through an immutable ledger with escrow holds during booked sessions and two-way reviews afterward, keeping every swap fair and accountable.',
  },
  {
    num: '04',
    title: 'The future of peer-to-peer learning',
    body: 'We believe lifelong learning thrives in human conversation—practical, patient, and accessible to anyone willing to share what they know.',
  },
];

export default function About() {
  usePageMeta(
    'About SkillSwap | Share Skills. Grow Together.',
    'Learn about SkillSwap’s story, mission, vision, and philosophy for accessible peer-to-peer skill sharing.',
  );

  return (
    <div className="bg-bg text-ink">
      {/* What is SkillSwap */}
      <section className="px-4 pt-20 pb-16 md:px-6 md:pt-28 md:pb-24">
        <RevealGroup className="mx-auto max-w-[1200px]">
          <p data-reveal className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            About SkillSwap
          </p>
          <h1
            data-reveal
            className="mt-4 max-w-[18ch] font-display text-[clamp(2.75rem,6vw,5rem)] leading-[1.03] tracking-[-0.02em] text-ink"
          >
            Knowledge grows when it is <em className="italic text-brand">shared,</em> not priced.
          </h1>
          <p data-reveal className="mt-6 max-w-[62ch] text-lg leading-relaxed text-ink-2">
            SkillSwap is a peer-to-peer skill-sharing community built on a simple premise:
            everyone has something to teach, and everyone has something to learn. Instead of
            paying money, you trade time.
          </p>

          <figure data-reveal className="mt-12 overflow-hidden rounded-xl border border-border bg-surface shadow-md">
            <img
              src="/students-studying-together-stockcake.jpg"
              alt="Peers learning and sharing knowledge together around a bright library table"
              decoding="async"
              className="max-h-[540px] w-full object-cover"
            />
          </figure>
        </RevealGroup>
      </section>

      {/* Our Mission & Our Vision */}
      <section id="mission" className="bg-bg-blush px-4 py-16 md:px-6 md:py-24">
        <RevealGroup className="mx-auto grid max-w-[1200px] gap-6 md:grid-cols-2">
          <article data-reveal className="rounded-[28px] border border-border bg-surface p-8 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Our Mission</p>
            <h2 className="mt-3 font-display text-3xl leading-snug text-ink">
              To make knowledge sharing accessible by connecting people who want to teach with
              people who want to learn.
            </h2>
          </article>

          <article id="vision" data-reveal className="rounded-[28px] border border-brand-soft bg-surface-pink p-8 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">Our Vision</p>
            <h2 className="mt-3 font-display text-3xl leading-snug text-ink">
              A world where everyone has the opportunity to share their knowledge and learn
              from others.
            </h2>
          </article>
        </RevealGroup>
      </section>

      {/* Our Story & Why We Built SkillSwap */}
      <section className="bg-bg px-4 py-16 md:px-6 md:py-24">
        <RevealGroup className="mx-auto grid max-w-[1200px] gap-10 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-5">
            <p data-reveal className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
              Our story &amp; why we built this
            </p>
            <h2
              data-reveal
              className="mt-3 font-display text-[clamp(2.1rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-ink"
            >
              Replacing paywalls with <em className="italic text-brand">reciprocity.</em>
            </h2>
          </div>

          <div className="space-y-6 text-base leading-relaxed text-ink-2 md:col-span-7 md:text-lg">
            <p data-reveal>
              Most learning platforms turn curiosity into a one-way transaction—high hourly
              tutoring rates on one side, or passive video courses where you never get to ask
              a real person a question.
            </p>
            <p data-reveal>
              On the other hand, informal skill favors rarely scale. You might help a friend
              with CSS once, but finding someone to teach you conversational Spanish in return
              is left to luck.
            </p>
            <p data-reveal>
              SkillSwap gives that exchange structure: two-way skill matching, timezone-aware
              scheduling, and a time-credit wallet that keeps every hour balanced across the
              whole community.
            </p>
          </div>
        </RevealGroup>
      </section>

      {/* CircularGallery */}
      <section className="bg-bg-blue px-4 py-16 md:px-6 md:py-24">
        <div className="mx-auto max-w-[1200px]">
          <div className="mb-10 max-w-[60ch]">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-credit">
              Disciplines in motion
            </p>
            <h2 className="mt-3 font-display text-[clamp(2.1rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-ink">
              People, craft, and <em className="italic text-brand">shared curiosity.</em>
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-2">
              Drag horizontally or use the arrow controls to explore how different skills meet inside SkillSwap.
            </p>
          </div>

          <CircularGallery
            items={GALLERY_ITEMS}
            bend={2.4}
            textColor="#1C1512"
            borderRadius={0.06}
            scrollSpeed={2}
            scrollEase={0.06}
            autoScroll
            wave={0.3}
          />
        </div>
      </section>

      {/* Our Philosophy & Future of Peer-to-Peer Learning */}
      <section className="bg-bg px-4 py-16 md:px-6 md:py-24">
        <RevealGroup className="mx-auto max-w-[1200px]">
          <p data-reveal className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">
            Our philosophy
          </p>
          <h2
            data-reveal
            className="mt-3 max-w-[18ch] font-display text-[clamp(2.1rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-ink"
          >
            Built to stay <em className="italic text-brand">human</em> and fair.
          </h2>

          <div className="mt-12 divide-y divide-border border-y border-border">
            {PILLARS.map((item) => (
              <div key={item.num} data-reveal className="grid gap-4 py-8 md:grid-cols-12 md:items-baseline">
                <span className="font-mono text-sm font-medium text-credit md:col-span-2">{item.num}</span>
                <h3 className="text-xl font-semibold text-ink md:col-span-4">{item.title}</h3>
                <p className="max-w-[60ch] text-base leading-relaxed text-ink-2 md:col-span-6">{item.body}</p>
              </div>
            ))}
          </div>

          <div data-reveal className="mt-14 flex flex-wrap items-center gap-4">
            <AuthLink
              intent="default"
              authedLabel="Go to Dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-7 text-sm font-medium text-on-brand transition-colors hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            >
              <span>Join SkillSwap</span>
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </AuthLink>
            <Link
              to="/how-it-works"
              className="inline-flex h-11 items-center rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-ink transition-colors hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none"
            >
              See how it works
            </Link>
          </div>
        </RevealGroup>
      </section>
    </div>
  );
}
