# Database Design

MongoDB Atlas (replica set, required for transactions). ODM: Mongoose.

## 1. Collections Overview

| Collection | Purpose |
|---|---|
| `users` | Account, auth fields, role, status |
| `profiles` | Public profile, skills offered and wanted, availability |
| `skills` | Normalized skill taxonomy |
| `skillOfferings` | User-owned, searchable active teaching listings |
| `sessions` | Booked lessons (skill swaps) |
| `wallets` | Cached balance and held credits |
| `ledgerEntries` | Immutable credit movements |
| `reviews` | Ratings per session |
| `conversations` | Chat threads |
| `messages` | Chat messages |
| `notifications` | In-app notifications |
| `refreshTokens` | Hashed refresh tokens with rotation and reuse detection |
| `reports` | User reports for moderation |
| `auditLogs` | Admin actions and security events |

## 2. Relationships

```mermaid
erDiagram
    USER ||--|| PROFILE : has
    USER ||--|| WALLET : owns
    WALLET ||--o{ LEDGER_ENTRY : records
    USER ||--o{ SESSION : "teaches or learns"
    SESSION ||--o{ REVIEW : receives
    SESSION ||--o| CONVERSATION : links
    CONVERSATION ||--o{ MESSAGE : contains
    PROFILE }o--o{ SKILL : "offers or wants"
    USER ||--o{ SKILL_OFFERING : "teaches"
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ REFRESH_TOKEN : "signs in with"
```

## 3. Schemas

### users

```js
const userSchema = new Schema({
  email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash:  { type: String, required: true, select: false },   // bcrypt, salt included, cost 12
  name:          { type: String, required: true, trim: true, maxlength: 80 },
  role:          { type: String, enum: ['user', 'admin'], default: 'user' },
  status:        { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active' },
  emailVerified: { type: Boolean, default: false },

  // one-time tokens: only the SHA-256 hash is stored, never the token
  verifyTokenHash: { type: String, select: false },
  verifyTokenExp:  { type: Date, select: false },
  resetTokenHash:  { type: String, select: false },
  resetTokenExp:   { type: Date, select: false },

  failedLogins:  { type: Number, default: 0, select: false },
  lockUntil:     { type: Date, select: false },
  passwordChangedAt: { type: Date, select: false },
  lastLoginAt:   { type: Date },
  blockedUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],   // never exposed by any API
  lastActiveAt:  { type: Date, default: Date.now },
}, { timestamps: true });
userSchema.index({ verifyTokenHash: 1 }, { sparse: true });
userSchema.index({ resetTokenHash: 1 }, { sparse: true });
```

Production disables Mongoose auto-indexing, so server startup explicitly creates the user indexes before listening. This includes the unique email index that protects concurrent registrations. Existing duplicate emails are never removed automatically; if index creation fails, resolve the duplicate records through an approved data migration before restarting.

Never returned by any API: `passwordHash`, token hashes, `failedLogins`, `lockUntil`, `blockedUserIds`, `role` (except to the user themselves and admins). Responses use DTO mappers.

### profiles

```js
const profileSchema = new Schema({
  userId:    { type: Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
  isPublic:  { type: Boolean, default: true },
  headline:  { type: String, maxlength: 120 },
  bio:       { type: String, maxlength: 1000 },
  avatarUrl: String,
  timezone:  { type: String, default: 'Asia/Kolkata' },
  languages: [String],
  offered: [{
    skillId: { type: Schema.Types.ObjectId, ref: 'Skill', required: true },
    level:   { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert'] },
    note:    { type: String, maxlength: 200 },
  }],
  wanted: [{
    skillId: { type: Schema.Types.ObjectId, ref: 'Skill', required: true },
    level:   { type: String, enum: ['beginner', 'intermediate', 'advanced'] },
  }],
  // denormalized for fast matching
  offeredSkillIds: [{ type: Schema.Types.ObjectId, index: true }],
  wantedSkillIds:  [{ type: Schema.Types.ObjectId, index: true }],
  learningPreferences: [{
    skillName:       { type: String, required: true, maxlength: 80 },
    category:        { type: String, required: true, maxlength: 40 },
    currentLevel:    { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'] },
    goals:           { type: String, maxlength: 500 },
    preferredFormat: { type: String, enum: ['Online', 'Offline', 'In Person', 'Both'] },
    availableDays:   [String],
    preferredTime:   { type: String, maxlength: 40 },
    sessionDuration: { type: String, maxlength: 40 },
    notes:           { type: String, maxlength: 500 },
  }, { timestamps: true }],
  availability: [{
    day:       { type: Number, min: 0, max: 6 },   // 0 = Sunday
    startMin:  { type: Number, min: 0, max: 1439 }, // minutes from midnight, user's timezone
    endMin:    { type: Number, min: 1, max: 1440 },
  }],
  stats: {   // written only by the server, never by a user request
    ratingAvg:      { type: Number, default: 0 },
    ratingCount:    { type: Number, default: 0 },
    sessionsTaught: { type: Number, default: 0 },
    sessionsLearned:{ type: Number, default: 0 },
    medianResponseMin: Number,
  },
}, { timestamps: true });

profileSchema.index({ 'learningPreferences.skillName': 1 });
```

The **public profile DTO** exposes only approved public information: id, name, headline, bio, avatar, public catalog interests, learning preferences without private notes or subdocument IDs, availability, rating statistics, timezone and languages. `isPublic: false` hides the profile, its offerings, public reviews and matching data. Account credentials, blocked-user IDs and refresh-token data are never exposed.

### skills

```js
const skillSchema = new Schema({
  name:     { type: String, required: true, unique: true },
  slug:     { type: String, required: true, unique: true },
  aliases:  [String],
  category: { type: String, index: true },
  status:   { type: String, enum: ['approved', 'pending'], default: 'approved' },
});
skillSchema.index({ name: 'text', aliases: 'text' });
```

### skillOfferings

Teaching listings are not taxonomy records. Each is a separate, user-owned document:

```js
const skillOfferingSchema = new Schema({
  userId:            { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skillName:          { type: String, required: true, trim: true, maxlength: 80 },
  skillNameKey:       { type: String, required: true, lowercase: true, trim: true },
  category:           { type: String, required: true, enum: CATEGORIES, index: true },
  description:        { type: String, required: true, maxlength: 1000 },
  experienceLevel:    { type: String, required: true, enum: ['Beginner', 'Intermediate', 'Advanced', 'Professional'] },
  teachingExperience: { type: String, required: true },
  preferredFormat:    { type: String, required: true, enum: ['Online', 'Offline', 'In Person', 'Both'] },
  availableDays:      [String],
  timeSlots:          [String],
  sessionDuration:    { type: String, required: true },
  exchangeWant:       { type: String, required: true },
  portfolioUrl:       String,
  status:             { type: String, enum: ['active', 'archived'], default: 'active', index: true },
}, { timestamps: true });

skillOfferingSchema.index(
  { userId: 1, skillNameKey: 1 },
  { unique: true, partialFilterExpression: { status: 'active', skillNameKey: { $type: 'string' } } },
);
```

`skillNameKey` is NFKC-normalized and case-insensitive. Archiving preserves history while freeing the name for a later active listing.

### sessions

```js
const sessionSchema = new Schema({
  teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  learnerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skillId:   { type: Schema.Types.ObjectId, ref: 'Skill', required: true },
  title:     { type: String, maxlength: 120 },
  message:   { type: String, maxlength: 500 },
  startsAt:  { type: Date, required: true },          // UTC
  durationMin: { type: Number, enum: [30, 60, 90], required: true },
  creditMin: { type: Number, required: true },        // equals durationMin by default
  meetingUrl: String,
  status: {
    type: String,
    enum: ['requested','scheduled','in_progress','completed','disputed','settled','declined','expired','cancelled'],
    default: 'requested', index: true,
  },
  confirmations: { teacher: Boolean, learner: Boolean },
  cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  cancelReason: String,
  version: { type: Number, default: 0 },              // optimistic concurrency
}, { timestamps: true });
sessionSchema.index({ teacherId: 1, startsAt: 1 });
sessionSchema.index({ learnerId: 1, startsAt: 1 });
```

### wallets

```js
const walletSchema = new Schema({
  userId:  { type: Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
  balance: { type: Number, default: 0, min: 0 },   // credit minutes
  held:    { type: Number, default: 0, min: 0 },
  earnedToday: { type: Number, default: 0 },
  earnedDay:   { type: String },                   // YYYY-MM-DD, resets daily cap
}, { timestamps: true });
```

There is no money field and no currency anywhere in the schema.

### ledgerEntries

```js
const ledgerSchema = new Schema({
  walletId:  { type: Schema.Types.ObjectId, ref: 'Wallet', required: true, index: true },
  userId:    { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: Schema.Types.ObjectId, ref: 'Session' },
  type: { type: String, enum: ['SIGNUP_BONUS','HOLD','RELEASE_OUT','RELEASE_IN','REFUND','ADJUSTMENT'], required: true },
  amount: { type: Number, required: true },        // credit minutes, always positive
  direction: { type: String, enum: ['credit','debit','hold','unhold'], required: true },
  idempotencyKey: { type: String, required: true, unique: true },
  reason: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false } });
```

Guard against updates by not exposing any update/delete method in the repository and by using a restricted database role in production (no update or delete on this collection).

### reviews

```js
const reviewSchema = new Schema({
  sessionId:  { type: Schema.Types.ObjectId, ref: 'Session', required: true },
  reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  revieweeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rating:     { type: Number, min: 1, max: 5, required: true },
  tags:       [String],
  comment:    { type: String, maxlength: 500 },
  visible:    { type: Boolean, default: false },
}, { timestamps: true });
reviewSchema.index({ sessionId: 1, reviewerId: 1 }, { unique: true });
```

### conversations and messages

```js
const conversationSchema = new Schema({
  participants: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],  // exactly 2
  sessionId:    { type: Schema.Types.ObjectId, ref: 'Session' },
  lastMessage:  { text: String, at: Date, senderId: Schema.Types.ObjectId },
  lastReadAt:   { type: Map, of: Date },
}, { timestamps: true });
conversationSchema.index({ participants: 1, updatedAt: -1 });

const messageSchema = new Schema({
  conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text:     { type: String, required: true, maxlength: 2000 },
}, { timestamps: { createdAt: true, updatedAt: false } });
messageSchema.index({ conversationId: 1, createdAt: -1 });
```

### notifications

```js
const notificationSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type:   String,
  data:   Schema.Types.Mixed,
  readAt: Date,
}, { timestamps: { createdAt: true, updatedAt: false } });
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // TTL 90 days
```

### refreshTokens

```js
const refreshTokenSchema = new Schema({
  userId:    { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  tokenHash: { type: String, required: true, unique: true },  // SHA-256 hex of the random token
  family:    { type: String, required: true, index: true },   // one family per login, for reuse detection
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  revokedReason: { type: String, enum: ['rotated', 'logout', 'logout_all', 'reuse_detected', 'password_change', 'admin'] },
  replacedByHash: String,   // hash of the token that replaced this one when rotated
  userAgent: String,
  ip:        String,
}, { timestamps: { createdAt: true, updatedAt: false } });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```

Rules:
- Only the **SHA-256 hash** is stored. The raw token exists only in the user's cookie.
- Revoked tokens stay in the collection until `expiresAt` (the TTL index removes them then), because a revoked token that shows up again is how reuse is detected.
- On reuse, set `revokedAt` and `revokedReason: 'reuse_detected'` for every token in the `family`.

### reports

```js
const reportSchema = new Schema({
  reporterId:   { type: Schema.Types.ObjectId, ref: 'User', required: true },
  targetUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId:    { type: Schema.Types.ObjectId, ref: 'Session' },
  reason:       { type: String, enum: ['harassment', 'no_show', 'spam', 'fake_account', 'unsafe', 'other'], required: true },
  details:      { type: String, maxlength: 1000 },
  status:       { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
  resolvedBy:   { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
```

### auditLogs

```js
const auditLogSchema = new Schema({
  kind:       { type: String, enum: ['admin', 'security'], required: true, index: true },
  action:     { type: String, required: true },   // e.g. LOGIN_FAILED, ACCOUNT_LOCKED, REFRESH_REUSE, CSRF_FAILED, USER_SUSPENDED
  actorId:    { type: Schema.Types.ObjectId, ref: 'User' },
  targetType: String,
  targetId:   Schema.Types.ObjectId,
  reason:     String,
  meta:       Schema.Types.Mixed,   // never contains passwords, tokens or cookies
  ip:         String,
}, { timestamps: { createdAt: true, updatedAt: false } });
auditLogSchema.index({ kind: 1, createdAt: -1 });
```

## 4. Ownership: how every query is scoped

Every service query includes the owner condition. If nothing matches, the API answers `404`.

| Collection | Owner field(s) | Query pattern |
|---|---|---|
| `users` | `_id` | `findById(req.user.id)` (never an id from the URL) |
| `profiles` | `userId` | Own: `{ userId: me }`. Others: public DTO only. |
| `wallets`, `ledgerEntries` | `userId` | `{ userId: me }` |
| `sessions` | `teacherId`, `learnerId` | `{ _id, $or: [{ teacherId: me }, { learnerId: me }] }` |
| `conversations` | `participants` | `{ _id, participants: me }` |
| `messages` | via `conversationId` | Load the conversation with the owner condition first |
| `reviews` | `reviewerId` | `{ _id, reviewerId: me }` for edits, session participation for reads |
| `notifications` | `userId` | `{ _id, userId: me }` |

## 5. Transaction Example (request a session)

```js
const session = await mongoose.startSession();
await session.withTransaction(async () => {
  const wallet = await Wallet.findOneAndUpdate(
    { userId: learnerId, $expr: { $gte: [{ $subtract: ['$balance', '$held'] }, creditMin] } },
    { $inc: { held: creditMin } },
    { new: true, session }
  );
  if (!wallet) throw new AppError('INSUFFICIENT_CREDITS', 402);

  const [created] = await Session.create([{ /* ... */ }], { session });

  await LedgerEntry.create([{
    walletId: wallet._id, userId: learnerId, sessionId: created._id,
    type: 'HOLD', direction: 'hold', amount: creditMin,
    idempotencyKey: `hold:${created._id}`,
  }], { session });

  await Conversation.create([{
    participants: [teacherId, learnerId], sessionId: created._id,
  }], { session });
});
```

## 6. Index Summary

| Collection | Index | Reason |
|---|---|---|
| users | `email` unique | Login lookup |
| users | `verifyTokenHash`, `resetTokenHash` (sparse) | One-time link lookup |
| profiles | `offeredSkillIds`, `wantedSkillIds`, `learningPreferences.skillName` | Catalog and complementary matching |
| skillOfferings | `(userId, skillNameKey)` unique for active listings; `status`, `category` | Ownership, duplicate prevention, filtered Explore |
| sessions | `(teacherId, startsAt)`, `(learnerId, startsAt)` | Dashboards, conflict checks |
| ledgerEntries | `idempotencyKey` unique | Retry safety |
| reviews | `(sessionId, reviewerId)` unique | One review per person per session |
| messages | `(conversationId, createdAt)` | Pagination |
| notifications | TTL on `createdAt` | Auto cleanup |
| refreshTokens | `tokenHash` unique, `family`, TTL on `expiresAt` | Rotation, reuse detection, cleanup |
| auditLogs | `(kind, createdAt)` | Review security events |

## 7. Data Retention

- Messages: kept while the conversation exists, deleted on account deletion.
- Ledger: retained permanently for auditability, personal fields anonymized on account deletion.
- Notifications: 90 days.
- Refresh tokens: removed on expiry.
- Audit logs: kept 1 year, then archived.