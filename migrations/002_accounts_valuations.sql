-- Migration 002: AVM estimates, user accounts, saved properties, purchases.
-- Run against an existing v1 database:  psql $DATABASE_URL -f migrations/002_accounts_valuations.sql

ALTER TABLE properties ADD COLUMN IF NOT EXISTS county TEXT DEFAULT 'Parker';
CREATE INDEX IF NOT EXISTS idx_properties_county ON properties(county);

CREATE TABLE IF NOT EXISTS avm_estimates (
  id            SERIAL PRIMARY KEY,
  property_id   TEXT NOT NULL REFERENCES properties(property_id),
  source        TEXT NOT NULL DEFAULT 'zillow',
  estimate      NUMERIC NOT NULL,
  estimate_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(property_id, source, estimate_date)
);

CREATE INDEX IF NOT EXISTS idx_avm_property ON avm_estimates(property_id);

CREATE TABLE IF NOT EXISTS users (
  id                     SERIAL PRIMARY KEY,
  email                  TEXT UNIQUE NOT NULL,
  password_hash          TEXT NOT NULL,
  name                   TEXT,
  plan                   TEXT NOT NULL DEFAULT 'free',
  stripe_customer_id     TEXT,
  stripe_subscription_id TEXT,
  subscription_status    TEXT,
  current_period_end     TIMESTAMPTZ,
  created_at             TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);

CREATE TABLE IF NOT EXISTS saved_properties (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties(property_id),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, property_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_properties(user_id);

CREATE TABLE IF NOT EXISTS purchases (
  id                SERIAL PRIMARY KEY,
  user_id           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  property_id       TEXT REFERENCES properties(property_id),
  stripe_session_id TEXT UNIQUE,
  product           TEXT NOT NULL,
  amount_cents      INTEGER,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchases_user ON purchases(user_id);
