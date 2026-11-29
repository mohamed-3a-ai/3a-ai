CREATE TABLE IF NOT EXISTS published_sites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sites_user ON published_sites(user_id);
