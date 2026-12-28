# API

Base path: `/api`. JSON in, JSON out. This file lists every endpoint and socket event. Security rules are in SECURITY.md. The frontend always calls `/api/...` (no `/v1`).

## 1. Conventions

| Topic | Rule |
|---|---|
| Auth | `HttpOnly` cookies (`sa_access`, `sa_refresh`). The frontend sends requests with `credentials: 'include'`. No tokens in bodies or headers. |
| CSRF | Every `POST`, `PUT`, `PATCH`, `DELETE` needs the `X-CSRF-Token` header from `GET /auth/csrf`, and the `Origin` must be the frontend. |
| Identity | The user is always the one in the cookie. Private routes use `me`, never an id. |
| Ids | MongoDB ObjectIds. A malformed id returns `400`. |
| Not yours | A resource that does not exist or does not belong to the caller returns `404`. |
| Validation | Unknown fields are rejected with `400 VALIDATION_ERROR`. |
| Pagination | `?limit=20&cursor=<opaque>` (max limit 50). Responses return `{ items, nextCursor }`. |
| Idempotency | Session requests accept an `Idempotency-Key` header (required). |
| Times | ISO 8601 UTC. |
| CORS | Only the frontend origin is allowed, with credentials. Allowed request headers: `Content-Type`, `X-CSRF-Token`, `Idempotency-Key`. The browser sends a preflight `OPTIONS` by itself; it needs no cookie and no CSRF token. See SECURITY.md section 11.1. |

Success shape: `{ "success": true, "data": ... }`

Error shape:

```json
{ "success": false, "error": { "code": "INSUFFICIENT_CREDITS", "message": "Not enough credits", "details": [] } }
```

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_ID`, `INVALID_ACTION`, `INVALID_SKILL_OWNERSHIP`, `TOKEN_INVALID` (email or reset link expired, used or unknown) |
| 401 | `UNAUTHENTICATED`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS` |
| 402 | `INSUFFICIENT_CREDITS` |
| 403 | `CSRF_INVALID`, `FORBIDDEN`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_SUSPENDED` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT`, `INVALID_TRANSITION` |
| 429 | `RATE_LIMITED` (with `Retry-After`) |
| 500 | `INTERNAL` |

Client rule: on `401 TOKEN_EXPIRED`, call `POST /auth/refresh` once (all parallel requests share that one call), then retry the original request. If refresh fails, go to login.

## 2. Auth

Public routes are marked **Public**. Everything else needs a valid access cookie.

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/auth/csrf` | Public | Sets the CSRF cookie, returns `{ csrfToken }` |
| POST | `/auth/register` | Public | `{ name, email, password }`. Validates and normalizes input, then creates the user, profile, wallet and refresh-token session in one transaction. The access JWT is generated before the transaction commits. Sets `HttpOnly` auth cookies and returns `{ user, emailSent }`. Email delivery is best-effort; failure does not invalidate the account or fail registration. A duplicate email returns `409 CONFLICT`; use login or password recovery rather than registering again. |
| POST | `/auth/login` | Public | `{ email, password }`. Sets `sa_access` and `sa_refresh`. Returns the user DTO. |
| POST | `/auth/refresh` | Refresh cookie | Rotates the refresh token. No body. |
| POST | `/auth/logout` | User | Revokes the current refresh token and clears cookies |
| POST | `/auth/logout-all` | User | Revokes every refresh token of the user |
| GET | `/auth/me` | User | Current user DTO |
| POST | `/auth/verify-email` | Public | `{ token }`. In one transaction: marks the email verified, deletes the token and grants the signup bonus once. Used, expired or unknown token: `400 TOKEN_INVALID`. Works without being signed in (a link opened on another device). |
| POST | `/auth/resend-verification` | Public | `{ email }`. Always answers the same. One email per address every 60 seconds; extra calls get the same answer and send nothing. |
| POST | `/auth/forgot-password` | Public | `{ email }`. Always answers "If that email exists, we sent a link". |
| POST | `/auth/reset-password` | Public | `{ token, password }`. Revokes all refresh tokens. |
| POST | `/auth/change-password` | User | `{ currentPassword, newPassword }`. Revokes other sessions. |

The verification email links to the **frontend** page `CLIENT_URL/verify-email?token=...`. That page fetches a CSRF token and calls `POST /auth/verify-email`. Email links and tokens are never written to logs. `EMAIL_MODE=console` does not deliver email and returns `emailSent: false`; use `DEV_AUTO_VERIFY=true` for local flows without an email provider.

## 3. Users and profiles

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/users/me` | User | Account details (name, email, verified, role) |
| PATCH | `/users/me` | User | `{ name }` only |
| DELETE | `/users/me` | User | Blocked while sessions are open. Needs `{ password }`. |
| GET | `/users/me/profile` | User | Own profile, including private fields and learning-preference IDs needed to manage them |
| PATCH | `/users/me/profile` | User | Whitelisted profile fields: headline, bio, avatarUrl, timezone, languages, availability, and `isPublic` |
| PUT | `/users/me/profile/skills` | User | Replaces the legacy approved-taxonomy skill interests used by the catalog workflow (section 3.1) |
| POST | `/users/me/learning-preferences` | User | Adds an `I Want to Learn` preference; persists separately from teaching listings |
| PATCH | `/users/me/learning-preferences/:preferenceId` | User | Updates only a preference embedded in the caller's profile |
| DELETE | `/users/me/learning-preferences/:preferenceId` | User | Deletes only a preference embedded in the caller's profile |
| GET | `/profiles/:id` | Public | Public DTO only; private profiles and profiles hidden by either user's block list return 404 |
| GET | `/profiles/:id/reviews` | User | Visible reviews of a public profile |
| GET | `/profiles/:id/reviews` | User | Visible reviews of that user |
| POST | `/users/:id/block` | User | Blocks that user for the caller |
| DELETE | `/users/:id/block` | User | Unblocks |

### 3.1 Skills form endpoint

`PUT /users/me/profile/skills`

```json
{
  "offered": [{ "skillId": "665f1c0a9e1b2a0012ab34cd", "level": "advanced", "note": "Five years of React" }],
  "wanted":  [{ "skillId": "665f1c0a9e1b2a0012ab34ce", "level": "beginner" }]
}
```

| Rule | Detail |
|---|---|
| Replace, not merge | Both arrays are required and replace the old lists. Send an empty array to clear a list. |
| Levels | `offered`: `beginner`, `intermediate`, `advanced`, `expert`. `wanted`: `beginner`, `intermediate`, `advanced`. |
| Limits | At most 10 per list. `note` (offered only) is at most 200 characters; HTML is stripped. |
| No duplicates | The same `skillId` twice in a list is rejected. A skill cannot be in both lists. |
| Real skills only | Every `skillId` must exist and be `approved`. A `pending` suggestion cannot be used yet. |
| Strict body | Unknown fields are rejected with `400 VALIDATION_ERROR`. |
| Side effects | The server rewrites `offeredSkillIds` and `wantedSkillIds` (used by matching) and clears the caller's cached match feed. |
| Response | The caller's updated own profile, including `profileComplete`. Items in `offered` and `wanted` carry `skillId`, `name`, `level` (and `note`). These catalog interests are distinct from `SkillOffering` listings and learning preferences. |

## 4. Skills and matching

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/skills?q=&limit=` | User | Search approved skills: case-insensitive "contains" match on name and aliases. An empty `q` returns the first `limit` skills (default 15, max 50). Returns `{ items: [{ id, name, category }] }`. Works before email verification. |
| POST | `/skills/suggest` | Verified | `{ name, category? }`. Creates a `pending` skill and returns `201 { id, status }`. `409 CONFLICT` if the skill or an alias already exists. Unverified users get `403 EMAIL_NOT_VERIFIED`. 5 per day. |
| GET | `/skills/offerings?q=&category=&experienceLevel=&format=&availability=&sort=&page=&limit=&ownerId=` | Public | Database-backed active teaching listings joined to public owner details. Search covers skill name, category, description, and owner name. Supports category, level, format, day, sort (`recent`, `updated`, `alphabetical`), page (default 1), and limit (default 12, max 50). Returns `{ items, skills, total, page, limit, pages, nextPage, categories }`. |
| GET | `/skills/mine` | User | The caller's active teaching listings |
| POST | `/skills` | User | Creates an owned teaching listing. Duplicate active skill names per owner return `409 CONFLICT`. |
| PATCH | `/skills/:id` | User | Updates only the caller's active listing; a foreign or missing listing returns 404 |
| DELETE | `/skills/:id` | User | Archives only the caller's active listing |
| GET | `/skills/:id` | User | One approved skill: `{ id, name, category, teacherCount }` |
| GET | `/skills/:id/teachers?limit=&cursor=` | User | Teachers of that skill as public cards (see SKILL_EXCHANGE.md section 4). Excludes the caller, blocked users (both directions), unverified, suspended and users inactive for 30 days. Ranked: mutual swap first, then rating, then response time. |
| GET | `/matches` | Verified | Ranked complementary matches from catalog interests, teaching listings, and learning preferences. Each match includes real compatibility reasons. Private, inactive, unverified, blocked, and self profiles are excluded. |

`I Can Teach` records live in the `skillOfferings` collection; `I Want to Learn` records are timestamped subdocuments in the owner's profile. They are never merged. Public offering/profile responses omit account credentials, private notes, and internal profile subdocument identifiers. Skill-offering cards support discovery and profile viewing; the existing session-creation route still requires an approved taxonomy `skillId`.

## 5. Sessions (skill swaps)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/sessions` | Verified learner | `{ teacherId, skillId, startsAt, durationMin, message }` plus `Idempotency-Key`. Holds the credits and creates the conversation, then returns `201 { session, conversationId }`. The teacher must offer the skill. One open request per learner, teacher and skill (`409 CONFLICT`). Blocked users cannot do this. |
| GET | `/sessions?status=&role=` | User | Only the caller's sessions |
| GET | `/sessions/:id` | Participant | |
| POST | `/sessions/:id/accept` | Teacher of that session | Body may include `meetingUrl` |
| POST | `/sessions/:id/decline` | Teacher of that session | |
| POST | `/sessions/:id/cancel` | Participant | `{ reason }` |
| POST | `/sessions/:id/confirm` | Participant | Confirms completion. Credits release when both confirm. |
| POST | `/sessions/:id/dispute` | Participant | `{ reason }` |

Transitions follow SYSTEM_DESIGN.md section 3. Invalid transitions return `409 INVALID_TRANSITION`.

### 5.1 Reciprocal skill-exchange proposals (no credits)

This proposal workflow is separate from `POST /sessions`: it does not reserve credits or schedule a lesson. `receiverId` is derived from the owner of `contextSkillId`; clients cannot choose the recipient. Every selected offering must be active and owned by the correct participant.

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/exchange-requests` | Verified sender | `{ contextSkillId, requestType, requestedSkillId, offeredSkillId, message? }`. `requestType` is `want_to_learn` or `will_teach`. |
| GET | `/exchange-requests/received?page=&limit=&status=` | User | Proposals addressed to the caller |
| GET | `/exchange-requests/sent?page=&limit=&status=` | User | Proposals created by the caller |
| POST | `/exchange-requests/:id/accept` | Verified receiver | Pending only. In one transaction, accepts the request and creates its single conversation; the optional intro message becomes the first saved message. |
| POST | `/exchange-requests/:id/reject` | Receiver | Pending only; does not create a conversation |
| POST | `/exchange-requests/:id/cancel` | Sender | Pending only; does not create a conversation |
| POST | `/exchange-requests/:id/complete` | Participant | Each participant confirms; status changes from `accepted` to `completed` after both confirm |

For `want_to_learn`, `requestedSkillId` must be the displayed `contextSkillId` (owned by the receiver) and `offeredSkillId` must be the sender's active teaching listing. For `will_teach`, the sender must own an active offering with the same normalized name as the displayed context skill, and `requestedSkillId` must be an active receiver-owned listing. A unique pending index prevents duplicate proposals for the same sender, receiver, requested and offered skills. Statuses are `pending`, `accepted`, `rejected`, `cancelled`, and `completed`.

## 6. Wallet (credits only)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/wallet/me` | User | `{ balance, held, available, pendingBonus }` in credit minutes |
| GET | `/wallet/me/ledger` | User | Paginated own ledger entries |

There is no endpoint that sets or edits a balance. Credits move only through session actions and admin `ADJUSTMENT` entries.

`pendingBonus` equals `SIGNUP_BONUS_MINUTES` while the email is unverified and `0` afterwards. It is only a display value: it is not a ledger entry and not part of `available`.

## 7. Reviews

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/sessions/:id/reviews` | Participant | `{ rating, tags, comment }`. One per person per session. Needs a completed or settled session. |
| GET | `/sessions/:id/reviews` | Participant | Own review and, once visible, the other's |

## 8. Chat and notifications

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/conversations` | User | Only conversations the caller is in. Each item includes the other profile, optional session and exchange summaries, `lastMessage`, per-user `unread`, and the other participant's last-read time. |
| GET | `/conversations/:id/messages?cursor=` | Participant | Newest first |
| POST | `/conversations/:id/messages` | Participant | HTTP fallback, same rules as the socket event |
| POST | `/conversations/:id/read` | Participant | Updates `lastReadAt` |
| GET | `/notifications` | User | `data: { items, unread }`; unread is the caller's total unread notification count. |
| POST | `/notifications/:id/read` | Owner | |
| POST | `/notifications/read-all` | User | |

## 9. Reports and admin

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/reports` | User | `{ targetUserId, sessionId?, reason, details }` |
| GET | `/admin/reports` | Admin | |
| POST | `/admin/reports/:id/resolve` | Admin | Writes to `auditLogs` |
| POST | `/admin/users/:id/suspend` | Admin | Needs a reason. Revokes the user's tokens. |
| POST | `/admin/sessions/:id/resolve` | Admin | Settles a dispute |
| POST | `/admin/wallets/:userId/adjust` | Admin | `ADJUSTMENT` ledger entry with a mandatory reason |

## 10. Health

These two are at the **root**, not under `/api`, because hosting platforms (Render and others) check a plain path.

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Liveness: the process is up |
| GET | `/ready` | Readiness: also checks the database connection |

They are public, return no user data, and are exempt from CSRF (they are `GET`).

## 11. Socket.io events

Connection: path `/socket.io`, authenticated by the `sa_access` cookie. In development the browser connects to its own origin (the Vite proxy forwards `/socket.io` with WebSocket upgrade). In production it connects to the API origin with `withCredentials: true`; the cookie reaches it because of `COOKIE_DOMAIN` (SECURITY.md section 5). No token in the `auth` payload or query string. The handshake `Origin` must be the frontend. The server puts each socket in `user:{id}` automatically.

**Client to server**

| Event | Payload | Rule |
|---|---|---|
| `chat:join` | `{ conversationId }` | Allowed only for participants |
| `chat:leave` | `{ conversationId }` | |
| `chat:message` | `{ conversationId, text }` | `text` max 2000. Sender comes from the socket, never the payload. |
| `chat:typing` | `{ conversationId, isTyping }` | Joined participants only; the server verifies membership and rate-limits updates |

**Server to client**

| Event | Room | Payload |
|---|---|---|
| `chat:message` | `conv:{id}` | Message DTO |
| `chat:typing` | `conv:{id}` | `{ conversationId, userId, isTyping }` |
| `chat:presence` | `conv:{id}` | Online state for authenticated participants in the conversation |
| `chat:read` | `conv:{id}` | `{ conversationId, userId, at }`, emitted after the REST read endpoint |
| `exchange:request:new` | `user:{id}` | Newly received proposal DTO |
| `exchange:request:updated` | `user:{id}` | Status update for either participant |
| `session:updated` | `user:{id}` | Session DTO |
| `wallet:updated` | `user:{id}` | `{ balance, held, available }` |
| `notification:new` | `user:{id}` | Notification DTO |
| `notification:read` | `user:{id}` | `{ conversationId }` after chat notifications are marked read |
| `error` | the socket | `{ code, message }` |