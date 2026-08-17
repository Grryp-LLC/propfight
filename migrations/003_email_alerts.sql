-- Migration 003: email alert log (deduplicates outbound alerts).
-- Run: psql $DATABASE_URL -f migrations/003_email_alerts.sql

CREATE TABLE IF NOT EXISTS email_alerts (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT REFERENCES properties(property_id),
  alert_type  TEXT NOT NULL,          -- deadline | new_value | baseline
  dedupe_key  TEXT UNIQUE NOT NULL,
  sent_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_alerts_user ON email_alerts(user_id);
