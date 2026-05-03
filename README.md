# Gear Order App

Repeatable registration system for Grab Another Gear events, retreats, and PIT cohorts.

## Run Locally

```bash
npm run dev
```

Open:

- RSVP: `http://localhost:4173/gear/living-influence-reunion/rsvp`
- PIT: `http://localhost:4173/gear/the-pit-2026/rsvp`
- Admin login: `http://localhost:4173/gear/admin/login`
- Events index: `http://localhost:4173/sponsored-events`

Local mode writes submissions to `data/orders.json`. No payment is charged. Checkout uses a mock Stripe redirect until Stripe credentials are set.

## Go Live With Real Services

1. Copy `.env.example` to `.env` in the deployment environment.
2. Set a long random `APP_SECRET`.
3. Set `PUBLIC_BASE_URL=https://grabanothergear.ai`.
4. Set `DATA_MODE=notion` or `DATA_MODE=hybrid`.
5. Add Notion database credentials:
   - `NOTION_TOKEN`
   - `NOTION_OFFERINGS_DB_ID`
   - `NOTION_ORDERS_DB_ID`
6. Add Stripe:
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - all five `STRIPE_PRICE_*` ids
7. Add Resend/Twilio/Folk credentials as available.

The required Stripe webhook URL is:

```text
https://grabanothergear.ai/api/stripe-webhook
```

## Add or Repeat an Offering

Local mode:

1. Add another object to `data/offering.json`.
2. Use a lowercase kebab-case `slug`.
3. Set the `registration` labels for the audience, date type, capacity unit, and private/sponsor copy.
4. Visit `/gear/{slug}/rsvp`.

Notion mode:

1. Add a row in the `Gear Order - Offerings` database.
2. Fill the same fields shown in `../notion-import/01-Offerings-DB.csv`.
3. Make sure `Slug` is lowercase kebab-case.
4. Visit `/gear/{slug}/rsvp`.

No code changes are required for a new offering when it follows this shape. THE PIT is included as the repeatable cohort example.

## Update Design Tokens

The visual system lives in `public/styles.css`:

- Brand color variables are at the top under `:root`.
- The paper texture and dark background are CSS gradients/SVG noise.
- Public page templates are in `src/templates.js`.

The public pages intentionally preserve the original letterpress invitation style from the `../assets` prototypes.

## Modify Email Templates

Operational email sending is in `src/integrations.js`.

Signup notifications and signup receipt emails are assembled in `server.js` in `sendSignupEmails()`. Payment confirmation copy is assembled in `sendConfirmationEmail()`. In Notion mode, the Offerings row can also carry a `Confirmation Email Template` field for future template expansion.

## Where People Are Stored

- Local/test mode stores responses in `data/orders.json`.
- Production should use Notion by setting `DATA_MODE=notion` or `DATA_MODE=hybrid` and adding `NOTION_TOKEN`, `NOTION_OFFERINGS_DB_ID`, and `NOTION_ORDERS_DB_ID`.
- The admin view is `/gear/admin/login`.

## API Surface

- `POST /api/gear-rsvp`
- `POST /api/gear-question`
- `POST /api/gear-decline`
- `POST /api/gear-quiet-cost`
- `POST /api/gear-sponsor`
- `POST /api/checkout-session`
- `POST /api/stripe-webhook`
- `POST /api/send-payment-link`
- `POST /api/admin/login`

## Notes

- Stage 1 never takes payment.
- Quiet-cost and sponsor responses are only shown in the admin dashboard.
- Stage 2 payment links are HMAC-signed and expire after 30 days.
- Admin magic links expire after 15 minutes; the browser session lasts 30 days.
