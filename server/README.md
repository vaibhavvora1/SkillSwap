# SkillSwap Server

Node.js + Express 5 + MongoDB (Mongoose) + Socket.io backend.

## Cookie & Same-Site Deployment Note

Auth uses `HttpOnly`, `SameSite=Lax` cookies (`access_token`, `refresh_token` on `Path=/api/auth`, and `csrfSecret`).
Cookies work reliably only when the frontend and API share the same site:
- **Recommended (Vercel + Render):** Proxy `/api/*` and `/socket.io/*` from Vercel to the backend using `vercel.json` rewrites, OR
- **Subdomains:** Host the frontend at `app.yourdomain.com` and the API at `api.yourdomain.com`.

Do not switch to `SameSite=None` unless cross-site cookies are explicitly required.

## Run Locally

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

## Run Tests & Lint

```bash
cd server
npm test
npm run lint
```
# Razorpay payments and credit minutes

Set these server-only variables together to enable payments:

```env
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

Development can leave all three values empty, which disables order creation. Production startup requires all three and a Razorpay live key ID (`rzp_live_...`). Secrets stay in the backend environment; only the key ID is returned for Standard Checkout. `.env` files are ignored by Git.

Configure a Razorpay webhook for `POST https://<your-api-host>/api/payments/webhook`, using the exact `RAZORPAY_WEBHOOK_SECRET` value. Subscribe to `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, and `refund.failed`. Pending refunds are recorded separately; only processed refunds reduce net revenue and reverse purchased credits. The webhook route consumes the original raw request bytes for signature verification. Keep the Razorpay account and key mode aligned with the deployment environment.

## Payment API

- `GET /api/payments/packages` — authoritative package prices, durations, and effective hourly price.
- `POST /api/payments/create-order` — authenticated; accepts `{ "packageId": "starter" | "popular" | "best-value" }` and requires an `Idempotency-Key` header. The server returns the Razorpay key ID, INR amount in paise, and Razorpay order ID.
- `POST /api/payments/verify` — authenticated; accepts Razorpay's `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. The server verifies the signature and fetches provider payment status; only captured payments are credited.
- `POST /api/payments/webhook` — Razorpay-signed raw-body endpoint; no browser authentication or CSRF token.
- `GET /api/payments/history?page=1&limit=20` — authenticated, paginated history for the current user.
- `GET /api/payments/:orderId/status` — authenticated status by internal UUID, scoped to its owner.
- `GET /api/credits/balance` and `GET /api/credits/transactions?page=1&limit=20` — authenticated wallet summary and ledger history.

Amounts are stored as INR paise; purchased credits are stored as seconds on payment records and converted to the existing wallet's minute units when granted. Session holds use available non-purchased credits first, then purchased credits. Captured payment, wallet increment, and the unique ledger transaction are committed in one MongoDB transaction. Refund webhooks create reversal ledger entries and retain payment history; if already-consumed credits cannot be recovered, the payment record carries a `refundCreditShortfall` for review.

## Test-mode deployment check

Use Razorpay Test Mode keys and a test-mode webhook secret for local or staging work. Because Razorpay must reach the webhook over HTTPS, expose a local backend through a trusted HTTPS tunnel and configure its public `/api/payments/webhook` URL in the test-mode Dashboard. Verify capture, failure, duplicate webhook delivery, and refund events before replacing the test credentials with live credentials in production.
