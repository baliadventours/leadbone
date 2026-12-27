-- Cloudflare D1 (SQLite) schema for MapLead

CREATE TABLE IF NOT EXISTS saved_lists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'both',
  result_limit INTEGER NOT NULL DEFAULT 15,
  business_count INTEGER NOT NULL DEFAULT 0,
  email_count INTEGER NOT NULL DEFAULT 0,
  phone_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS list_businesses (
  id TEXT PRIMARY KEY,
  list_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  extra_emails_json TEXT NOT NULL DEFAULT '[]',
  website TEXT NOT NULL DEFAULT '',
  rating REAL,
  review_count INTEGER,
  google_maps_url TEXT NOT NULL DEFAULT '',
  tripadvisor_url TEXT NOT NULL DEFAULT '',
  sources_json TEXT NOT NULL DEFAULT '[]',
  socials_json TEXT NOT NULL DEFAULT '{}',
  review_snippets_json TEXT NOT NULL DEFAULT '[]',
  enriched INTEGER NOT NULL DEFAULT 0,
  enriched_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (list_id) REFERENCES saved_lists(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_list_businesses_list_id
  ON list_businesses(list_id, sort_order);

CREATE TABLE IF NOT EXISTS search_history (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  source TEXT NOT NULL,
  result_limit INTEGER NOT NULL DEFAULT 15,
  result_count INTEGER NOT NULL DEFAULT 0,
  email_count INTEGER NOT NULL DEFAULT 0,
  phone_count INTEGER NOT NULL DEFAULT 0,
  searched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_search_history_searched_at
  ON search_history(searched_at DESC);

CREATE TABLE IF NOT EXISTS exports (
  key TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('csv', 'json')),
  label TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  content_type TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_exports_created_at
  ON exports(created_at DESC);
