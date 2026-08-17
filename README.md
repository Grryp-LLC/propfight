# PropFight

Property tax intelligence for Texas homeowners. PropFight compares a home's
**market estimate** (Zillow-style AVM) against the **appraisal district's
taxable value**, shows the variance benchmarked against county and state
averages, and generates an ARB-ready protest packet.

## Product

| Area | What it does |
|---|---|
| **Variance check** (free) | Market estimate vs. taxable value, the gap in $ and %, benchmarked against the home's county and the statewide dataset average |
| **Market trends** (`/trends`) | Median taxable value, assessed $/sqft, and actual sold prices over time, per county |
| **County rankings** (`/counties`) | Which counties tax furthest above/below market, from our own dataset |
| **Protest report** (paid) | Full comparable-assessment table (Tax Code §41.43(b)(3) unequal appraisal), 18-month sales evidence, printable protest packet |
| **Dashboard** | Tracked properties with live variance chips; free = 1 property, Pro = unlimited |

### Monetization

- **Free** — variance lookups, benchmarks, 3-comp preview, 1 tracked property
- **Pro** — $9/mo or $79/yr: all comps, full sales evidence, unlimited protest
  packets and tracked properties, email alerts
- **Agent** — $29/mo or $249/yr: everything in Pro plus bulk address import
  (100 at a time) and portfolio CSV export — built for investors and agents
- **Single packet** — $29 one-time per property, no subscription

Payments run through Stripe Checkout (subscriptions + one-time payments),
with entitlements enforced server-side and synced by webhook.

### Email alerts

A daily cron (`/api/cron/alerts`, scheduled in `vercel.json`, authenticated
with `CRON_SECRET`) sends two Resend-powered emails to users who track
properties:

- **New value posted** — when the county's new tax-year figure appears for a
  tracked home (first sighting is stored silently as a baseline, so new
  signups aren't blasted).
- **Protest-season deadline** — one email per user per year (Mar 25–May 15)
  listing their tracked homes currently taxed above market estimate. This is
  the main conversion driver.

Set `RESEND_API_KEY`, `EMAIL_FROM`, and `CRON_SECRET`; without them the job
no-ops. Test with `GET /api/cron/alerts?dry=1`.

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS 4
- **Auth**: email/password (bcryptjs) with JWT session cookies (jose)
- **Payments**: Stripe Checkout, Billing Portal, webhooks
- **Database**: PostgreSQL (Neon) with `pg` driver
- **Scrapers**: Python (requests + BeautifulSoup) for CAD data, Redfin sold
  listings, and AVM estimates

## Getting Started

```bash
npm install
cp .env.example .env        # fill in at least DATABASE_URL and AUTH_SECRET

psql $DATABASE_URL -f schema.sql          # fresh database
# or, upgrading an existing v1 database:
psql $DATABASE_URL -f migrations/002_accounts_valuations.sql

npx tsx scripts/seed.ts     # demo data: 8 counties, values, AVM estimates
npm run dev
```

> The seed script generates **synthetic demo data** (including the
> county-variance profiles) so every page renders. Real deployments replace
> it with scraper output.

### Environment variables

| Var | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `AUTH_SECRET` | Session-cookie signing secret (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_APP_URL` | Public base URL, used in Stripe redirects |
| `ADMIN_API_KEY` | Key the scraper uses for `POST /api/admin/avm` |
| `STRIPE_SECRET_KEY` | Stripe API key |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for `/api/stripe/webhook` |
| `STRIPE_PRICE_PRO_MONTHLY` | Price ID: Pro monthly ($9/mo) |
| `STRIPE_PRICE_PRO_ANNUAL` | Price ID: Pro annual ($79/yr) |
| `STRIPE_PRICE_PACKET` | Price ID: one-time packet ($29) |

### Stripe setup

1. Create three prices in the Stripe dashboard (Pro monthly $9, Pro annual
   $79, Packet one-time $29) and copy their IDs into the env vars above.
   The UI displays those exact amounts, so keep them in sync.
2. Add a webhook endpoint pointing at `https://<your-domain>/api/stripe/webhook`
   subscribed to: `checkout.session.completed`,
   `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`. Copy the signing secret into
   `STRIPE_WEBHOOK_SECRET`.
3. Enable the customer Billing Portal (Settings → Billing) so "Manage
   billing" works from `/account`.

Until Stripe env vars are set, checkout endpoints return a friendly 503 and
the rest of the site works normally.

## Getting the data

Two feeds power the variance engine:

### 1. Appraisal district (taxable values)

- **Existing PCAD scraper** (`scraper/pcad_scraper_v2.py` + `refresh.py`)
  pulls Parker County records at ~1 req/sec on the Mac Studio schedule.
- **Scaling to more counties:** most Texas CADs publish bulk **appraisal
  roll exports** (certified roll CSV/fixed-width files) on their websites —
  Tarrant, Dallas, Denton, Collin and Travis all do. Importing a certified
  roll is dramatically faster and more reliable than scraping, and it's
  public record. Use `scraper/cad_roll_import.py` with a small JSON column
  mapping per CAD (see the script docstring):

  ```bash
  python scraper/cad_roll_import.py --file tarrant_roll.csv --mapping tarrant.json --dry-run
  ```

### 2. Market estimates (AVM)

`scraper/avm_refresh.py` fetches estimates and pushes them to
`POST /api/admin/avm` (authenticated with `ADMIN_API_KEY`). Three providers:

- **`rapidapi`** — real Zestimates via a RapidAPI Zillow marketplace API
  (~$10–50/mo tiers). Set `RAPIDAPI_KEY`/`RAPIDAPI_HOST`. This is the
  pragmatic path: Zillow's official API access (Bridge Interactive) is
  restricted to approved partners, and scraping zillow.com directly gets
  blocked (as the retired `zillow_sold_scraper.py` found).
- **`redfin`** — Redfin Estimate via their unofficial endpoints (free,
  best-effort; same etiquette as `redfin_sold_scraper.py`).
- **`csv`** — bulk import from a licensed AVM dataset (ATTOM, HouseCanary,
  CoreLogic) — the clean commercial option once revenue supports it.

```bash
python scraper/avm_refresh.py --provider rapidapi --batch 500
python scraper/avm_refresh.py --provider csv --csv estimates.csv
```

Estimates are stored per source/date in `avm_estimates`, and every variance
figure on the site (property page, county rankings, trends) recomputes from
the latest row automatically.

## Ambient hero video

The landing hero plays a looping nature video when
`public/media/ambient/nature-loop.mp4` exists (see the README in that
folder). Without one it renders an animated layered-wave illustration, so
the page never looks broken.

## Project layout

```
app/                  Next.js app router pages + API routes
  api/auth/*          signup / login / logout / me
  api/stripe/*        checkout, billing portal, webhook
  api/stats/*         county rankings + market trends
  api/admin/avm       scraper push endpoint (x-admin-key)
  api/property/*      search, report (entitlement-gated), protest packet
components/           nav, footer, charts (SVG), upsell, search
lib/                  db, auth/session, stripe, variance, analysis, format
migrations/           incremental SQL migrations
scraper/              Python scrapers (CAD, Redfin sold, AVM refresh)
scripts/seed.ts       multi-county demo data
```

## Disclaimers

PropFight is not affiliated with any appraisal district, Zillow, or Redfin.
Appraisal data comes from public county records; market estimates are
third-party automated valuations, not appraisals. Informational use only —
not legal, tax, or financial advice.
