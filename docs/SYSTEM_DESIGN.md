# System Design

## 1. Requirements

### Functional

1. Users register, verify their email (this unlocks the signup credits) and sign in.
2. Users build a skill profile: skills offered, skills wanted, level, availability, timezone. Skills are added with a form that searches the skill taxonomy, and it works before the email is verified.
3. The system recommends matches using two-way skill compatibility.
4. A learner can request a session with a teacher for a chosen duration.
5. Credits move through a wallet with escrow during a session. **There is no money: users earn credits by teaching and spend them by learning.**
6. Both participants rate each other after a completed session.
7. Matched or booked users can message in real time.
8. Users who swap skills are connected: a session request creates a conversation, and both users receive live updates over Socket.io.
9. A user can only see and change their own private data. Changing an id in a URL never exposes another user's data.

### Non-Functional

| Area | Target |
|---|---|
| Availability | 99.5% for a first release |
| API latency | p95 under 300 ms for reads, under 600 ms for booking |
| Consistency | Credit operations are strongly consistent and idempotent |
| Security | See SECURITY.md. Authentication with HttpOnly cookies, CSRF protection, ownership checks on every query. |
| Scale (v1) | Up to ~50k users, ~2k concurrent socket connections |
| Accessibility | WCAG 2.1 AA, reduced-motion support |

### Out of Scope for v1

Video calling (sessions use an external meeting link), payments of any kind (the product is credit-only), native mobile apps.

## 2. Credit Model

Credits are measured in **credit minutes** internally. One hour of teaching equals 60 credit minutes. The UI shows hours (for example, 2.5 credits). Credits have no cash value and cannot be bought, sold or withdrawn.

| Rule | Default (configurable) |
|---|---|
| Earn | 1 minute taught = 1 credit minute |
| Spend | 1 minute learned = 1 credit minute |
| Signup bonus | 180 credit minutes (3 hours), granted **once, after the user verifies their email**, so new users can learn first (`SIGNUP_BONUS_MINUTES`) |
| Session durations | 30, 60, 90 minutes |
| Minimum balance to request | Must cover the full session |
| Daily earn cap | 480 credit minutes per user, anti-farming (`DAILY_EARN_CAP_MINUTES`) |

**Before verification:** the wallet shows `balance 0` and `pendingBonus 180`. The pending amount is a display value from the API, not a ledger entry. When the email is verified the server writes the `SIGNUP_BONUS` entry, adds it to `balance` in the same transaction and pushes `wallet:updated`, so the UI can show the credits arriving.

### Ledger (source of truth)

Every movement is an immutable ledger entry. The wallet document stores a cached `balance` and `held` updated in the same transaction.

| Entry type | Effect |
|---|---|
| `SIGNUP_BONUS` | + to the new user's wallet (once, after email verification) |
| `HOLD` | learner `available` decreases, `held` increases |
| `RELEASE_OUT` | held amount leaves the learner's wallet |
| `RELEASE_IN` | same amount is added to the teacher's wallet (written together with `RELEASE_OUT`) |
| `REFUND` | held amount returns to learner `available` |
| `ADJUSTMENT` | admin correction with reason |

```
available = balance - held
```

Rules:
1. All wallet writes run inside a MongoDB transaction.
2. Every entry carries an `idempotencyKey` (unique index), so retries never double-charge.
3. Entries are never updated or deleted. Corrections are new entries.
4. A nightly job verifies `wallet.balance == sum(ledger)` and alerts on drift.
5. No API sets a balance directly. Users read their own wallet only (`GET /wallet/me`).

## 3. Session State Machine

```mermaid
stateDiagram-v2
    [*] --> requested
    requested --> scheduled: teacher accepts
    requested --> declined: teacher declines
    requested --> expired: 72h no response
    requested --> cancelled: learner cancels
    scheduled --> cancelled: either cancels
    scheduled --> in_progress: start time reached
    in_progress --> completed: both confirm
    in_progress --> disputed: one party disputes
    completed --> settled: credits released
    disputed --> settled: admin resolves
    declined --> [*]
    expired --> [*]
    cancelled --> [*]
    settled --> [*]
```

| Transition | Credit action |
|---|---|
| `requested` created | `HOLD` full amount |
| `declined`, `expired`, `cancelled` by learner early | `REFUND` full |
| `cancelled` by teacher | `REFUND` full, teacher reliability score decreases |
| `cancelled` by learner under 2h before start | `REFUND` 50%, 50% released to teacher |
| `completed` | `RELEASE_OUT` and `RELEASE_IN` to teacher |
| `disputed` | Hold stays until admin resolution |

Auto-complete: if neither party disputes within 24 hours after the end time, the session completes and credits are released.

Who can trigger a transition (checked in the service from the session's own fields, never from the request body):

| Transition | Allowed caller |
|---|---|
| create (`requested`) | A verified learner who is not blocked by the teacher |
| accept, decline | The teacher of that session |
| cancel | Either participant |
| confirm, dispute | Either participant |
| settle a dispute | Admin |

## 4. Matching Algorithm

Matching returns a ranked list for the current user.

**Candidate pool:** users who teach at least one skill the current user wants, verified email, not blocked (in either direction), active in the last 30 days.

**Score (0 to 100):**

```
score = 0.40 * skillFit
      + 0.25 * reciprocity
      + 0.15 * availabilityOverlap
      + 0.15 * reputation
      + 0.05 * responsiveness
```

| Component | Definition |
|---|---|
| `skillFit` | Share of the user's wanted skills the candidate teaches, weighted by level match |
| `reciprocity` | Whether the candidate wants something the user teaches (bonus for mutual swap) |
| `availabilityOverlap` | Overlapping weekly hours after timezone normalization |
| `reputation` | Bayesian average rating, so one 5-star review does not outrank many 4.8s |
| `responsiveness` | Median time to respond to requests |

Implementation notes:
- Query with the aggregation pipeline using indexed `offeredSkillIds` and `wantedSkillIds`.
- Compute scores in the service layer for the top ~200 candidates, return a page as public DTOs only.
- Cache each user's feed for 5 minutes, invalidate when their profile changes.
- Skills use a normalized taxonomy (`skills` collection) with aliases to avoid "JS" vs "JavaScript" splits.

## 5. Ratings and Reputation

- Only participants of a `completed` or `settled` session can review, once per session per person.
- Rating 1 to 5, optional comment (max 500 chars), tags such as `clear`, `patient`, `punctual`.
- Reviews are hidden until both submit or 7 days pass, to reduce retaliation bias.
- Bayesian average: `(C * m + sum) / (C + n)` where `m` is the global mean and `C` is a prior weight (for example 5).

## 6. Messaging

- A conversation is created automatically, in the same transaction, when a session request is sent. This is what connects two users who swap skills.
- Only the two participants can read or write in it. The server checks `participants` before every join, read and send.
- Messages: text only in v1, max 2000 chars.
- Delivery: Socket.io push, persisted in MongoDB first, then emitted. The sender always comes from the authenticated socket.
- Read receipts via `lastReadAt` per participant.
- Block and report actions are available in every conversation. A block stops new messages and new session requests in both directions.
- Unverified users cannot message.

## 7. Notifications

| Event | In-app | Email |
|---|---|---|
| Session requested | Yes | Yes |
| Accepted / declined | Yes | Yes |
| Reminder 24h / 1h | Yes | Yes |
| Credits received | Yes | No |
| New message while offline | Yes | Digest only |
| Review reminder | Yes | Yes |

In-app notifications also arrive live as `notification:new` on the user's socket room.

## 8. Scaling Plan

| Stage | Change |
|---|---|
| v1 | Single Node instance, Atlas M10, in-memory rate limit |
| Growth | Stay on one instance and give it more CPU and memory. No Redis in this project. If two instances are ever needed, plan that change then: shared rate-limit store, socket adapter, job lock |
| Later | Read replicas for feed queries, search via Atlas Search, split `chat` into its own service |

Caching:
- Skill taxonomy: in-memory with 1h TTL.
- Match feed: in memory, 5 min TTL, cleared when the user's profile or skills change.
- Public profiles: no shared HTTP caching of authenticated responses (`Cache-Control: no-store`), cache on the server instead.

## 9. Failure Modes and Edge Cases

| Scenario | Handling |
|---|---|
| Double-click on "Request session" | Idempotency key per request |
| Server crash mid-transaction | Transaction aborts, nothing partial persists |
| Both users cancel simultaneously | First committed transition wins, second gets `409` |
| Teacher no-show | Learner reports, session disputed, admin refunds |
| Timezone confusion | Store UTC, display in each user's timezone, show both in booking UI |
| Credit farming via fake accounts | See SECURITY.md section 7 |
| User deletes account with held credits | Block deletion until open sessions settle |
| Stolen refresh token used after the real user refreshed | Reuse detected, the whole token family is revoked, user signs in again |
| User edits an id in the URL to open someone else's session or wallet | Service query includes the owner condition, response is `404` |
| Access token expires while a socket is open | Socket is disconnected, client refreshes and reconnects |
| CSRF token missing or wrong | `403 CSRF_INVALID`, client refetches the token once |
| Verification email never arrives | Signup still succeeds (`emailSent: false`). The user presses Resend (60-second cooldown) or configures SMTP. Email content and tokens are never written to logs. |
| Verification link clicked twice or in two tabs | One transaction, one `SIGNUP_BONUS` entry (idempotency key). The second call gets `400 TOKEN_INVALID` and the page tells the user to sign in. |
| Link opened on another device or while signed out | `POST /auth/verify-email` needs no session. The page then asks the user to sign in. |
| Skill search returns nothing | The taxonomy was not seeded. Run `npm run seed` and restart the server. |

## 10. Admin and Moderation

- Admin role can view reports, resolve disputes, suspend users and post `ADJUSTMENT` entries with a mandatory reason.
- Every admin action is written to an `auditLogs` collection. Suspending a user revokes their refresh tokens.

## 11. Authentication and Access Model

| Question | Answer |
|---|---|
| How does the server know who you are? | An `HttpOnly` access cookie (15-minute signed token). The frontend JavaScript cannot read it. |
| How do you stay signed in? | A rotating refresh token cookie scoped to `/api/auth` (7 days). |
| How are writes protected from other sites? | `X-CSRF-Token` header, `Origin` check and `SameSite=Lax`. |
| How are passwords stored? | bcrypt with salt, cost 12. |
| How is another user's data protected? | `me` routes for private data, owner conditions in every service query, DTO responses, `404` for anything not yours. |
| How are sockets protected? | Cookie-only authentication, `Origin` check, server-controlled rooms, participation checks. |
| How does the browser reach the API? | In development through the Vite proxy (one origin). In production the app and the API are on subdomains of one domain, with CORS limited to the app origin. |
| Why are there no credits right after sign up? | Credits are granted when the email is verified. Until then the wallet shows them as "waiting". Development shortcut: `DEV_AUTO_VERIFY`; `EMAIL_MODE=console` does not deliver email. See WORKFLOW.md. |

Full rules and tests: SECURITY.md. Endpoints: API.md.