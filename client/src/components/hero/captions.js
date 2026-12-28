// src/components/hero/captions.js
// from/to are scroll progress (0 to 1) across the pinned hero.
// Captions start at 0.09, right after the intro screen dissolves (0 to 0.08).
export const CAPTIONS = [
  {
    from: 0.09,
    to: 0.25,
    text: 'An hour for',
    em: 'an hour.',
    cta: { label: 'Discover SkillSwap', href: '/about' },
  },
  {
    from: 0.25,
    to: 0.41,
    text: 'Everyone knows',
    em: 'something.',
    cta: { label: 'Explore Skills', href: '/explore' },
  },
  {
    from: 0.41,
    to: 0.57,
    text: 'Find your',
    em: 'match.',
    cta: { label: 'Find Your Match', href: '/explore' },
  },
  {
    from: 0.57,
    to: 0.73,
    text: 'Book in',
    em: 'seconds.',
    cta: { label: 'Start Learning', href: '/explore' },
  },
  {
    from: 0.73,
    to: 0.87,
    text: 'Teach an hour.',
    em: 'Earn an hour.',
    cta: { label: 'Become a Mentor', href: '/become-a-mentor' },
  },
  {
    from: 0.87,
    to: 1.01,
    text: 'Rated by the people',
    em: 'you taught.',
    cta: { label: 'Start Swapping', href: '/signup', primary: true },
  },
];
