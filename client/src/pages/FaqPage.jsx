import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import TextField from '@mui/material/TextField';
import { CaretDown, MagnifyingGlass } from '@phosphor-icons/react';
import { usePageMeta } from '../lib/usePageMeta';

const FAQ_DATA = [
  {
    category: 'General Questions',
    items: [
      { q: 'What is SkillSwap?', a: 'SkillSwap is a peer-to-peer skill exchange platform where members teach what they know and learn new skills from others using time credits.' },
      { q: 'How does SkillSwap work?', a: 'Create your profile, list skills you can teach and skills you want to learn, connect with a partner, and book sessions using time credits.' },
      { q: 'Is SkillSwap free to use?', a: 'Yes. SkillSwap does not charge course fees or process cash payments between members—everything runs on time credits.' },
      { q: 'Who can join SkillSwap?', a: 'Anyone eager to share a skill and learn from peers can create an account and verify their email to begin.' },
      { q: 'Do I need professional experience to teach?', a: 'No formal credentials are required. Practical, real-world experience you can explain clearly is enough.' },
    ],
  },
  {
    category: 'Skill Exchange',
    items: [
      { q: 'How can I add my skills?', a: 'Visit the Share Your Skills page to submit a skill name, category, description, experience level, and availability.' },
      { q: 'Can I teach multiple skills?', a: 'Yes. You can add as many skills as you are comfortable teaching and manage them anytime.' },
      { q: 'Can I learn multiple skills?', a: 'Yes. You can list multiple learning preferences and book sessions across different categories.' },
      { q: 'How do I find someone with complementary skills?', a: 'Use Explore Skills or the "What Are You Looking For?" matcher to discover peers offering what you want to learn.' },
      { q: 'Can I change my listed skills later?', a: 'Yes. You can edit or remove your submitted skill listings at any time.' },
    ],
  },
  {
    category: 'Scheduling & Availability',
    items: [
      { q: 'How do I set my available time?', a: 'Use the Time Availability section on Share Your Skills to add your preferred days, start/end times, timezone, and session duration.' },
      { q: 'Can I schedule sessions on weekends?', a: 'Yes. You can add Saturday, Sunday, or any weekday slots that fit your schedule.' },
      { q: 'Can I change my session availability?', a: 'Yes. You can add, remove, and save your availability slots whenever your schedule changes.' },
      { q: 'Are sessions online or offline?', a: 'You choose your preference: Online, In Person, or Both when submitting a skill or setting availability.' },
    ],
  },
  {
    category: 'Account & Security',
    items: [
      { q: 'How do I create an account?', a: 'Click Get Started, enter your name, email, and password, and verify your email address.' },
      { q: 'Can I update my profile?', a: 'Yes. Logged-in members can update their name, bio, availability, and skill listings.' },
      { q: 'How is my personal information protected?', a: 'Authentication uses HttpOnly cookies, CSRF protection, and strict access controls; your email is never shown on public profiles.' },
      { q: 'How can I delete my account?', a: 'Account deletion is available once you have no open sessions with held credits.' },
    ],
  },
  {
    category: 'Support',
    items: [
      { q: 'What should I do if someone doesn’t attend a session?', a: 'Do not confirm completion, open a dispute on the session, and contact Support if you need assistance.' },
      { q: 'How can I report inappropriate behaviour?', a: 'Use the block/report tools or submit a report through the Support page with details.' },
      { q: 'How do I contact the SkillSwap team?', a: 'Visit our Support page and submit the Contact Support form with your issue category and message.' },
    ],
  },
];

export default function FaqPage() {
  usePageMeta(
    'FAQ | SkillSwap',
    'Search frequently asked questions across General, Skill Exchange, Scheduling & Availability, Account & Security, and Support.',
  );

  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const categories = ['All', ...FAQ_DATA.map((g) => g.category)];

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_DATA.filter((g) => category === 'All' || g.category === category)
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) => !q || item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [category, query]);

  return (
    <section className="bg-bg px-4 py-16 text-ink md:px-6 md:py-24">
      <div className="mx-auto max-w-[960px]">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-brand-ink">FAQ</p>
        <h1 className="mt-3 font-display text-[clamp(2.5rem,5vw,4rem)] leading-[1.06] tracking-[-0.02em] text-ink">
          Questions &amp; <em className="italic text-brand">answers.</em>
        </h1>
        <p className="mt-3 max-w-[58ch] text-base leading-relaxed text-ink-2">
          Search by keyword or filter by topic to learn how SkillSwap works.
        </p>

        {/* Search & Category filters */}
        <div className="mt-8 space-y-4">
          <TextField
            fullWidth
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search FAQs..."
            aria-label="Search FAQs"
            sx={{ maxWidth: 480 }}
            slotProps={{
              input: {
                startAdornment: <MagnifyingGlass size={18} className="mr-3 text-ink-muted" aria-hidden="true" />,
              },
            }}
          />

          <div className="flex flex-wrap gap-2" role="group" aria-label="FAQ categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors ${
                  category === cat
                    ? 'bg-brand text-on-brand'
                    : 'border border-border bg-surface text-ink-2 hover:bg-bg-subtle'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Accordions */}
        <div className="mt-10 space-y-8">
          {filteredGroups.length === 0 ? (
            <div className="rounded-[20px] border border-border bg-surface p-8 text-center">
              <p className="font-display text-2xl text-ink">No matching questions</p>
              <p className="mt-1 text-sm text-ink-2">Try clearing your search or selecting another category.</p>
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.category}>
                <h2 className="font-display text-2xl text-ink">{group.category}</h2>
                <div className="mt-3">
                  {group.items.map((item, idx) => {
                    return (
                      <Accordion key={item.q} disableGutters elevation={0} sx={{ bgcolor: 'background.paper', borderTop: idx ? '1px solid #DDD0BA' : 0, '&:before': { display: 'none' } }}>
                        <AccordionSummary expandIcon={<CaretDown size={18} aria-hidden="true" />} sx={{ px: 2.5, '& .MuiAccordionSummary-content': { my: 2 } }}>
                          <span className="font-semibold text-ink">{item.q}</span>
                        </AccordionSummary>
                        <AccordionDetails sx={{ px: 2.5, pb: 3, color: 'text.secondary' }}>{item.a}</AccordionDetails>
                      </Accordion>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mt-12 rounded-[24px] border border-border bg-bg-blush p-8 text-center">
          <h2 className="font-display text-3xl text-ink">Still have questions?</h2>
          <p className="mt-2 text-sm text-ink-2">Reach out to our team and we&apos;ll be glad to help.</p>
          <Link
            to="/support"
            className="mt-5 inline-flex h-11 items-center rounded-full bg-brand px-7 text-sm font-semibold text-on-brand hover:bg-brand-hover"
          >
            Contact Support
          </Link>
        </div>
      </div>
    </section>
  );
}
