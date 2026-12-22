-- marginla domains — schema Postgres (Neon / Supabase free tier đều chạy)
-- Chạy file này một lần trong SQL editor của Neon/Supabase sau khi tạo database.

CREATE TABLE IF NOT EXISTS domains (
  id          SERIAL PRIMARY KEY,
  name        TEXT UNIQUE NOT NULL,
  category    TEXT NOT NULL DEFAULT 'brand',        -- brand | crypto | meme
  featured    BOOLEAN NOT NULL DEFAULT FALSE,
  status      TEXT NOT NULL DEFAULT 'to_launch',    -- to_launch | launched | sold | hold
  price_usd   NUMERIC,                              -- NULL = Make Offer
  doma_url    TEXT,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offers (
  id          SERIAL PRIMARY KEY,
  domain      TEXT NOT NULL,
  buyer_name  TEXT NOT NULL,
  buyer_email TEXT NOT NULL,
  amount_usd  NUMERIC NOT NULL,
  message     TEXT,
  status      TEXT NOT NULL DEFAULT 'new',          -- new | replied | negotiating | accepted | declined
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS opportunities (
  id          SERIAL PRIMARY KEY,
  domain      TEXT UNIQUE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'unknown',      -- available | registered | unknown | expiring
  score       INT NOT NULL DEFAULT 0,
  source      TEXT,                                 -- cron-scan | expiring-feed | manual
  expires_at  TIMESTAMPTZ,
  checked_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buyers (
  id          SERIAL PRIMARY KEY,
  company     TEXT NOT NULL,
  contact     TEXT,
  segment     TEXT,
  website     TEXT,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outreach (
  id          SERIAL PRIMARY KEY,
  buyer_id    INT REFERENCES buyers(id) ON DELETE SET NULL,
  domain      TEXT NOT NULL,
  stage       TEXT NOT NULL DEFAULT 'new',          -- new | contacted | replied | negotiating | closed
  last_email_at TIMESTAMPTZ,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_offers_domain ON offers(domain);
CREATE INDEX IF NOT EXISTS idx_opportunities_score ON opportunities(score DESC);
CREATE INDEX IF NOT EXISTS idx_outreach_domain ON outreach(domain);

-- Portfolio hiện tại của marginla (19 tên, To launch trên Doma)
INSERT INTO domains (name, category, featured) VALUES
  ('marginla.xyz','brand',TRUE),('marginla.bond','brand',FALSE),
  ('domainsportfolio.xyz','brand',TRUE),('domaqueen.art','brand',FALSE),
  ('bitcoinhunter.cyou','crypto',FALSE),('coin69.art','crypto',FALSE),
  ('cryptonightmare.xyz','crypto',FALSE),('cryptorank.art','crypto',TRUE),
  ('cryptoservice.art','crypto',FALSE),('f0mo.xyz','crypto',TRUE),
  ('freecredit.cyou','crypto',FALSE),('internetassets.bond','crypto',TRUE),
  ('bigmike.art','meme',FALSE),('bonerhub.bond','meme',FALSE),
  ('checute.store','meme',FALSE),('hahahaha.bond','meme',FALSE),
  ('imnotgayok.fun','meme',FALSE),('littleboner.xyz','meme',FALSE),
  ('miaporn.fun','meme',FALSE)
ON CONFLICT (name) DO NOTHING;
