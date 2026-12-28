Architecture
1. Overview

SkillSwap is a MERN application with a REST API for request/response work and Socket.io for real-time messaging and notifications. The backend is a modular monolith: one deployable service, internally split into feature modules with clear boundaries so it can be split later if needed.

Users can book scheduled lessons with credits or propose a reciprocal listing exchange without credits. Both flows connect participants through conversations, but proposal conversations are created only after acceptance.

Data
Node.js + Express
React SPA (Vite)
React Bits + Tailwind UI
GSAP + three.js
TanStack Query
Zustand
Socket.io client
Middleware: helmet, cors,rate limit, CSRF, auth
Routes
Controllers
Services: ownership checks
Jobs: reminders,auto-complete
Socket.io server
MongoDB Atlas
Email provider

Security rules for everything below live in SECURITY.md, endpoints and socket events in API.md.

2. Frontend Architecture
Concern	Decision
Build	Vite + React 18
Routing	React Router with route-level code splitting
Server state	TanStack Query (caching, retries, invalidation)
Client state	Zustand (auth user, UI flags, socket status, CSRF token in memory only)
Forms	React Hook Form + Zod resolver
Styling	Tailwind CSS with CSS variable tokens (see DESIGN.md)
Components	React Bits (copied into src/components/reactbits), custom primitives in src/components/ui
Motion	GSAP via useGSAP; canvas scroll-video hero; three.js via @react-three/fiber only for optional lazy-loaded moments
Icons	@phosphor-icons/react
Layers
Pages: route-level screens, compose features.
Features: self-contained slices (auth, profile, matching, sessions, exchange requests, wallet, reviews, chat, notifications).
Components: shared UI primitives and React Bits wrappers.
Lib: API client, socket client, motion helpers, utilities.

Features never import from each other directly. They communicate through shared hooks, query keys or the store.

Talking to the API
The API client sends every request with credentials: 'include'. The frontend cannot read the auth cookies (they are HttpOnly) and never stores tokens anywhere.
On startup it calls GET /api/auth/csrf and keeps the returned token in the Zustand store (memory). It sends the token in X-CSRF-Token on every POST, PUT, PATCH and DELETE, and refetches it after login, logout or a CSRF_INVALID response.
On 401 TOKEN_EXPIRED it calls POST /api/auth/refresh once (parallel requests wait for that single call), then retries. If refresh fails, it clears the user and goes to /login.
The browser and the API must be same-site, because cookies need that. How they are joined is described in the next section. All runnable code (API client, Vite proxy, root scripts) is in WORKFLOW.md section 5.
Connecting the frontend and the backend
/api and /socket.io
Browserlocalhost:5173
Vite dev server(proxy)
Express + Socket.iolocalhost:5000
MongoDB Atlas
	Development	Production
Browser address	http://localhost:5173	https://skillswap.example.com
REST calls go to	/api (Vite proxy to localhost:5000)	https://api.skillswap.example.com/api
Socket.io	Same origin, /socket.io (proxy with ws: true)	https://api.skillswap.example.com, withCredentials: true
CORS	Not used with the proxy, but configured anyway	Required (two origins, one site)
Cookies	No Domain, no Secure	Domain=skillswap.example.com, Secure, __Secure- prefix
CLIENT_URL	http://localhost:5173	https://skillswap.example.com
VITE_API_URL	/api	https://api.skillswap.example.com/api
Email	EMAIL_MODE=console	EMAIL_MODE=smtp
3. Backend Architecture

Request flow:

Request -> request id -> helmet/cors -> rate limiter -> body parser -> cookie parser
        -> CSRF + Origin check -> auth (verify token, load user status)
        -> validate (Zod, strict) -> controller -> service (ownership) -> model
        -> DTO mapper -> response -> error handler
Layer	Responsibility	Rules
Routes	URL + middleware wiring	No logic
Controllers	Parse request, call service, shape the response with a DTO	No DB calls
Services	Business rules, transactions, ownership conditions	Only place that touches models
Models	Mongoose schemas, indexes	No business logic beyond validation
DTOs	Explicit mappers from documents to responses	Controllers never return raw documents
Middleware	Auth, CSRF, validation, errors, rate limits	Reusable and stateless
Jobs	Scheduled work	Idempotent
Folder layout

The full tree (client and server) is in FOLDER_STRUCTURE.md. Server summary:

server/src/
  server.js      HTTP server, Socket.io, database connection, graceful shutdown
  app.js         Express app and middleware order
  socket.js      Socket.io setup: CORS, handshake auth, rooms
  config/        env.js (zod-validated), db.js, cors.js, logger.js
  middleware/    requestId, rateLimit, csrf, auth, requireRole, validate, idempotency, error
  modules/
    <module>/    <module>.routes.js, .controller.js, .service.js, .model.js, .schema.js (zod), .dto.js
  jobs/          sessionReminders, expireRequests, autoComplete, ledgerReconcile
  utils/         AppError, asyncHandler, crypto, cookies, mailer, sanitize, schemas, withTransaction
  scripts/       seedSkills.js
Modules
Module	Owns
auth	Register, login, refresh with rotation, logout, CSRF endpoint, email verification, password reset
users	Account, profile, skill lists (PUT /users/me/profile/skills), availability, blocking
skills	Skill taxonomy, search, suggestions
matching	Match scoring and recommendation feed
sessions	Booking lifecycle and state machine (the "swap")
exchangeRequests	Reciprocal skill proposals, ownership validation and acceptance transaction
wallet	Credit ledger, escrow holds, balance
reviews	Ratings and reputation aggregates
chat	Conversations, messages, read receipts
notifications	In-app and email notifications
reports	User reports and moderation queue
admin	Disputes, suspensions, audit logs
4. Authentication and Authorization

Summary (details in SECURITY.md):

Concern	Decision
Passwords	bcrypt with salt, cost 12
Access token	Signed JWT, HS256 fixed, 15 minutes, in an HttpOnly cookie
Refresh token	Random 48 bytes from crypto, only its SHA-256 hash stored, 7 days, rotated on every use, reuse revokes the whole family
CSRF	HMAC token returned by GET /auth/csrf, sent in X-CSRF-Token, plus Origin check, plus SameSite=Lax
Identity	Always req.user.id from the token. Private routes use me.
Ownership	Every service query includes the owner condition. A miss returns 404.
Responses	DTO mappers only. Public profile never includes private fields.
5. Real-Time Layer
Socket.io on the same Express HTTP server, with its own CORS option (same single origin, credentials on), see SECURITY.md section 11.1.
Authentication at handshake uses the HttpOnly access cookie only. The Origin header must be the frontend. Suspended users are rejected.
The server joins rooms, not the client. On connect the server joins user:{id}. For chat, chat:join is accepted only after checking that the user is in conversation.participants.
The existing session workflow creates its conversation when a verified learner books and holds credits in the same transaction. The separate proposal workflow creates the conversation only when the recipient accepts; request status, conversation, optional introductory message and notification are committed together.
Messages are validated, checked for participation and blocks, saved with their notification before being emitted. `senderId` always comes from the authenticated socket or REST identity. The browser uses REST for message sends/history and Socket.io for delivery, read state, typing and online presence; reconnect rejoins the authorized room and reloads history.
Both flows push status and notification updates to authenticated user rooms. The client exposes the persisted notification inbox and unread badge.
Sockets are rate limited, limited to 10 KB per message, and disconnected when the access token expires or the refresh family is revoked.
Run a single server instance (no Redis). Socket rooms live in memory, so a second instance would split users across rooms.

Events are listed in API.md.

6. Background Jobs
Job	Trigger	Action
Session reminder	24h and 1h before start	Notification + email
Request expiry	Pending request older than 72h	Mark expired, release hold
Auto-complete	24h after end time with no dispute	Release credits to teacher
Token cleanup	Daily	Remove expired refresh tokens (also handled by the TTL index)
Ledger check	Nightly	Verify wallet.balance == sum(ledger), alert on drift

Use node-cron inside the single server instance. Jobs are idempotent, so a restart or an accidental second run changes nothing.

7. Key Data Flows
Sign up and verification
Client fetches a CSRF token, then posts name, email and password.
Server validates and normalizes the email, hashes the password with bcrypt, then in one transaction creates the user, profile, wallet (balance 0), and refresh-token record. The access JWT is generated before the transaction commits. The user is signed in (cookies set) but unverified.
After the transaction commits, the server attempts the verification email (link CLIENT_URL/verify-email?token=...). A failed send is logged without recipient, message, or token and returned as emailSent: false; it never fails the signup. If the registration response is interrupted after commit, the user recovers by logging in; retries never replace passwords or create duplicate users.
The app shows the "Check your email" screen with a Resend button (60-second cooldown) and continues to onboarding. The wallet shows 0 and "3 credits waiting" (pendingBonus).
The user opens the link. The page posts the token. In one transaction the server marks the email verified, deletes the token and writes the SIGNUP_BONUS ledger entry (180 credit minutes, idempotency key bonus:{userId}), then pushes wallet:updated.
The page refetches the user and the wallet and shows the new balance.

In development, EMAIL_MODE=console skips delivery without logging email content, while DEV_AUTO_VERIFY=true skips verification and grants the bonus at registration. Both are refused in production. Step by step with code: WORKFLOW.md.

Skills onboarding
After signup the app opens /onboarding (basics, skills offered, skills wanted, availability). It works before the email is verified.
The skills form searches GET /skills?q= (debounced), adds a row per skill with a level, and saves both lists with PUT /users/me/profile/skills.
The server checks that every skillId is an approved skill, rewrites offeredSkillIds and wantedSkillIds, and clears the user's cached match feed.
With at least one skill the profile is profileComplete. /matches needs at least one wanted skill; a user who only teaches sees no matches yet but can still be found by learners.
Login and refresh
Client fetches a CSRF token, then posts email and password.
Server sets sa_access and sa_refresh cookies and returns the user DTO.
When the access token expires, the client calls /auth/refresh. The server rotates the refresh token. A reused old token revokes the whole family.
Match to booking (the swap)
Client requests /matches.
Matching service scores candidates and returns a ranked list.
Learner opens a profile and sends a session request with an Idempotency-Key.
Server validates balance, places a credit hold, creates the session in requested and the conversation, in one transaction.
Both users get session:updated over their sockets. Teacher accepts, session moves to scheduled.
After the session, both confirm completion. The hold is released to the teacher.
Both users are prompted to rate.
8. Error Handling
Central error middleware maps errors to a consistent shape:
json
{ "success": false, "error": { "code": "INSUFFICIENT_CREDITS", "message": "Not enough credits", "details": [] } }
Operational errors use a typed AppError. Unknown errors return a generic 500 and are logged with a request id. Stack traces never reach the client.
"Not found" and "not yours" both return 404.
9. Observability
Structured logs with pino, request id on every line, credentials redacted.
/health (liveness) and /ready (DB connectivity).
Error tracking (Sentry) on client and server.
Security events (failed logins, lockouts, refresh reuse, CSRF failures) go to auditLogs.
Metrics to watch: p95 latency, 5xx and 4xx rates, ledger transaction failures, socket connections.
10. Architectural Decisions
Decision	Reason
Modular monolith	Right size for a student/startup team, simple deploys
Ledger over mutable balance	Auditable, easy to debug, resists abuse
Escrow holds	Protects both learner and teacher
HttpOnly cookies for tokens	The frontend JavaScript can never read them, so XSS cannot steal them
CSRF token plus Origin check	Cookies are sent automatically, so writes need a second proof
bcrypt for passwords, SHA-256 for refresh tokens	Passwords are low-entropy and need a slow hash. Refresh tokens are random and need fast lookup by hash.
me routes and owner conditions in services	Changing an id in a URL can never reach someone else's data
Server-controlled socket rooms	Clients cannot join rooms they do not belong to
Bonus after email verification	Makes farming credits with fake accounts harder
Lazy-loaded three.js	Keeps the initial bundle small
Vite proxy in development	The browser sees one origin, so no CORS or cookie surprises while building
Subdomains of one domain in production	Same-site cookies reach both the API and Socket.io
EMAIL_MODE=console and DEV_AUTO_VERIFY (development only)	Sign up and get credits without an email provider; both refused in production
One write path for skills	PUT /users/me/profile/skills keeps the denormalized matching arrays in sync