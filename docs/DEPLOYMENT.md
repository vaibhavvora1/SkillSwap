# Deployment

## Quick start (local, frontend and backend together)

```bash
git clone https://github.com/vaibhavvora1/SkillSwap.git && cd SkillSwap
npm run install:all                    # root, server and client dependencies
cp server/.env.example server/.env     # fill MONGODB_URI and the two secrets
cp client/.env.example client/.env     # defaults work as they are
npm run seed                           # skills for the skills form
npm run dev                            # server on :5000, client on :5173
```

Open `http://localhost:5173` (use this exact address, not `127.0.0.1`). The Vite proxy forwards `/api` and `/socket.io` to the server. Sign up, then copy the verification link from the server terminal, or set `DEV_AUTO_VERIFY=true` in `server/.env` to skip email. Details and troubleshooting: WORKFLOW.md.

## 1. Environments

| Environment | Purpose | Notes |
|---|---|---|
| Local | Development | Local or Atlas free cluster (Atlas needed for transactions, or run a local replica set) |
| Staging | Pre-release testing | Separate Atlas cluster, separate secrets, test email inbox |
| Production | Live | Backups on, alerts on, restricted DB user |

## 2. Recommended Hosting

| Part | Option | Why |
|---|---|---|
| Client | Vercel | Fast CDN, preview deploys per PR |
| Server | Render Web Service (or AWS ECS via Docker) | Supports long-lived WebSocket connections |
| Database | MongoDB Atlas | Managed replica set, backups, transactions |
| Email | Resend, Brevo or SES (anything that offers SMTP) | Transactional email, used with `EMAIL_MODE=smtp` |
| Errors | Sentry | Client and server |

Serverless functions are not a good fit for the Socket.io server. Use a persistent Node process, and run **exactly one instance**: this project does not use Redis, so rate limits, socket rooms, caches and cron jobs all live in that one process's memory. Do not turn on auto-scaling to 2+ instances.

## 3. Environment Variables

Names must match SECURITY.md section 2: the server validates them at startup and refuses to boot if one is missing.

**Server, production (host secret settings)**

```
NODE_ENV=production
PORT=5000
CLIENT_URL=https://skillswap.example.com
MONGODB_URI=...
ACCESS_TOKEN_SECRET=...      # 32+ random bytes
CSRF_SECRET=...              # different from the access secret
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d
BCRYPT_COST=12
COOKIE_SECURE=true
COOKIE_DOMAIN=skillswap.example.com
SIGNUP_BONUS_MINUTES=180
DAILY_EARN_CAP_MINUTES=480
EMAIL_MODE=smtp
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM="SkillSwap <no-reply@skillswap.example.com>"
SENTRY_DSN=...
```

Do not set `DEV_AUTO_VERIFY` in production. There are no `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` variables: refresh tokens are random values, not JWTs.

**Server, local (`server/.env`)**

```
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=...
ACCESS_TOKEN_SECRET=...
CSRF_SECRET=...
COOKIE_SECURE=false
COOKIE_DOMAIN=
EMAIL_MODE=console           # no delivery; email content and tokens are not logged
DEV_AUTO_VERIFY=false        # true = skip email verification while building locally
```

**Client**

```
# local (client/.env): the Vite proxy forwards /api and /socket.io
VITE_API_URL=/api
VITE_SOCKET_URL=

# production
VITE_API_URL=https://api.skillswap.example.com/api
VITE_SOCKET_URL=https://api.skillswap.example.com
VITE_SENTRY_DSN=...
```

Generate each secret separately with the command in SECURITY.md section 2.

## 4. Cookies, CORS and Domains

| Setup | What to do |
|---|---|
| Local | Vite proxy, empty `COOKIE_DOMAIN`, `COOKIE_SECURE=false` |
| Production (recommended) | App on `skillswap.example.com`, API on `api.skillswap.example.com`, `COOKIE_DOMAIN=skillswap.example.com`, `COOKIE_SECURE=true`, `CLIENT_URL` set to the app origin |
| Different domains (`*.vercel.app` and `*.onrender.com`) | Not supported: cookies become third-party and `SameSite=None` is not used in this project. Add a custom domain. |

CORS is configured in `server/src/config/cors.js` (SECURITY.md section 11.1). In production the app and the API are different origins, so it is required, and `CLIENT_URL` must equal the app origin exactly.

## 5. Server Checklist

```js
app.set('trust proxy', 1);
app.use(cors(corsOptions));   // config/cors.js: mounted before rate limit, cookies and CSRF

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/ready', async (_req, res) => {
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ db: ok });
});

process.on('SIGTERM', async () => {
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
});
```

## 6. Docker (optional)

```dockerfile
# server/Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV NODE_ENV=production
EXPOSE 5000
USER node
CMD ["node", "src/server.js"]
```

## 7. CI/CD (GitHub Actions)

```yaml
name: ci
on: [push, pull_request]
jobs:
  server:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: server } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: server/package-lock.json }
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm audit --omit=dev --audit-level=high
  client:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: client } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: client/package-lock.json }
      - run: npm ci
      - run: npm run lint
      - run: npm run build
```

Deploy on merge to `main`: Vercel and Render both auto-deploy from the repo. Use preview deployments for pull requests.

## 8. Database Operations

- Enable Atlas continuous backups and test a restore before launch.
- Create a production application user with read/write only on the `skillswap` database, and no delete on `ledgerEntries` if you enforce that with a custom role.
- Allow-list only your server's IPs (or use private networking/peering).
- `autoIndex` is off in production; server startup explicitly creates user indexes, including the unique email index. Create other model indexes through deployment migrations. Startup fails if existing duplicate emails prevent the unique index; no user records are deleted automatically.
- Monitor slow queries in Atlas Performance Advisor.

## 9. Release Checklist

- [ ] Staging smoke test: sign up, request, accept, complete, review, message
- [ ] Ledger reconciliation job passes on staging data
- [ ] Environment variables set and secrets rotated from dev values
- [ ] Custom domain, HTTPS and cookie settings verified
- [ ] Email sending domain verified (SPF, DKIM)
- [ ] A real signup on staging receives the verification email, and the 3 credits appear after the link is opened
- [ ] `EMAIL_MODE=smtp` and `DEV_AUTO_VERIFY` unset
- [ ] CORS: the real frontend works with cookies; a request from another origin is blocked
- [ ] Skills seeded (`npm run seed`) and the skills form saves
- [ ] Sentry receiving events from both apps
- [ ] Lighthouse check on landing page (3D scene lazy loaded, reduced motion fallback)
- [ ] Rollback plan: previous deploy can be redeployed from the host dashboard

## 10. Suggested Build Order

1. Auth with email verification, profiles, skill taxonomy and the skills form
2. Wallet and ledger (with tests)
3. Session booking and state machine
4. Matching feed
5. Chat and notifications
6. Reviews and reputation
7. Landing page with GSAP and three.js polish
8. Admin, reports, hardening, launch