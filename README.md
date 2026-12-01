# my-website

Full-stack starter with a Next.js frontend and an Express backend.

```
my-website/
├── frontend/   Next.js 16 + TypeScript + Tailwind CSS v4 (App Router, src/ dir)
└── backend/    Node + Express + TypeScript (REST API)
```

## Requirements

- Node.js 20+ (built with v22)

## Getting started

Install dependencies once per project:

```bash
cd frontend && npm install
cd ../backend && npm install
```

Then run each in its own terminal.

### Frontend

```bash
cd frontend
npm run dev
```

Runs on http://localhost:3000

### Backend

```bash
cd backend
npm run dev
```

Runs on http://localhost:4000

## API

| Method | Endpoint      | Description           |
| ------ | ------------- | --------------------- |
| GET    | `/api/health` | Health check + uptime |
| GET    | `/api/hello`  | Sample JSON response  |

Test it:

```bash
curl http://localhost:4000/api/health
```

## Calling the API from the frontend

The backend allows browser requests from `http://localhost:3000` (see `backend/.env`).
Create `frontend/.env.local` to point the frontend at it:

```
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Then in a component:

```tsx
const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hello`);
const data = await res.json();
```

## Backend scripts

| Script              | Description                          |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Start with hot reload (tsx watch)    |
| `npm run build`     | Compile TypeScript to `dist/`        |
| `npm start`         | Run the compiled build               |
| `npm run typecheck` | Type-check without emitting files    |

## Environment variables

Backend (`backend/.env`, see `.env.example`):

| Variable      | Default                 | Description                       |
| ------------- | ----------------------- | --------------------------------- |
| `PORT`        | `4000`                  | Port the API listens on           |
| `NODE_ENV`    | `development`           | Runtime environment               |
| `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated allowed origins   |

## Online payments (Bachs)

The booking is saved first (`PENDING`), then the Bachs overlay is opened. The
booking is only confirmed after a signed `collection.succeeded` webhook arrives
and the amount/currency match the stored payment.

Add these to `backend/.env`:

| Variable               | Example                          | Description                                      |
| ---------------------- | -------------------------------- | ------------------------------------------------ |
| `BACHS_API_BASE`       | `https://sandbox-api.bachs.io`   | Sandbox API. Live is `https://api.bachs.io`.     |
| `BACHS_SECRET_KEY`     | `sk_sandbox_...`                 | Server-only key. Never expose it to the client.  |
| `BACHS_WEBHOOK_SECRET` | `whsec_...`                      | From `bachs listen` (local) or the dashboard.    |
| `BACHS_CURRENCY`       | `NGN`                            | Must match the currency Bachs charges.           |
| `PUBLIC_APP_URL`       | `http://localhost:3000`          | Public HTTPS URL in production.                  |
| `PAYMENT_HOLD_MINUTES` | `30`                             | How long an unpaid booking holds its slot.       |

### Local webhooks (no public URL needed)

Run the forwarder in its own terminal while developing:

```bash
cd backend
npx -y @bachs/cli login          # once, or pass --api-key "$BACHS_SECRET_KEY"
npx -y @bachs/cli listen \
  --forward-to localhost:4000/api/webhooks/bachs \
  --events collection.succeeded,collection.failed,collection.underpaid,checkout.completed,checkout.expired
```

Copy the printed `whsec_...` into `BACHS_WEBHOOK_SECRET`, then restart the
backend (`tsx watch` reloads code but not `.env`). The forwarder secret changes
when the forwarder restarts.

The overlay works on `localhost`; `success_url` / `cancel_url` are only sent
when `PUBLIC_APP_URL` is publicly reachable, because Bachs rejects localhost
redirects.

## Booking receipt emails (Resend)

After a payment is `PAID`, the backend can email the customer a receipt with
their services, prices, appointment time, booking reference and payment
reference. Bachs still sends its own card receipt; this is the studio's
confirmation.

Add these to `backend/.env`:

| Variable         | Example                             | Description                                         |
| ---------------- | ----------------------------------- | --------------------------------------------------- |
| `RESEND_API_KEY` | `re_...`                            | Server-only Resend key. Never expose it to the client. |
| `EMAIL_FROM`     | `Stargaze <bookings@yourdomain.com>` | Must be on a domain verified in Resend.             |
| `EMAIL_REPLY_TO` | `hello@petalandlash.studio`         | Where customer replies go.                          |

While testing, `Stargaze <onboarding@resend.dev>` works, but Resend only
delivers it to the Resend account owner's email. Verify your domain in Resend
(SPF, DKIM and DMARC) before sending to real customers.

The email is sent from the `collection.succeeded` webhook after the booking is
confirmed. The payment row stores `receiptSentAt`, `receiptMessageId` and
`receiptError`, so replays and duplicate webhooks do not send it twice. A failed
send is retried after 5 minutes by a status poll, a webhook replay, or the
background sweep that runs every 10 minutes.

### Going live

1. Set `BACHS_API_BASE=https://api.bachs.io` and the live secret key.
2. Point `PUBLIC_APP_URL` at the deployed HTTPS site.
3. Register the deployed webhook URL in the Bachs dashboard and set its signing
   secret as `BACHS_WEBHOOK_SECRET`.
4. Run the Prisma migrations against Neon before deploying:
   `npx prisma migrate deploy`.
