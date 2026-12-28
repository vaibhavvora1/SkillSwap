import { useEffect, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import AuthLink from '../auth/AuthLink';
import { HOME_IMAGES } from '../../data/homeContent';
import { apiRequest } from '../../lib/api';
import HomeReveal from './HomeReveal';

export default function CommunitySection() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    apiRequest('/public/stats')
      .then((res) => {
        if (active && res?.data) setStats(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="community" className="home-section home-community">
      <HomeReveal className="home-container home-community__layout">
        <div className="home-community__copy">
          <p className="home-overline" data-home-reveal>Community and connection</p>
          <h2 className="home-display" data-home-reveal>
            Grow With a Community That Believes in Sharing.
          </h2>
          <p className="home-lead" data-home-reveal>
            SkillSwap brings learners and knowledge-sharers together to create opportunities
            that go beyond traditional learning.
          </p>

          {stats && (
            <dl
              data-home-reveal
              className="mt-6 grid grid-cols-3 gap-4 rounded-2xl border border-border bg-surface p-4 text-center"
            >
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Members</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-ink">{stats.users}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Skills</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-ink">{stats.skills}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Exchanges</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-ink">{stats.sessionsCompleted}</dd>
              </div>
            </dl>
          )}

          <AuthLink
            intent="default"
            authedLabel="Explore Skills"
            className="home-button home-button--primary"
            data-home-reveal
          >
            Join the SkillSwap Community
            <ArrowRight size={18} weight="regular" aria-hidden="true" />
          </AuthLink>
        </div>
        <div className="home-community__photos">
          <figure className="home-photo home-community__main-photo" data-home-image>
            <img
              src={HOME_IMAGES.community.src}
              alt={HOME_IMAGES.community.alt}
              width={HOME_IMAGES.community.width}
              height={HOME_IMAGES.community.height}
              loading="lazy"
              decoding="async"
            />
          </figure>
          <figure className="home-photo home-community__detail-photo" data-home-image>
            <img
              src={HOME_IMAGES.communityDetail.src}
              alt={HOME_IMAGES.communityDetail.alt}
              width={HOME_IMAGES.communityDetail.width}
              height={HOME_IMAGES.communityDetail.height}
              loading="lazy"
              decoding="async"
            />
          </figure>
          <p className="home-community__caption" data-home-reveal>
            Everyone has something to teach. Everyone has something to learn.
          </p>
        </div>
      </HomeReveal>
    </section>
  );
}
