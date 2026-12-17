-- Jadual KHAS untuk sistem demo (DEMO_MODE=1). JANGAN jalankan pada DB production.
-- Worker demo mencipta jadual ini sendiri semasa permulaan pertama; fail ini untuk rujukan dan ujian.
CREATE TABLE IF NOT EXISTS demo_files (
  id TEXT PRIMARY KEY,
  jenis TEXT,
  mime TEXT NOT NULL,
  saiz INTEGER NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS demo_outbox (
  id TEXT PRIMARY KEY,
  kepada TEXT NOT NULL,
  subjek TEXT NOT NULL,
  teks TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_demo_outbox_masa ON demo_outbox(created_at);
CREATE TABLE IF NOT EXISTS demo_tx (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  amount TEXT NOT NULL,
  status INTEGER NOT NULL,
  bank TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_demo_tx_order ON demo_tx(order_number);
CREATE TABLE IF NOT EXISTS demo_rate (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS demo_meta (
  kunci TEXT PRIMARY KEY,
  nilai TEXT
);
