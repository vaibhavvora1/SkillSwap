# Folder Structure

Monorepo with two apps. Keep them independently installable and deployable, but start them together from the root with one command (`npm run dev`, see WORKFLOW.md section 5).

```
skillswap/
├── README.md
├── package.json                # root scripts: install:all, dev, seed, lint, test (uses concurrently)
├── .gitignore                  # .env files, node_modules, dist
├── docs/                       # all .md documentation
├── client/
└── server/
```

## Client (React + Vite)

```
client/
├── index.html
├── package.json
├── vite.config.js                    # dev proxy for /api and /socket.io (WORKFLOW.md section 5)
├── tailwind.config.js
├── .env.example                      # VITE_API_URL=/api, VITE_SOCKET_URL=
├── public/
│   └── favicon.svg
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── routes/
    │   ├── index.jsx                 # route table, lazy loading
    │   └── ProtectedRoute.jsx
    ├── styles/
    │   ├── index.css                 # Tailwind layers
    │   └── tokens.css                # design tokens (DESIGN.md)
    ├── lib/
    │   ├── api.js                    # fetch client: cookies, CSRF header, single refresh, idempotency key
    │   ├── socket.js                 # Socket.io client (withCredentials)
    │   ├── gsap.js                   # plugin registration, reduced-motion helper
    │   ├── motion.js                 # duration, ease, stagger tokens
    │   ├── queryClient.js
    │   └── format.js                 # formatCredits, dates, timezones
    ├── store/
    │   ├── authStore.js              # Zustand: user, CSRF token (memory only)
    │   └── uiStore.js
    ├── components/
    │   ├── reactbits/                # copied React Bits components (kept close to upstream)
    │   ├── watermelon/               # copied Watermelon UI components (kept close to upstream)
    │   ├── ui/                       # Button, Input, Modal, SkillChip, CreditBadge, ...
    │   ├── layout/                   # Navbar, Footer, AppShell, Container, VerifyEmailBanner
    │   ├── hero/                     # HeroScroll, captions, preloadFrames, drawFrame (ANIMATION.md)
    │   ├── three/
    │   │   └── ExchangeScene.jsx     # lazy-loaded optional scene, outside the hero
    │   └── motion/
    │       └── RevealGroup.jsx
    ├── features/
    │   ├── auth/
    │   │   ├── api.js
    │   │   ├── hooks.js
    │   │   ├── LoginForm.jsx
    │   │   └── RegisterForm.jsx
    │   ├── profile/
    │   │   ├── hooks.js              # useMyProfile, useSkillSearch, useSaveSkills
    │   │   ├── skills.schema.js      # zod schema, limits, levels
    │   │   ├── SkillsForm.jsx        # the skills form (UI_COMPONENTS.md section 9)
    │   │   ├── SkillGroup.jsx        # "I can teach" / "I want to learn" list with rows
    │   │   ├── SkillPicker.jsx       # search box and result buttons
    │   │   └── SuggestSkill.jsx      # "Not listed?" prompt
    │   ├── onboarding/               # stepper; reuses SkillsForm through a shared export
    │   ├── matching/
    │   ├── sessions/
    │   ├── wallet/
    │   ├── reviews/
    │   ├── chat/
    │   └── notifications/
    ├── pages/
    │   ├── Landing.jsx
    │   ├── Login.jsx
    │   ├── Register.jsx
    │   ├── CheckEmail.jsx
    │   ├── VerifyEmail.jsx
    │   ├── Onboarding.jsx
    │   ├── Dashboard.jsx
    │   ├── Discover.jsx
    │   ├── Profile.jsx
    │   ├── Sessions.jsx
    │   ├── Wallet.jsx
    │   ├── Messages.jsx
    │   ├── Settings.jsx
    │   └── NotFound.jsx
    └── hooks/
        ├── useReducedMotion.js
        ├── useMediaQuery.js
        ├── useDebouncedValue.js
        ├── useWallet.js              # shared: used by AppShell banner and the wallet page
        └── useSocketEvent.js
```

Features never import from each other. The onboarding feature needs the skills form, so the profile feature exposes it through a shared export (`components/ui` wrapper or a re-export in `features/index.js`), not by a direct deep import.

### Routes

| Path | Page | Access |
|---|---|---|
| `/` | Landing | Public |
| `/signup` | Register | Public |
| `/login` | Login | Public |
| `/verify-email?token=` | VerifyEmail | Public (works signed out) |
| `/check-email` | CheckEmail | Signed in |
| `/explore` | Explore (skills grid) | Public to browse. **The signed-in home**: login and signup send users here, there is no forced dashboard redirect. |
| `/skills/:id` | SkillDetail (teachers of one skill) | Signed in (guests are sent to `/login` and come back) |
| `/messages/:conversationId?` | Messages (list and thread) | Signed in |
| `/onboarding` | Onboarding | Signed in. Explore shows a "add your skills" prompt while `profileComplete` is false. |
| `/profile`, `/sessions`, `/wallet`, `/settings` (and `/dashboard` if you keep it) | App pages | Signed in |

The landing page and navbar already link to `/signup`; the page file is `Register.jsx`.

## Server (Node + Express)

```
server/
├── package.json                      # scripts: dev (node --watch), start, test, lint, seed:skills
├── .env.example                      # names from SECURITY.md section 2, empty values
└── src/
    ├── server.js                     # HTTP bootstrap, database connection, graceful shutdown
    ├── app.js                        # Express app, middleware order (CORS first), routes
    ├── socket.js                     # Socket.io setup: CORS, handshake auth, rooms
    ├── config/
    │   ├── env.js                    # validated env (Zod), refuses unsafe production settings
    │   ├── db.js
    │   ├── cors.js                   # corsOptions (SECURITY.md section 11.1)
    │   └── logger.js                 # pino
    ├── middleware/
    │   ├── requestId.js
    │   ├── rateLimit.js
    │   ├── csrf.js                   # HMAC token + Origin check
    │   ├── auth.js                   # verify access token, attach req.user
    │   ├── requireRole.js
    │   ├── validate.js               # Zod wrapper for body/query/params
    │   ├── idempotency.js
    │   └── error.js                  # central error handler
    ├── modules/
    │   ├── auth/
    │   │   ├── auth.routes.js
    │   │   ├── auth.controller.js
    │   │   ├── auth.service.js       # register, login, refresh, verifyEmail, resendVerification
    │   │   ├── auth.schema.js        # Zod
    │   │   └── refreshToken.model.js
    │   ├── users/
    │   │   ├── profile.service.js    # replaceSkills and the other own-profile writes
    │   │   ├── profile.schema.js     # strict skills schema
    │   │   └── ...
    │   ├── skills/
    │   │   ├── skill.model.js
    │   │   ├── skills.service.js     # in-memory approved list, search, suggest
    │   │   └── ...
    │   ├── matching/
    │   │   ├── matching.service.js   # scoring logic
    │   │   └── ...
    │   ├── sessions/
    │   │   ├── session.stateMachine.js
    │   │   └── ...
    │   ├── wallet/
    │   │   ├── wallet.service.js     # holds, releases, refunds, grantSignupBonus
    │   │   ├── ledger.model.js
    │   │   └── ...
    │   ├── reviews/
    │   ├── chat/
    │   │   ├── chat.socket.js
    │   │   └── ...
    │   ├── notifications/
    │   ├── reports/
    │   └── admin/
    ├── jobs/
    │   ├── index.js
    │   ├── sessionReminders.job.js
    │   ├── expireRequests.job.js
    │   ├── autoComplete.job.js
    │   └── ledgerReconcile.job.js
    ├── scripts/
    │   └── seedSkills.js             # DATABASE.md section 8
    ├── utils/
    │   ├── AppError.js
    │   ├── asyncHandler.js
    │   ├── assertOwner.js
    │   ├── cookies.js                # COOKIE names, setAuthCookies, clearAuthCookies
    │   ├── crypto.js                 # tokens, sha256, csrfTokenFor, safeEqual, originOf
    │   ├── mailer.js                 # sendMail: console or SMTP (WORKFLOW.md section 4)
    │   ├── sanitize.js
    │   ├── schemas.js                # objectId, email, pagination
    │   ├── bloom.js
    │   ├── withTransaction.js
    │   └── time.js
    └── tests/
        ├── wallet.test.js
        ├── sessions.test.js
        ├── auth.test.js
        ├── signupBonus.test.js
        ├── skills.test.js
        └── cors.test.js
```

## Conventions

| Topic | Rule |
|---|---|
| Naming | `camelCase` for variables, `PascalCase` for components and models, `kebab-case` for route paths |
| Imports | Features import from `components`, `lib`, `store`, `hooks`, never from other features |
| Server layering | routes → controllers → services → models. Services own transactions |
| Env | Validate with Zod at boot, fail fast if missing or unsafe |
| Tests | Wallet, signup bonus and state machine have the highest coverage priority |
| Commits | Conventional commits (`feat:`, `fix:`, `docs:`) |
| Icons | Only `@phosphor-icons/react`, lint blocks `lucide-react` |