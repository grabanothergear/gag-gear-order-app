# Deploy the Gear Order App

This app is a plain Node web service. The easiest deploy targets are Render, Railway, Fly.io, or any VPS that can run `npm start`.

## Recommended: Render

1. Create a new GitHub repository from the contents of this `gear-order-app` folder.
2. In Render, choose **New Web Service** and connect that repository.
3. Use these settings:
   - Runtime: `Node`
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/healthz`
4. Add environment variables from `.env.example`.
5. For first test deploy, use:
   - `NODE_ENV=production`
   - `PUBLIC_BASE_URL=https://your-render-url.onrender.com`
   - `HOST=0.0.0.0`
   - `PORT=10000`
   - `DATA_MODE=local`
   - `ADMIN_EMAIL=wayne@grabanothergear.com`
   - `APP_SECRET=` a long random string
6. After the test URL works, switch to real services:
   - `PUBLIC_BASE_URL=https://grabanothergear.ai`
   - `DATA_MODE=notion` or `hybrid`
   - add Notion, Stripe, Resend, Twilio, and Folk credentials.

## Railway

1. Create a new project from GitHub.
2. Railway detects Node automatically.
3. Set start command to `npm start` if needed.
4. Add the same environment variables from `.env.example`.

## Docker

```bash
docker build -t gag-gear-order-app .
docker run --env-file .env -p 4173:4173 gag-gear-order-app
```

## URLs to Check

- `/healthz`
- `/gear/living-influence-reunion/rsvp`
- `/gear/the-pit-2026/rsvp`
- `/gear/admin/login`
- `/sponsored-events`

## Stripe Webhook

Set Stripe's webhook endpoint to:

```text
https://grabanothergear.ai/api/stripe-webhook
```

Events:

- `checkout.session.completed`
- `invoice.paid`
- `invoice.payment_failed`
- `customer.subscription.deleted`
