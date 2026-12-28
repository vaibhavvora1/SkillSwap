export const HOME_IMAGES = {
  intro: {
    src: '/photo-1758270704763-22072a90d3b6.webp',
    alt: 'A small group of peers sharing ideas around a table.',
    width: 500,
    height: 281,
  },
  discover: {
    src: '/photo-1776057441344-38e0587ad1e6.webp',
    alt: 'Several hands arranging colorful puzzle pieces together.',
    width: 500,
    height: 279,
  },
  connect: {
    src: '/premium_photo-1681248156475-be7454b5d54b.webp',
    alt: 'Two students learning together and comparing their notes.',
    width: 500,
    height: 333,
  },
  exchange: {
    src: '/students-studying-together-stockcake.jpg',
    alt: 'A group of learners working together around laptops and notebooks.',
    width: 512,
    height: 512,
  },
  grow: {
    src: '/premium_photo-1682787494977-d013bb5a8773.webp',
    alt: 'A mentor guiding a small group through a shared exercise.',
    width: 500,
    height: 333,
  },
  community: {
    src: '/students-studying-together-stockcake.jpg',
    alt: 'People learning side by side in a bright study space.',
    width: 512,
    height: 512,
  },
  communityDetail: {
    src: '/premium_photo-1681248156475-be7454b5d54b.webp',
    alt: 'Two peers talking through a lesson together.',
    width: 500,
    height: 333,
  },
  cta: {
    src: '/istockphoto-2168660389-612x612.webp',
    alt: 'Colleagues sharing ideas around a laptop.',
    width: 612,
    height: 458,
  },
};

export const EXCHANGE_STEPS = [
  {
    number: '01',
    title: 'Create Your Profile',
    description: 'Introduce yourself, your interests, and your expertise.',
    image: HOME_IMAGES.intro,
    visualLabel: 'Share what you know and what you want to learn',
  },
  {
    number: '02',
    title: 'Discover Skills',
    description: 'Explore people who teach skills you want to learn.',
    image: HOME_IMAGES.discover,
    visualLabel: 'Browse categories and skill profiles',
  },
  {
    number: '03',
    title: 'Connect & Exchange',
    description: 'Find a suitable learning partner and arrange a skill exchange.',
    image: HOME_IMAGES.connect,
    visualLabel: 'Book a session using time credits',
  },
  {
    number: '04',
    title: 'Learn & Grow',
    description: 'Share knowledge, practice together, and grow your abilities.',
    image: HOME_IMAGES.grow,
    visualLabel: 'Carry what you learned forward',
  },
];

export const SKILL_MENU_ITEMS = [
  {
    title: 'Coding',
    description: 'Build something new with a peer who has been there.',
    image: HOME_IMAGES.exchange.src,
    alt: 'Learners working together around laptops and notebooks.',
    width: HOME_IMAGES.exchange.width,
    height: HOME_IMAGES.exchange.height,
  },
  {
    title: 'Design',
    description: 'Trade ideas on layout, color, and creative problem solving.',
    image: HOME_IMAGES.discover.src,
    alt: HOME_IMAGES.discover.alt,
    width: HOME_IMAGES.discover.width,
    height: HOME_IMAGES.discover.height,
  },
  {
    title: 'Photography',
    description: 'Learn about framing, light, and finding a point of view.',
    image: HOME_IMAGES.cta.src,
    alt: HOME_IMAGES.cta.alt,
    width: HOME_IMAGES.cta.width,
    height: HOME_IMAGES.cta.height,
  },
  {
    title: 'Music',
    description: 'Share a first chord, a new rhythm, or a song in progress.',
    image: HOME_IMAGES.connect.src,
    alt: HOME_IMAGES.connect.alt,
    width: HOME_IMAGES.connect.width,
    height: HOME_IMAGES.connect.height,
  },
  {
    title: 'Communication',
    description: 'Practice speaking, listening, and expressing an idea clearly.',
    image: HOME_IMAGES.intro.src,
    alt: HOME_IMAGES.intro.alt,
    width: HOME_IMAGES.intro.width,
    height: HOME_IMAGES.intro.height,
  },
  {
    title: 'Mentoring',
    description: 'Learn from someone who can make the next step feel possible.',
    image: HOME_IMAGES.grow.src,
    alt: HOME_IMAGES.grow.alt,
    width: HOME_IMAGES.grow.width,
    height: HOME_IMAGES.grow.height,
  },
  {
    title: 'Languages',
    description: 'Practice a conversation with someone who speaks your next language.',
    image: '/images (2).jpg',
    alt: 'Young learners collaborating over a classroom activity.',
    width: 512,
    height: 512,
  },
  {
    title: 'Creative practice',
    description: 'Keep making, experimenting, and learning from each other.',
    image: '/istockphoto-157379076-612x612.webp',
    alt: 'One person passing a baton to another, a visual of sharing skills.',
    width: 612,
    height: 408,
  },
  {
    title: 'Problem solving',
    description: 'Bring a challenge and work through it together.',
    image: HOME_IMAGES.exchange.src,
    alt: HOME_IMAGES.exchange.alt,
    width: HOME_IMAGES.exchange.width,
    height: HOME_IMAGES.exchange.height,
  },
];

export const POPULAR_CATEGORIES = [
  { name: 'Web Development', description: 'HTML, CSS, React, APIs, and building modern web apps.', icon: 'Code' },
  { name: 'Programming', description: 'Python, JavaScript, algorithms, and clean problem solving.', icon: 'TerminalWindow' },
  { name: 'UI/UX Design', description: 'Wireframes, user flows, usability, and interface craft.', icon: 'Layout' },
  { name: 'Graphic Design', description: 'Typography, visual hierarchy, posters, and brand identity.', icon: 'PaintBrush' },
  { name: 'Photography', description: 'Composition, natural lighting, framing, and photo critique.', icon: 'Camera' },
  { name: 'Video Editing', description: 'Storytelling cuts, pacing, audio balance, and color.', icon: 'FilmStrip' },
  { name: 'Digital Marketing', description: 'Audience strategy, content calendars, and clear positioning.', icon: 'Megaphone' },
  { name: 'Content Writing', description: 'Clarity, structure, editorial voice, and technical writing.', icon: 'PenNib' },
  { name: 'Languages', description: 'Conversational practice, idioms, and everyday confidence.', icon: 'Translate' },
  { name: 'Communication Skills', description: 'Public speaking, active listening, and clear feedback.', icon: 'ChatCircleDots' },
  { name: 'Business & Entrepreneurship', description: 'Product thinking, pitching, and early-stage planning.', icon: 'Briefcase' },
  { name: 'Music & Instruments', description: 'Guitar chords, piano voicings, rhythm, and ear training.', icon: 'MusicNotes' },
  { name: 'Personal Development', description: 'Study habits, focus systems, and creative consistency.', icon: 'Sparkle' },
  { name: 'Data Science & AI', description: 'Data analysis, notebooks, SQL, and practical ML workflows.', icon: 'ChartLineUp' },
];

export const SKILLSWAP_BENEFITS = [
  {
    title: 'Learn Without Traditional Barriers',
    description: 'Exchange time credits instead of paying high tutoring fees or subscription paywalls.',
  },
  {
    title: 'Teach What You Already Know',
    description: 'Turn practical experience you already have into credits for your own learning.',
  },
  {
    title: 'Discover Different Perspectives',
    description: 'Learn directly from peers across disciplines, backgrounds, and creative fields.',
  },
  {
    title: 'Connect With Like-Minded People',
    description: 'Meet curious learners and patient mentors who genuinely enjoy sharing knowledge.',
  },
  {
    title: 'Improve Your Practical Skills',
    description: 'Ask real questions, work through live examples, and learn by doing together.',
  },
  {
    title: 'Build Confidence Through Teaching',
    description: 'Explaining what you know sharpens your own understanding and communication.',
  },
  {
    title: 'Create Meaningful Learning Relationships',
    description: 'Go beyond one-way videos with two-way conversations built on mutual respect.',
  },
];

export const HOME_FAQS = [
  {
    q: 'What is SkillSwap?',
    a: 'SkillSwap is a peer-to-peer skill-sharing community where members teach what they know to earn time credits and spend those credits learning new skills from others.',
  },
  {
    q: 'Is SkillSwap free to use?',
    a: 'Yes. SkillSwap uses time credits instead of money—there are no paid courses or cash transactions between members.',
  },
  {
    q: 'How does skill exchange work?',
    a: 'One minute of teaching earns one credit minute. When you book a 30, 60, or 90-minute session, those credits are held in escrow and released to the teacher once both participants confirm completion.',
  },
  {
    q: 'Can I teach and learn simultaneously?',
    a: 'Yes. Every member can list both skills they offer and skills they want to learn on the same profile.',
  },
  {
    q: 'What skills can I share?',
    a: 'You can share coding, design, languages, music, writing, photography, communication, data science, or any practical skill you can teach clearly in a one-to-one session.',
  },
  {
    q: 'How do I find someone to learn from?',
    a: 'Browse the Explore Skills directory by category or keyword, or use skill matching to find members whose offered skills align with what you want to learn.',
  },
  {
    q: 'Do I need professional experience to teach?',
    a: 'No formal credentials are required. If you have practical experience and can guide a beginner or peer step by step, you have something worth sharing.',
  },
  {
    q: 'How can I create a SkillSwap account?',
    a: 'Use the Get Started button to register with your name, email, and password, then verify your email address to activate your welcome credit hours.',
  },
  {
    q: 'Can I connect with people who have different skill levels?',
    a: 'Yes. Profiles list skill levels (beginner, intermediate, advanced, expert) so you can pair with someone at the right pace for your goals.',
  },
  {
    q: 'How does SkillSwap encourage safe interactions?',
    a: 'SkillSwap uses email verification, immutable credit escrow, two-way session confirmations, user blocking, and moderation reporting—plus clear community guidelines.',
  },
];

export const FAQ_CATEGORIES = [
  {
    category: 'General',
    items: HOME_FAQS.slice(0, 3),
  },
  {
    category: 'Account & Profile',
    items: [
      HOME_FAQS[7],
      {
        q: 'Do new members receive welcome credits?',
        a: 'Yes. Verified new accounts receive 180 credit minutes (3 hours) so you can book your first learning sessions before teaching.',
      },
    ],
  },
  {
    category: 'Learning',
    items: [HOME_FAQS[5], HOME_FAQS[8]],
  },
  {
    category: 'Teaching',
    items: [HOME_FAQS[3], HOME_FAQS[4], HOME_FAQS[6]],
  },
  {
    category: 'Connections',
    items: [
      {
        q: 'Do I have to swap with the exact same person?',
        a: 'No. Because credits live in your wallet, you can teach one person and spend your earned credits learning from anyone else in the community.',
      },
    ],
  },
  {
    category: 'Safety & Privacy',
    items: [
      HOME_FAQS[9],
      {
        q: 'Is my email address visible to other users?',
        a: 'No. Public profiles only show your name, bio, skills, availability, and ratings—never your email address.',
      },
    ],
  },
];
