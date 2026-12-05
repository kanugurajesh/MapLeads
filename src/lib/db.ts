import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isDemoDeployment, seedDemo } from "./demo";

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS searches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT NOT NULL,
  spec TEXT NOT NULL,
  location_label TEXT,
  status TEXT NOT NULL DEFAULT 'running',
  message TEXT,
  requests_used INTEGER NOT NULL DEFAULT 0,
  tiles_done INTEGER NOT NULL DEFAULT 0,
  tiles_queued INTEGER NOT NULL DEFAULT 0,
  found INTEGER NOT NULL DEFAULT 0,
  tiles TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  lat REAL,
  lng REAL,
  phone TEXT,
  intl_phone TEXT,
  website TEXT,
  maps_uri TEXT,
  types TEXT,
  primary_type TEXT,
  category TEXT,
  rating REAL,
  review_count INTEGER,
  price_level TEXT,
  business_status TEXT,
  hours TEXT,
  locality TEXT,
  postal_code TEXT,
  region TEXT,
  country TEXT,
  details TEXT,
  fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS search_results (
  search_id INTEGER NOT NULL REFERENCES searches(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL REFERENCES places(id),
  position INTEGER NOT NULL,
  PRIMARY KEY (search_id, place_id)
);

CREATE TABLE IF NOT EXISTS enrichment (
  place_id TEXT PRIMARY KEY REFERENCES places(id),
  status TEXT NOT NULL,
  emails TEXT NOT NULL DEFAULT '[]',
  socials TEXT NOT NULL DEFAULT '{}',
  phones TEXT NOT NULL DEFAULT '[]',
  error TEXT,
  crawled_at TEXT
);

CREATE TABLE IF NOT EXISTS ai_insights (
  place_id TEXT NOT NULL REFERENCES places(id),
  profile_hash TEXT NOT NULL,
  score INTEGER NOT NULL,
  reason TEXT,
  pitch TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (place_id, profile_hash)
);

CREATE TABLE IF NOT EXISTS lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS list_items (
  list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL REFERENCES places(id),
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (list_id, place_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_usage (
  day TEXT NOT NULL,
  sku TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, sku)
);
`;

const globalForDb = globalThis as unknown as { __mapleadsDb?: Database.Database };

export function openDb(file?: string): Database.Database {
  const target = file ?? process.env.MAPLEADS_DB ?? defaultDbPath();
  if (target !== ":memory:") fs.mkdirSync(path.dirname(target), { recursive: true });
  const db = new Database(target);
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Columns added after the first release; CREATE TABLE IF NOT EXISTS won't add them to an existing file. */
function migrate(db: Database.Database) {
  const cols = (db.prepare("PRAGMA table_info(searches)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("tiles")) db.exec("ALTER TABLE searches ADD COLUMN tiles TEXT");
}

/** Vercel's project folder is read-only; only the temp dir is writable (and it is reset on cold starts). */
function defaultDbPath(): string {
  const dir = process.env.VERCEL ? os.tmpdir() : path.join(process.cwd(), "data");
  return path.join(dir, "mapleads.db");
}

/** Shared connection (survives Next.js dev hot reloads). */
export function getDb(): Database.Database {
  if (!globalForDb.__mapleadsDb) {
    globalForDb.__mapleadsDb = openDb();
    // A keyless demo deployment starts every fresh instance with the demo data.
    const { n } = globalForDb.__mapleadsDb.prepare("SELECT COUNT(*) AS n FROM searches").get() as { n: number };
    if (n === 0 && isDemoDeployment()) seedDemo();
  }
  return globalForDb.__mapleadsDb;
}
