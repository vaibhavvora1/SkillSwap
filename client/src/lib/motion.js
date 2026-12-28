// src/lib/motion.js
export const DUR = { instant: 0.12, fast: 0.2, base: 0.4, slow: 0.7, hero: 1.1 };

export const EASE = {
  out: 'power3.out',     // entrances
  inOut: 'power2.inOut', // transitions
  expo: 'expo.out',      // hero reveals
  soft: 'sine.inOut',    // ambient loops
};

export const STAGGER = { tight: 0.04, base: 0.08, loose: 0.14 };

export const DIST = { sm: 8, md: 16, lg: 32 }; // px

// Scroll-video hero
export const HERO = {
  introMinMs: 1200,         // intro screen stays at least this long, even if frames load instantly
  preloadTimeoutMs: 15000,  // after this, unlock the page and keep loading in the background
  introScrollShare: 0.08,   // first 8% of the pinned scroll dissolves the intro (blur, name, logo)
  concurrency: 6,           // parallel frame downloads
};
