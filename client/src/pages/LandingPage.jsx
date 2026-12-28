import HeroScroll from '../components/hero/HeroScroll';
import CommunitySection from '../components/home/CommunitySection';
import CreditExplanation from '../components/home/CreditExplanation';
import ExchangeSteps from '../components/home/ExchangeSteps';
import FeaturedSkillsSection from '../components/home/FeaturedSkillsSection';
import FinalCTA from '../components/home/FinalCTA';
import HomeFaqSection from '../components/home/HomeFaqSection';
import HomeReveal from '../components/home/HomeReveal';
import HowItWorksIntro from '../components/home/HowItWorksIntro';
import InfiniteSkillsMenu from '../components/home/InfiniteSkillsMenu';
import NewsletterSection from '../components/home/NewsletterSection';
import { PricingSectionBlock } from '../components/payments/PricingSection';
import SkillCategoriesSection from '../components/home/SkillCategoriesSection';
import TeachVsLearnSection from '../components/home/TeachVsLearnSection';
import TrustAndDifferenceSection from '../components/home/TrustAndDifferenceSection';
import WhySkillSwap from '../components/home/WhySkillSwap';
import { usePageMeta } from '../lib/usePageMeta';
import './home.css';

function ExploreExperience() {
  return (
    <section id="explore-skills" className="home-section home-skills">
      <HomeReveal className="home-container">
        <header className="home-section-heading home-section-heading--center">
          <p className="home-overline" data-home-reveal>Explore the experience</p>
          <h2 className="home-display" data-home-reveal>
            Learning is better when it’s shared.
          </h2>
          <p className="home-lead home-section-heading__lead" data-home-reveal>
            From discovering a skill to completing your first exchange, every step
            brings people closer through knowledge.
          </p>
        </header>
        <div data-home-reveal>
          <InfiniteSkillsMenu />
        </div>
      </HomeReveal>
    </section>
  );
}

export default function LandingPage() {
  usePageMeta(
    'SkillSwap | Share Skills. Grow Together.',
    'Everyone has something to teach. Everyone has something to learn. Exchange skills through time credits on SkillSwap.',
    {
      canonicalPath: '/',
      schema: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'SkillSwap',
        url: 'https://skillswap.example.com',
      },
    },
  );

  return (
    <>
      <HeroScroll />
      <PricingSectionBlock />
      <HowItWorksIntro />
      <ExploreExperience />
      <ExchangeSteps />
      <SkillCategoriesSection />
      <FeaturedSkillsSection />
      <TeachVsLearnSection />
      <CreditExplanation />
      <WhySkillSwap />
      <TrustAndDifferenceSection />
      <CommunitySection />
      <HomeFaqSection />
      <NewsletterSection />
      <FinalCTA />
    </>
  );
}
