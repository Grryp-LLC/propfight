-- PropFight schema for Neon Postgres

CREATE TABLE properties (
  property_id       TEXT PRIMARY KEY,
  geo_id            TEXT,
  owner_name        TEXT,
  situs_address     TEXT,
  situs_city        TEXT,
  situs_zip         TEXT,
  legal_description TEXT,
  acres             NUMERIC,
  land_sqft         INTEGER,
  improvement_sqft  INTEGER,
  year_built        INTEGER,
  building_class    TEXT,
  subdivision       TEXT,
  county            TEXT DEFAULT 'Parker',
  cad               TEXT DEFAULT 'PARKERCAD',
  scraped_at        TIMESTAMPTZ,
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_properties_county ON properties(county);

CREATE TABLE property_values (
  id                SERIAL PRIMARY KEY,
  property_id       TEXT NOT NULL REFERENCES properties(property_id),
  year              INTEGER NOT NULL,
  land_value        NUMERIC,
  improvement_value NUMERIC,
  total_appraised   NUMERIC,
  market_value      NUMERIC,
  total_taxable     NUMERIC,
  UNIQUE(property_id, year)
);

CREATE TABLE property_sales (
  id                SERIAL PRIMARY KEY,
  property_id       TEXT NOT NULL REFERENCES properties(property_id),
  grantor           TEXT,
  grantee           TEXT,
  sale_date         DATE,
  deed_vol          TEXT,
  deed_page         TEXT,
  sale_price        NUMERIC
);

CREATE TABLE property_exemptions (
  id                SERIAL PRIMARY KEY,
  property_id       TEXT NOT NULL REFERENCES properties(property_id),
  year              INTEGER,
  exemption_type    TEXT,
  exemption_amount  NUMERIC
);

CREATE TABLE market_sales (
  id                  SERIAL PRIMARY KEY,
  zpid                TEXT UNIQUE,
  address             TEXT,
  city                TEXT,
  zip                 TEXT,
  sale_price          NUMERIC,
  sale_date           DATE,
  sqft                INTEGER,
  bedrooms            INTEGER,
  bathrooms           NUMERIC,
  year_built          INTEGER,
  lot_size            NUMERIC,
  home_type           TEXT,
  matched_property_id TEXT REFERENCES properties(property_id),
  source              TEXT DEFAULT 'zillow',
  scraped_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_market_sales_matched ON market_sales(matched_property_id) WHERE matched_property_id IS NOT NULL;
CREATE INDEX idx_market_sales_zip ON market_sales(zip);
CREATE INDEX idx_market_sales_date ON market_sales(sale_date);

-- ============================================================
-- v2: valuations, accounts, billing
-- ============================================================

-- Automated valuation model (AVM) estimates: Zillow Zestimate,
-- Redfin Estimate, or manually entered values. One row per
-- property/source/date so history is preserved.
CREATE TABLE avm_estimates (
  id            SERIAL PRIMARY KEY,
  property_id   TEXT NOT NULL REFERENCES properties(property_id),
  source        TEXT NOT NULL DEFAULT 'zillow',  -- zillow | redfin | manual
  estimate      NUMERIC NOT NULL,
  estimate_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(property_id, source, estimate_date)
);

CREATE INDEX idx_avm_property ON avm_estimates(property_id);

CREATE TABLE users (
  id                     SERIAL PRIMARY KEY,
  email                  TEXT UNIQUE NOT NULL,
  password_hash          TEXT NOT NULL,
  name                   TEXT,
  plan                   TEXT NOT NULL DEFAULT 'free',  -- free | pro
  stripe_customer_id     TEXT,
  stripe_subscription_id TEXT,
  subscription_status    TEXT,          -- active | trialing | past_due | canceled
  current_period_end     TIMESTAMPTZ,
  created_at             TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_stripe_customer ON users(stripe_customer_id);

CREATE TABLE saved_properties (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties(property_id),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, property_id)
);

CREATE INDEX idx_saved_user ON saved_properties(user_id);

-- One-time purchases (e.g. a single protest packet without a subscription)
CREATE TABLE purchases (
  id                SERIAL PRIMARY KEY,
  user_id           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  property_id       TEXT REFERENCES properties(property_id),
  stripe_session_id TEXT UNIQUE,
  product           TEXT NOT NULL,     -- protest_packet
  amount_cents      INTEGER,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_purchases_user ON purchases(user_id);

-- Outbound email alert log (deduplication)
CREATE TABLE email_alerts (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT REFERENCES properties(property_id),
  alert_type  TEXT NOT NULL,          -- deadline | new_value | baseline
  dedupe_key  TEXT UNIQUE NOT NULL,
  sent_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_email_alerts_user ON email_alerts(user_id);
