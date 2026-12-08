-- TikTok Intel D1 Initial Schema (Section 6 - Bang 8)
-- Designed with composite primary keys on snapshot tables and minimal secondary
-- indexes to preserve Cloudflare D1 Free tier daily write budgets.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  google_id TEXT UNIQUE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'agency')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  delta INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('TOPUP', 'HOLD', 'COMMIT', 'REFUND')),
  idempotency_key TEXT NOT NULL UNIQUE,
  ref_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  provider_ref TEXT NOT NULL UNIQUE,
  amount_vnd INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'PAID', 'FAILED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS tiktok_cache (
  key TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('MOCK', 'TIKTODAY', 'YTDLP', 'APIFY')),
  payload TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  request_id TEXT
);

CREATE TABLE IF NOT EXISTS analysis_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'RUNNING', 'DONE', 'FAILED')),
  input TEXT NOT NULL,
  result_ref TEXT,
  credit_hold_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS koc_media_kits (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  owner_user_id TEXT REFERENCES users(id),
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  verification_code TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  pricing_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS product_snapshots (
  product_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  product_name TEXT NOT NULL DEFAULT '',
  shop_name TEXT NOT NULL DEFAULT '',
  price_vnd INTEGER NOT NULL DEFAULT 0,
  commission_rate REAL NOT NULL DEFAULT 0,
  revenue_estimate INTEGER NOT NULL,
  sales_count INTEGER NOT NULL,
  recorded_date TEXT NOT NULL,
  PRIMARY KEY (product_id, recorded_date)
);

CREATE TABLE IF NOT EXISTS creator_snapshots (
  username TEXT NOT NULL,
  followers INTEGER NOT NULL,
  avg_views INTEGER NOT NULL DEFAULT 0,
  engagement_rate REAL NOT NULL DEFAULT 0,
  revenue_estimate INTEGER NOT NULL,
  recorded_date TEXT NOT NULL,
  PRIMARY KEY (username, recorded_date)
);
