# SkillSwap Design System

**Direction:** premium, minimal, warm light. A beige canvas, cream surfaces, soft pink and pastel-blue tints, deep ink text and one confident berry accent. No pure white and no pure black anywhere.

The landing page opens with a cinematic scroll-video hero: a full-screen frame sequence on a canvas, a blurred intro with the big logo and name, a transparent navbar, and bold captions that change as the user scrolls. Motion and implementation details live in `ANIMATION.md`; this file defines the visual system.

## 1. Principles

1. **Light only.** Beige canvas and cream surfaces. No dark mode in v1.
2. **One UI accent.** Deep berry for actions. Pink and blue are supporting tints, not competing accents.
3. **No gold in the UI or video.** Credit-related UI uses pastel blue/pink instead of gold. Existing logo artwork may retain its own original colors only if required by the supplied asset.
4. **Layered warm surfaces.** Depth comes from beige, cream, blush and pale-blue layers plus clear borders.
5. **Strong contrast.** Warm near-black ink, deep berry buttons and visible borders.
6. **Section rhythm.** Alternate beige, blush and pale-blue bands. Never place two tinted bands back to back.
7. **Motion with purpose.** See `ANIMATION.md`.
8. **Accessible.** Re-check contrast for every new color pairing before shipping.
9. **One cinematic moment.** The hero video is the only full-bleed imagery. Everything below it is calm, flat and typographic.

## 2. Color Tokens

```css
:root {
  /* Canvas and tinted bands */
  --bg:            #F5EEE0;  /* warm beige page background */
  --bg-subtle:     #EDE3D0;  /* deeper beige: sections, input fill, hover */
  --bg-blush:      #FBE9E4;  /* light pink band */
  --bg-blue:       #E8F0F6;  /* pale blue band */

  /* Surfaces: never pure white */
  --surface:       #FFFAF0;  /* cards, modals, inputs */
  --surface-hover: #FFF5E4;
  --surface-pink:  #FDEFEC;
  --surface-blue:  #F1F6FA;

  /* Warm near-black ink */
  --ink:           #1C1512;
  --ink-2:         #4A3D35;
  --ink-muted:     #6B5D52;
  --ink-faint:     #A09284;  /* disabled only */

  /* Lines */
  --border:        #DDD0BA;  /* decorative card borders */
  --border-strong: #C4B396;
  --border-input:  #8C7B65;  /* input and control borders */

  /* Brand: deep berry */
  --brand:         #8E2554;
  --brand-hover:   #741B44;
  --brand-soft:    #F9DDE2;
  --brand-ink:     #5E1238;
  --on-brand:      #FFFAF0;

  /* Credits: pastel blue, not gold */
  --credit:        #315F82;
  --credit-soft:   #DCEAF4;
  --credit-ink:    #234965;

  /* Status */
  --success:       #1F6B45;  --success-soft: #E4EFD9;
  --warning:       #8F4708;  --warning-soft: #FCE8C8;
  --danger:        #B3261E;  --danger-soft:  #FBE0DC;

  /* Effects */
  --focus-ring:    0 0 0 3px rgba(142, 37, 84, 0.28);
  --shadow-sm:     0 1px 2px rgba(60, 35, 20, 0.08);
  --shadow-md:     0 6px 18px rgba(60, 35, 20, 0.10);
  --shadow-lg:     0 18px 48px rgba(60, 35, 20, 0.14);
}
```

### Usage rules

- Page background is `--bg`. Cards use `--surface`, a 1px `--border` and `--shadow-sm`.
- Alternate full-width bands between `--bg`, `--bg-blush` and `--bg-blue`. Never use two tinted bands back to back.
- Primary buttons use `--brand` with `--on-brand`. Secondary buttons use `--surface` with `--border-strong`.
- Credit amounts, wallet summaries and earn/spend states use `--credit` and `--credit-soft`. Do not use gold, amber, bronze or metallic yellow for credits.
- Pink marks selection and brand warmth. Blue marks credits, learning information and neutral highlights.
- Never use `#FFFFFF` or `#000000`.
- No UI gradients. The hero is video; a flat `--bg` layer at 20–45% opacity may sit behind captions only when needed for contrast. No gradient scrims.
- `backdrop-blur` is allowed only in the hero intro layer (28px) and navbar after the hero (12px).

### Contrast

The original verified combinations remain the target:

- `--ink` on `--bg`, `--surface`, `--bg-blush` and `--bg-blue`: target WCAG AAA.
- `--ink-2` on `--bg`: target WCAG AAA.
- `--ink-muted` on `--bg` and `--surface`: target WCAG AA.
- `--brand` on `--bg` / `--surface`: target WCAG AAA.
- `--on-brand` on `--brand` and `--brand-hover`: target WCAG AAA.
- `--border-input` on `--surface` / `--bg`: minimum 3:1 for UI components.
- `--border` is decorative only and must never be the sole visible edge of an input.
- `--ink-faint` is for disabled states only.

**Important:** The new pastel-blue credit tokens are proposed replacements. Recalculate their contrast with all actual text/background combinations using a contrast checker before release. Do not assume the old credit contrast ratios still apply.

Text over hero video is not covered by static token ratios. Hero captions must reach 3:1 (large text) and navbar links 4.5:1 on the lightest and darkest regions of every relevant scene. Grade the video first; use a flat background layer only as a last resort.

## 3. Typography

| Role | Font | Notes |
| --- | --- | --- |
| Display | Instrument Serif | Intro name and section headlines |
| UI and body | Inter | Clean, legible interface |
| Hero captions | Inter 800 | One italic Instrument Serif phrase in berry |
| Numbers / code | JetBrains Mono | Credit amounts and timestamps |

Load fonts in `index.html`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
```

```css
:root {
  --font-display: 'Instrument Serif', Georgia, serif;
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;
}
```

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `display-intro` | `clamp(3.5rem, 11vw, 9rem)` / 1 | 400 serif | Intro “SkillSwap” |
| `display-hero` | `clamp(2.75rem, 7vw, 6.5rem)` / 0.95 | 800 sans, -0.03em | Hero captions |
| `display-xl` | `clamp(3rem, 6vw, 5.5rem)` / 1.02 | 400 serif | Large headlines |
| `display-lg` | `clamp(2.25rem, 4vw, 3.5rem)` / 1.08 | 400 serif | Section titles |
| `h3` | 1.5rem / 1.3 | 600 | Card titles |
| `body-lg` | 1.125rem / 1.65 | 400 | Lead paragraphs |
| `body` | 1rem / 1.6 | 400 | Default |
| `small` | 0.875rem / 1.5 | 500 | Labels and metadata |
| `caption` | 0.75rem / 1.4 | 500 | Uppercase overlines, 0.08em tracking |

Headlines use `letter-spacing: -0.02em`. Max reading width is 65ch; hero captions use a maximum of 14ch per line block. Each hero caption has one emphasized phrase in italic Instrument Serif, weight 400, color `--brand`.

## 4. Spacing, Radius and Layout

- 4px base grid. Scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Section vertical padding: 96px desktop, 64px mobile.
- Container: max 1200px, 24px side padding (16px mobile).
- Radius: sm 8px, md 12px, lg 20px, xl 28px, pill 999px.
- Grid: 12 columns desktop, 4 mobile, 24px gutters.
- Breakpoints: sm 640px, md 768px, lg 1024px, xl 1280px.
- Navbar height: 72px.
- Hero starts at the very top with no top padding. The first section after the hero also needs no extra top padding.

## 5. Components

| Component | Specification |
| --- | --- |
| Primary button | 44px high, pill radius, `--brand` fill, `--on-brand` text, hover `--brand-hover`, focus `--focus-ring` |
| Secondary button | `--surface`, 1.5px `--border-strong`, `--ink` text, hover `--bg-subtle` |
| Ghost button | Transparent, `--ink` text, hover `--bg-subtle` |
| Input | 44px high, `--surface`, 1.5px `--border-input`, 12px radius, berry focus border and ring |
| Card | `--surface`, 1px `--border`, 20px radius, `--shadow-sm`; hover lifts to `--shadow-md` and `--border-strong` |
| Highlight feature card | `--surface-pink`, 1px `--brand-soft` border |
| Skill chip | Pill, `--brand-soft` background, `--brand-ink` text, 28px high |
| Credit badge | Pill, `--credit-soft` background, `--credit` text, mono numerals |
| Pending credit badge | Pill, no fill, dashed 1.5px `--credit` border, Phosphor `Lock` icon and the word "waiting". Used for the signup bonus before email verification. |
| Verify banner | Full-width band on `--credit-soft` under the navbar, `EnvelopeSimple` icon, one sentence in `--credit-ink` and a "Resend email" ghost button. Disappears once verified. |
| Skill picker | A 44px search input (input style above) and, below it, matching skills as `--brand-soft` pill buttons with a `Plus` icon, at least 44px tall. |
| Skill row | Card (`--surface`, 1px `--border`): skill name, level select, optional note input and a `Trash` icon button, all keyboard reachable. |
| Avatar | Circle, 1px `--border-strong`, initials on `--bg-subtle` |
| Rating | Five stars, filled with a neutral warm ink or approved rating token; do not use gold |
| Modal | `--surface`, 28px radius, `--shadow-lg`, scrim `rgba(28, 21, 18, 0.45)` with 8px blur |
| Toast | `--ink` background, `--on-brand` text, 14px radius |
| Tabs | Underline style, 2px `--brand` indicator, inactive `--ink-muted` |
| Table | Header `--bg-subtle`, rows `--surface`, 1px `--border` dividers, hover `--surface-hover` |
| Skeleton | `--bg-subtle` with soft shimmer; disable shimmer under reduced motion |
| Navbar | Fixed, 72px, transparent over hero. Hidden on intro; fades in on first scroll. After hero, `--bg` at 80% opacity, 12px blur and 1px `--border`. Left: logo mark only; “SkillSwap” in Instrument Serif slides out on hover/focus and hourglass rotates 180°. On touch devices, name is always visible. Centre: links in `--ink` with growing berry underline. Right: “Join SkillSwap” primary pill. |
| Hero intro | Centered 96px logo mark (128px on md+) above “SkillSwap” in `display-intro`, over 28px blur layer with `--bg` at 40%. A 1px line fills in `--brand` as frames load. “Scroll” cue appears when ready. |
| Hero caption | `display-hero`, `--ink`, bottom-left, 12vh from bottom, max 14ch. One italic `--brand` phrase. Last caption includes primary pill CTA. One caption visible at a time. |

Every interactive element needs default, hover, focus-visible, active and disabled states. Keyboard focus must always be visible.

## 6. Key Screens

| Screen | Layout notes |
| --- | --- |
| Landing | Pinned scroll-video hero. After it: “Teach, Earn, Learn” on blush, social proof on pale blue, closing CTA on beige. |
| Auth | Cream card on beige, single column, inline validation |
| Onboarding | Stepper: basics, skills offered, skills wanted, availability. The skills steps use the skills form (picker and rows, "I can teach" and "I want to learn"). The verify banner stays visible until the email is verified. |
| Check email | Cream card on beige, one `EnvelopeSimple` icon, "We sent a link to {email}", Resend button with a 60-second countdown, a "Continue" link to onboarding |
| Verify email | Cream card on beige. Verifying, success (new credit figure counts up, link to dashboard) or expired link (resend, sign in) |
| Dashboard | Wallet summary on pastel blue, upcoming sessions, top matches |
| Discover | Filter bar and responsive match-card grid with score and mutual-match pink chip |
| Profile | Blush hero header, skill chips, availability grid and reviews |
| Booking | Side sheet: skill, date/time in both time zones, duration and credit cost preview |
| Wallet | Large credit figure on pale blue, ledger table with earn/spend coding. Before verification: `0` plus a pending credit badge ("3 credits waiting") and a verify prompt. |
| Messages | Two-pane list and thread; own bubbles `--brand-soft`, other bubbles `--surface` |

### Hero captions

Scroll progress runs from 0 to 1 across the pinned hero. Progress 0–0.08 dissolves the intro.

| Progress | Caption (italic berry phrase) |
| --- | --- |
| 0.10–0.26 | An hour for *an hour.* |
| 0.26–0.42 | Everyone knows *something.* |
| 0.42–0.58 | Find your *match.* |
| 0.58–0.74 | Book in *seconds.* |
| 0.74–0.88 | Teach an hour. *Earn an hour.* |
| 0.88–1.00 | Rated by the people *you taught.* + “Start swapping” CTA |

Copy and ranges live in `src/components/hero/captions.js`.

## 7. Imagery, Icons and Brand Assets

- Hero imagery: one video exported as WebP frames (see `ANIMATION.md`). No stock photography elsewhere.
- Hero video must use light cream, beige, blush pink, pastel blue and restrained berry. No gold, amber, bronze, copper, metallic effects, gold particles or yellow-gold grading.
- Video lighting: bright natural daylight, soft diffusion, gentle shadows, balanced exposure and calm negative space.
- Avoid dark grading, neon, heavy glow, excessive particles and visually cluttered scenes.
- Icons: `@phosphor-icons/react`, regular weight (or light for large sizes). Do not use `lucide-react`.
- Illustration: minimal line shapes in `--ink`.
- Avatars: user uploads or initials.

### Brand assets in `public/`

| File | Use |
| --- | --- |
| `logo-mark.png` | Hourglass mark, transparent; navbar and hero intro |
| `logo-full.png` | Mark + wordmark, transparent; footer only |
| `favicon.svg`, `favicon.ico`, `favicon-16.png`, `favicon-32.png`, `favicon-48.png`, `favicon-96.png` | Browser tab |
| `apple-touch-icon.png` | iOS home screen |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `site.webmanifest` | Android / PWA |

The logo may retain its original artwork colors if they are integral to the supplied brand asset. Do not extract its gold or any other logo color as a new UI token. The favicon tile may use the approved ink-and-original-mark treatment.

Set browser chrome and manifest colors to match the page:

```html
<meta name="theme-color" content="#F5EEE0" />
```

```json
{
  "background_color": "#F5EEE0",
  "theme_color": "#F5EEE0"
}
```

The intro and navbar name use Instrument Serif. The wordmark inside `logo-full.png` uses a different serif; use that asset only in the footer, never beside live display text.

## 8. Voice

Warm, plain and confident. Short sentences.

Examples:

- “Teach an hour, learn an hour.”
- “You have 2.5 credits.”
- “Verify your email to unlock 3 free credits.”
- “What can you teach? What do you want to learn?”
- “Find someone who knows what you want to learn.”

## 9. Tailwind Mapping

Tailwind v3-style configuration:

```js
export default {
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)', 'bg-subtle': 'var(--bg-subtle)', 'bg-blush': 'var(--bg-blush)', 'bg-blue': 'var(--bg-blue)',
        surface: 'var(--surface)', 'surface-pink': 'var(--surface-pink)', 'surface-blue': 'var(--surface-blue)',
        ink: 'var(--ink)', 'ink-2': 'var(--ink-2)', 'ink-muted': 'var(--ink-muted)',
        border: 'var(--border)', 'border-strong': 'var(--border-strong)', 'border-input': 'var(--border-input)',
        brand: 'var(--brand)', 'brand-hover': 'var(--brand-hover)', 'brand-soft': 'var(--brand-soft)', 'brand-ink': 'var(--brand-ink)', 'on-brand': 'var(--on-brand)',
        credit: 'var(--credit)', 'credit-soft': 'var(--credit-soft)', 'credit-ink': 'var(--credit-ink)',
      },
      fontFamily: { display: 'var(--font-display)', sans: 'var(--font-sans)', mono: 'var(--font-mono)' },
      borderRadius: { md: '12px', lg: '20px', xl: '28px' },
      boxShadow: { sm: 'var(--shadow-sm)', md: 'var(--shadow-md)', lg: 'var(--shadow-lg)', focus: 'var(--focus-ring)' },
      transitionTimingFunction: { luxe: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
};
```

In Tailwind v4, declare equivalent values in `@theme`, including `--ease-luxe: cubic-bezier(0.22, 1, 0.36, 1)` and `--shadow-focus: var(--focus-ring)`. The hero and navbar use these tokens, so they must exist in the configuration.

## 10. Final Design Rules

- No pure white or pure black.
- No gold, metallic gold, amber, bronze or copper in UI or hero-video grading.
- No gradients in UI.
- Berry is the only strong UI action accent.
- Pink and pale blue are supporting tints.
- Credits use pastel blue, not gold.
- Keep all non-hero sections calm, flat and typographic.
- Recheck contrast and responsive behavior before shipping.
