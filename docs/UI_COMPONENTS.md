# UI Components

Component strategy: **React Bits** for expressive, animated pieces; **Watermelon UI** for ready-made structural UI (components, blocks, dashboards); small custom primitives for everything else (buttons, inputs, modals). Icons come from **Phosphor**. **lucide-react is not used anywhere.**

| Library | Use it for | Avoid it for |
| --- | --- | --- |
| React Bits | Hero text, backgrounds, counters, one "wow" effect per viewport | Core app UI like forms and tables |
| Watermelon UI | Dashboard layout, tables, forms, navigation, dialogs, landing blocks | Hero effects (React Bits already covers them) |
| Custom `ui/` primitives | Anything used on 3+ pages that must match SkillSwap tokens exactly | Reinventing what a library already gives you |

Never use two libraries for the same job on the same screen.

## 1. Setup

React Bits is a copy-paste library: you add the components you need into your own codebase instead of installing a package. Pick the **TypeScript + Tailwind** (or JavaScript + Tailwind) variant to match the project, and check <https://reactbits.dev> for the current install command and the exact component names and props before you copy anything.

```bash
# one-time
npm install gsap @gsap/react three @react-three/fiber @react-three/drei
npm install @phosphor-icons/react clsx tailwind-merge
```

Put copied components in:

```
client/src/components/reactbits/    # untouched upstream copies (React Bits)
client/src/components/watermelon/   # untouched upstream copies (Watermelon UI)
client/src/components/ui/           # your own wrappers with SkillSwap tokens
```

Rules:

1. Do not edit files in `reactbits/` or `watermelon/` heavily. Wrap them in `ui/` and pass SkillSwap colors as props.
2. Override colors with tokens from DESIGN.md. Most React Bits components accept color props or CSS variables.
3. Each animated component respects `prefers-reduced-motion` (wrap or disable).
4. Use at most one "attention" effect per viewport.

## 2. Icons (replacing lucide-react)

```bash
npm install @phosphor-icons/react
```

```jsx
import { Coins, CalendarCheck, ChatCircleDots, Star, UserCircle } from '@phosphor-icons/react';

<Coins size={20} weight="regular" />
```

| Need | Phosphor icon |
| --- | --- |
| Wallet / credits | `Coins`, `Wallet` |
| Session / calendar | `CalendarCheck`, `Clock` |
| Chat | `ChatCircleDots` |
| Rating | `Star` (weight `fill` when active) |
| Profile | `UserCircle` |
| Match | `Handshake`, `ArrowsLeftRight` |
| Search / filter | `MagnifyingGlass`, `Funnel` |
| Notifications | `Bell` |
| Safety | `ShieldCheck`, `Flag`, `Prohibit` |
| Navigation | `ArrowRight`, `CaretDown`, `List`, `X` |
| Skills form | `MagnifyingGlass`, `Plus`, `Trash` |
| Email and locked credits | `EnvelopeSimple`, `Lock`, `SpinnerGap` |

Add an ESLint rule so `lucide-react` can never be imported:

```js
// .eslintrc
"no-restricted-imports": ["error", { "paths": [{ "name": "lucide-react", "message": "Use @phosphor-icons/react" }] }]
```

## 3. React Bits Component Map

Names below are the components React Bits provides at the time of writing. Confirm availability on the site, and swap for an equivalent if one is renamed.

| Screen | Component | Use |
| --- | --- | --- |
| Landing hero | **SplitText** or **BlurText** | Headline reveal |
| Landing hero | **Aurora** or **Particles** (very subtle, light colors) | Soft background wash, optional |
| Landing CTA | **Magnet** | Primary button pull effect |
| Landing steps | **AnimatedContent** / **FadeContent** | Scroll reveals |
| Landing stats | **CountUp** | Members, hours exchanged |
| Landing features | **SpotlightCard** | Feature cards with soft light follow |
| Landing testimonials | **Marquee**-style scroller | Quiet social proof |
| Navbar | **Dock** (optional, desktop) or **GooeyNav** / **PillNav** | Navigation |
| Discover | **TiltedCard** or **GlareHover** | Match cards (use sparingly) |
| Discover | **AnimatedList** | Staggered results |
| Profile | **ProfileCard** | Header card |
| Onboarding | **Stepper** | Multi-step form |
| Wallet | **CountUp** | Credit balance animation |
| Wallet | **StarBorder** | Highlight earn CTA |
| Buttons | **ClickSpark** | Tiny feedback on primary actions |
| Loading | **Shuffle** / **DecryptedText** (brand moments only) | Splash |
| Empty states | **FadeContent** | Gentle entry |

Avoid for this theme: heavy dark/neon effects (Silk, Liquid Ether, Lightning, etc.) unless recolored to the light palette and tested for performance.

## 4. Watermelon UI

[Watermelon UI](https://ui.watermelon.sh) is a React component registry for **Tailwind CSS and shadcn/ui**. Its catalog covers animated components, landing-page blocks, dashboards and templates, and it is built on React, Tailwind v4, Radix UI and Motion. Directory listings describe it as free and MIT-licensed. Confirm the license and what is free on the site before shipping, because some items in a registry can be paid.

### Setup

Watermelon runs on the shadcn toolchain, so initialise shadcn once:

```bash
npx shadcn@latest init
```

In the generated `components.json`, point the `ui` alias at the Watermelon folder. Otherwise the CLI drops files into `components/ui`, which is reserved for SkillSwap's own wrappers.

```json
{
  "aliases": {
    "components": "@/components",
    "ui": "@/components/watermelon",
    "utils": "@/lib/utils"
  }
}
```

Add each component with the exact install command shown on its page at ui.watermelon.sh. Do not guess component names. Or copy the source by hand into `components/watermelon/`.

Optional: connect the Watermelon MCP server so Claude Code can browse the registry (command from the Watermelon repo README):

```bash
claude mcp add --transport http watermelon https://mcp.watermelon.sh/mcp
```

### Where to Use It

Look in these catalog categories. Names vary, so pick the closest match on the site.

| Screen | Look for |
| --- | --- |
| Dashboard | Dashboard layout, sidebar, stat cards |
| Wallet | Data table, badges |
| Discover | Cards, filters, tabs, search input |
| Onboarding | Form components, steps |
| Booking | Dialog or sheet, calendar and date picker, select |
| Messages | List, avatar, input, scroll area |
| Landing | Landing-page blocks for features, FAQ, footer |
| Feedback | Toast, alert, skeleton, empty state |

### Rules for Using It

1. **Icons:** shadcn-style components often import `lucide-react`. After adding anything, run `grep -r "lucide-react" src` and swap each icon for a Phosphor one. The ESLint rule from section 2 fails the build if one slips through. Newer shadcn versions have an `iconLibrary` setting in `components.json`. If yours offers Phosphor, choose it, otherwise swap by hand.

   | Lucide | Phosphor |
   | --- | --- |
   | `Check` | `Check` |
   | `X` | `X` |
   | `ChevronDown` / `ChevronRight` | `CaretDown` / `CaretRight` |
   | `Search` | `MagnifyingGlass` |
   | `Menu` | `List` |
   | `Loader2` | `SpinnerGap` |
   | `MoreHorizontal` | `DotsThree` |

2. **Two animation engines:** Watermelon animates with Motion, SkillSwap uses GSAP. Leave Watermelon's internal Motion animations alone. Use GSAP for page-level motion. Never animate the same element with both. Do not import Motion in SkillSwap's own code.
3. **Reduced motion:** wrap the app once so Motion-based components respect the user setting.

   ```jsx
   import { MotionConfig } from 'motion/react';
   <MotionConfig reducedMotion="user"><App /></MotionConfig>
   ```

4. **Dark mode:** delete the generated `.dark` block. SkillSwap is light only.
5. **Review what you copy:** read the source before committing, remove unused dependencies, and check the bundle size after each addition.
6. **Wrap, don't scatter:** import Watermelon components through a wrapper in `ui/` when SkillSwap needs a fixed look or default props.

## 5. Theming Watermelon to SkillSwap Tokens

shadcn components read CSS variables such as `--primary` and `--muted`. Point those at the SkillSwap tokens from DESIGN.md so every Watermelon component matches the premium minimal light theme:

```css
/* styles/tokens.css: load after the CSS that shadcn init generates */
:root {
  --background: var(--bg);
  --foreground: var(--ink);
  --card: var(--surface);          --card-foreground: var(--ink);
  --popover: var(--surface);       --popover-foreground: var(--ink);
  --primary: var(--brand);         --primary-foreground: var(--on-brand);
  --secondary: var(--bg-subtle);   --secondary-foreground: var(--ink);
  --muted: var(--bg-subtle);       --muted-foreground: var(--ink-muted);
  --accent: var(--brand-soft);     --accent-foreground: var(--brand-ink);
  --destructive: var(--danger);
  --input: var(--border-strong);
  --ring: var(--brand);
  --radius: 0.75rem;
  /* --border is already defined by SkillSwap tokens, do not redefine it */
}
```

**Name collisions:** shadcn already uses `--accent`, `--ring`, `--muted` and `--border`. To avoid clashes, the SkillSwap berry token is named `--brand` (with `--brand-hover`, `--brand-soft`, `--brand-ink`), the focus shadow is `--focus-ring`, and the Tailwind utilities are `brand`, `brand-soft` and `ink-muted`. In SkillSwap's own code use `bg-brand`, not `bg-accent`.

Adoption checklist:

- [ ] `components.json` alias points to `components/watermelon`
- [ ] No `lucide-react` imports remain
- [ ] `.dark` block removed, `tokens.css` loads after the shadcn CSS
- [ ] Buttons, inputs and dialogs visually match DESIGN.md
- [ ] Keyboard and screen reader check on every added dialog, menu and form
- [ ] Reduced-motion check with `MotionConfig`

## 6. Custom Primitives (`components/ui`)

| Component | Notes |
| --- | --- |
| `Button` | Variants: primary, secondary, ghost, danger. Sizes: sm, md, lg. Loading state |
| `Input`, `Textarea`, `Select` | Label, hint, error slots, accessible ids |
| `SkillChip` | Level indicator, removable variant |
| `CreditBadge` | Formats minutes to hours (`150` becomes `2.5`) |
| `Avatar` | Image with initials fallback |
| `Rating` | Read-only and input modes |
| `Modal`, `Sheet` | Focus trap, ESC to close, scroll lock |
| `Toast` | Queue, auto-dismiss, `aria-live="polite"` |
| `Tabs`, `Tooltip`, `Skeleton`, `EmptyState` | Standard patterns |
| `Page`, `Section`, `Container` | Layout wrappers using spacing tokens |

Credit formatting helper:

```js
export const formatCredits = (minutes) => {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}` : hours.toFixed(1);
};
```

## 7. Example: Themed React Bits Wrapper

```jsx
// components/ui/Headline.jsx
import SplitText from '../reactbits/SplitText';

export default function Headline({ children }) {
  return (
    <h1 className="font-display text-[clamp(3rem,6vw,5.5rem)] leading-[1.02] tracking-[-0.02em] text-ink">
      <SplitText text={children} delay={40} />
    </h1>
  );
}
```

Props differ per component version. Match them to the copy you downloaded.

## 8. Accessibility Checklist

- All interactive elements are reachable and operable with the keyboard.
- Visible `:focus-visible` ring on every control.
- Icon-only buttons have `aria-label`.
- Animated text keeps the full string in the DOM for screen readers (`aria-label` on the wrapper when splitting into spans).
- Color is never the only signal (earn/spend also use +/- and text).
- Touch targets are at least 44 by 44 px.

## 9. Skills Form (add what you teach and what you want to learn)

Used in onboarding (steps 2 and 3) and on the profile page. It works before the email is verified. Saving calls `PUT /users/me/profile/skills` (API.md section 3.1). Files, each under the 150-line limit from RULES.md:

```
client/src/features/profile/
  skills.schema.js     zod schema, limits and levels
  hooks.js             useSkillSearch, useSaveSkills, useMyProfile
  SkillPicker.jsx      search box and result buttons
  SuggestSkill.jsx     "Not listed?" prompt
  SkillGroup.jsx       one list ("I can teach" or "I want to learn") with its rows
  SkillsForm.jsx       the two groups and the Save button
client/src/hooks/useDebouncedValue.js
```

How it behaves:

1. The user types in the search box. After 250 ms the app calls `GET /skills?q=`; results appear as buttons, already-chosen skills are hidden.
2. Clicking a skill adds a row with a default level. The row has a level select, an optional note (teach list only) and a remove button.
3. Limits shown in the UI: 10 per list, no duplicates, a skill cannot be in both lists. The server enforces the same rules.
4. **Save skills** sends both lists. On success the profile cache is replaced and the match feed is refetched.
5. If nothing matches, the user sees "Not listed?". Verified users can suggest the skill (it waits for approval); unverified users are told to verify first.

```js
// client/src/hooks/useDebouncedValue.js
import { useEffect, useState } from 'react';

export function useDebouncedValue(value, ms) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}
```

```js
// client/src/features/profile/skills.schema.js
// Keep in step with the server's profile.schema.js. The server version is .strict() and has no `name`.
import { z } from 'zod';

export const MAX_SKILLS = 10;
export const OFFER_LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'];
export const WANT_LEVELS = ['beginner', 'intermediate', 'advanced'];

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const unique = (rows) => new Set(rows.map((r) => r.skillId)).size === rows.length;

const offeredRow = z.object({
  skillId: objectId,
  name: z.string(),
  level: z.enum(OFFER_LEVELS),
  note: z.string().max(200).optional(),
});
const wantedRow = z.object({ skillId: objectId, name: z.string(), level: z.enum(WANT_LEVELS) });

export const skillsFormSchema = z
  .object({
    offered: z.array(offeredRow).max(MAX_SKILLS).refine(unique, 'Each skill can be added once'),
    wanted: z.array(wantedRow).max(MAX_SKILLS).refine(unique, 'Each skill can be added once'),
  })
  .refine((v) => !v.offered.some((o) => v.wanted.some((w) => w.skillId === o.skillId)), {
    path: ['wanted'],
    message: 'A skill cannot be both taught and wanted',
  });

// `name` is for display only; the server rejects unknown fields.
const withoutName = ({ name, ...row }) => row;
export const toBody = (v) => ({ offered: v.offered.map(withoutName), wanted: v.wanted.map(withoutName) });
```

```js
// client/src/features/profile/hooks.js  (TanStack Query v5)
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export const useMyProfile = () =>
  useQuery({ queryKey: ['profile', 'me'], queryFn: () => api.get('/users/me/profile') });

export const useSkillSearch = (term) =>
  useQuery({
    queryKey: ['skills', term],
    queryFn: () => api.get(`/skills?q=${encodeURIComponent(term)}&limit=15`),
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
  });

export function useSaveSkills() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.put('/users/me/profile/skills', body),
    onSuccess: (profile) => {
      queryClient.setQueryData(['profile', 'me'], profile);
      queryClient.invalidateQueries({ queryKey: ['matches'] });
    },
  });
}
```

```jsx
// client/src/features/profile/SkillPicker.jsx
import { useState } from 'react';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useSkillSearch } from './hooks';
import SuggestSkill from './SuggestSkill';

export default function SkillPicker({ label, takenIds, disabled, verified, onPick }) {
  const [text, setText] = useState('');
  const term = useDebouncedValue(text.trim(), 250);
  const { data, isFetching } = useSkillSearch(term);
  const items = (data?.items ?? []).filter((s) => !takenIds.includes(s.id));
  const inputId = `pick-${label.replace(/\W+/g, '-')}`;

  const pick = (skill) => {
    onPick(skill);
    setText('');
  };

  return (
    <div>
      <label htmlFor={inputId} className="text-sm font-medium text-ink">{label}</label>
      <div className="relative mt-2">
        <MagnifyingGlass size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input
          id={inputId}
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          placeholder={disabled ? 'You reached the limit of 10' : 'Search skills, for example React'}
          autoComplete="off"
          className="h-11 w-full rounded-md border-[1.5px] border-border-input bg-surface pl-10 pr-3 text-ink focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-60"
        />
      </div>
      <ul aria-label={`${label}: results`} className="mt-2 flex flex-wrap gap-2">
        {!disabled && items.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => pick(s)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-brand-soft px-4 text-sm text-brand-ink hover:bg-surface-pink focus-visible:shadow-focus focus-visible:outline-none">
              <Plus size={14} aria-hidden="true" /> {s.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">{isFetching ? 'Searching' : `${items.length} skills found`}</p>
      {term && !isFetching && items.length === 0 && <SuggestSkill name={term} verified={verified} />}
    </div>
  );
}
```

```jsx
// client/src/features/profile/SuggestSkill.jsx
import { useMutation } from '@tanstack/react-query';
import { api } from '../../lib/api';
import Button from '../../components/ui/Button';

export default function SuggestSkill({ name, verified }) {
  const suggest = useMutation({ mutationFn: () => api.post('/skills/suggest', { name }) });

  if (!verified) return <p className="mt-2 text-sm text-ink-muted">Not listed? Verify your email first, then you can suggest it.</p>;
  if (suggest.isSuccess) return <p role="status" className="mt-2 text-sm text-ink-2">Thanks! “{name}” is waiting for approval.</p>;
  return (
    <p className="mt-2 text-sm text-ink-2">
      Not listed?{' '}
      <Button variant="ghost" size="sm" loading={suggest.isPending} onClick={() => suggest.mutate()}>Suggest “{name}”</Button>
      {suggest.isError && <span role="alert" className="text-danger"> {suggest.error.message}</span>}
    </p>
  );
}
```

```jsx
// client/src/features/profile/SkillGroup.jsx
import { useFieldArray } from 'react-hook-form';
import { Trash } from '@phosphor-icons/react';
import { MAX_SKILLS } from './skills.schema';
import SkillPicker from './SkillPicker';

const field = 'h-11 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-ink focus-visible:shadow-focus focus-visible:outline-none';

export default function SkillGroup({ name, title, hint, form, levels, withNote, takenIds, verified }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name });
  const error = form.formState.errors[name];
  const add = (s) => append({ skillId: s.id, name: s.name, level: levels[0], note: '' });

  return (
    <fieldset className="space-y-4">
      <legend className="font-display text-[1.75rem] leading-tight text-ink">{title}</legend>
      <p className="text-sm text-ink-muted">{hint}</p>
      <SkillPicker label={`Add to “${title}”`} takenIds={takenIds} disabled={fields.length >= MAX_SKILLS} verified={verified} onPick={add} />
      <ul className="space-y-3">
        {fields.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm">
            <span className="min-w-[8rem] flex-1 font-medium text-ink">{f.name}</span>
            <select aria-label={`Level for ${f.name}`} className={field} {...form.register(`${name}.${i}.level`)}>
              {levels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            {withNote && (
              <input aria-label={`Note for ${f.name}`} placeholder="Short note (optional)" maxLength={200} className={`${field} min-w-[10rem] flex-[2]`} {...form.register(`${name}.${i}.note`)} />
            )}
            <button type="button" aria-label={`Remove ${f.name}`} onClick={() => remove(i)} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-2 hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none">
              <Trash size={20} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {fields.length === 0 && <p className="text-sm text-ink-muted">Nothing added yet.</p>}
      {error && <p role="alert" className="text-sm text-danger">{error.message ?? error.root?.message}</p>}
    </fieldset>
  );
}
```

```jsx
// client/src/features/profile/SkillsForm.jsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '../../components/ui/Button';
import SkillGroup from './SkillGroup';
import { useSaveSkills } from './hooks';
import { OFFER_LEVELS, WANT_LEVELS, skillsFormSchema, toBody } from './skills.schema';

const EMPTY = { offered: [], wanted: [] };

export default function SkillsForm({ initial = EMPTY, verified, onSaved }) {
  const form = useForm({ resolver: zodResolver(skillsFormSchema), defaultValues: initial });
  const save = useSaveSkills();
  const takenIds = [...form.watch('offered'), ...form.watch('wanted')].map((s) => s.skillId);
  const submit = form.handleSubmit((values) => save.mutate(toBody(values), { onSuccess: onSaved }));

  return (
    <form onSubmit={submit} noValidate className="space-y-12">
      <SkillGroup name="offered" title="I can teach" hint="Skills you could teach for an hour." form={form} levels={OFFER_LEVELS} withNote takenIds={takenIds} verified={verified} />
      <SkillGroup name="wanted" title="I want to learn" hint="Skills you would like a teacher for." form={form} levels={WANT_LEVELS} takenIds={takenIds} verified={verified} />
      {save.isError && <p role="alert" className="text-sm text-danger">{save.error.message}</p>}
      <Button type="submit" loading={save.isPending}>Save skills</Button>
    </form>
  );
}
```

Usage: `initial` for the profile page is built from `useMyProfile()` (`offered` and `wanted` already contain `skillId`, `name`, `level`, `note`). `verified` is `user.emailVerified` from the auth store. In onboarding, `onSaved` moves to the next step; the step needs at least one skill in total (`profileComplete`) before "Continue" is enabled.

Skills form accessibility: every control has a label or `aria-label`; results are real buttons reachable with Tab; the result count is announced through a polite live region; errors use `role="alert"`; touch targets are at least 44 px; nothing depends on colour alone.

## 10. Email Verification UI (credits after sign up)

Flow and server steps are in WORKFLOW.md. Screens (layout in DESIGN.md section 6):

| Piece | File | Behavior |
| --- | --- | --- |
| Verify banner | `components/layout/VerifyEmailBanner.jsx` | Shown in `AppShell` while `pendingBonus > 0`. Text: "Verify your email to unlock 3 free credits." Link to `/check-email`. |
| Check email page | `pages/CheckEmail.jsx` | Shows the email address, a Resend button with a 60-second countdown, a Continue link. In development it also says the link is in the server terminal. |
| Verify email page | `pages/VerifyEmail.jsx` | Reads `?token=`, posts it **once**, then refetches the user and the wallet. Handles success and `TOKEN_INVALID`. |
| Wallet pending state | `features/wallet` | `0` and a pending credit badge ("3 credits waiting") while `pendingBonus > 0`. |

```jsx
// client/src/components/layout/VerifyEmailBanner.jsx
import { EnvelopeSimple } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { formatCredits } from '../../lib/format';

export default function VerifyEmailBanner({ pendingBonus }) {
  if (!pendingBonus) return null;
  return (
    <div role="status" className="border-b border-border bg-credit-soft">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 py-3 md:px-6">
        <EnvelopeSimple size={20} aria-hidden="true" className="text-credit" />
        <p className="flex-1 text-sm text-credit-ink">
          Verify your email to unlock <strong className="font-mono">{formatCredits(pendingBonus)}</strong> free credits.
        </p>
        <Link to="/check-email" className="inline-flex h-11 items-center rounded-full px-4 text-sm font-medium text-ink hover:bg-bg-subtle focus-visible:shadow-focus focus-visible:outline-none">
          Resend email
        </Link>
      </div>
    </div>
  );
}
```

```jsx
// client/src/pages/CheckEmail.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Button from '../components/ui/Button';

const COOLDOWN_SECONDS = 60;

export default function CheckEmail() {
  const email = useAuthStore((s) => s.user?.email);
  const [wait, setWait] = useState(0);
  const resend = useMutation({
    mutationFn: () => api.post('/auth/resend-verification', { email }),
    onSuccess: () => setWait(COOLDOWN_SECONDS),
  });

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  return (
    <main className="mx-auto max-w-md rounded-xl border border-border bg-surface p-8 shadow-md">
      <h1 className="font-display text-[2.25rem] leading-tight text-ink">Check your email</h1>
      <p className="mt-3 text-ink-2">We sent a link to <strong>{email}</strong>. Open it to unlock your free credits.</p>
      {import.meta.env.DEV && <p className="mt-3 text-sm text-ink-muted">For local testing without email, enable DEV_AUTO_VERIFY on the server.</p>}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button variant="secondary" disabled={wait > 0} loading={resend.isPending} onClick={() => resend.mutate()}>
          {wait > 0 ? `Resend in ${wait}s` : 'Resend email'}
        </Button>
        <Link to="/onboarding" className="text-sm font-medium text-brand underline-offset-4 hover:underline">Continue setting up</Link>
      </div>
      {resend.isSuccess && <p role="status" className="mt-4 text-sm text-ink-2">If that address can receive email, a new link is on its way.</p>}
    </main>
  );
}
```

```jsx
// client/src/pages/VerifyEmail.jsx
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function VerifyEmail() {
  const token = useSearchParams()[0].get('token');
  const queryClient = useQueryClient();
  const started = useRef(false); // React Strict Mode runs effects twice; the link works only once
  const verify = useMutation({ mutationFn: () => api.post('/auth/verify-email', { token }) });

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    verify.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['wallet'] });
        api.get('/auth/me').then(useAuthStore.getState().setUser).catch(() => {}); // not signed in here: fine
      },
    });
  }, [token]);

  let body = <p role="status">Verifying your email...</p>;
  if (!token || verify.isError) {
    body = (
      <>
        <p role="alert">This link is expired or was already used.</p>
        <p className="mt-2">If you already verified, <Link to="/login" className="text-brand underline">sign in</Link>. Otherwise <Link to="/check-email" className="text-brand underline">ask for a new link</Link>.</p>
      </>
    );
  }
  if (verify.isSuccess) {
    body = (
      <>
        <p role="status">Email verified. Your free credits have been added.</p>
        <p className="mt-2"><Link to="/dashboard" className="text-brand underline">Go to your dashboard</Link></p>
      </>
    );
  }

  return (
    <main className="mx-auto max-w-md rounded-xl border border-border bg-surface p-8 text-ink-2 shadow-md">
      <h1 className="font-display text-[2.25rem] leading-tight text-ink">Email verification</h1>
      <div className="mt-4">{body}</div>
    </main>
  );
}
```
