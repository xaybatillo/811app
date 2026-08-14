import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', '811.db');

import fs from 'fs';
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,              -- telegram user id
  first_name TEXT,
  username TEXT,
  is_editor INTEGER DEFAULT 0,
  rating REAL,                         -- NULL = hali reyting yo'q
  jobs_done INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS portfolio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  editor_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,              -- REELS | ADS | YOUTUBE | CINEMATIC | MOTION | PODCAST
  video_type TEXT NOT NULL,            -- youtube | telegram
  youtube_id TEXT,
  tg_file_id TEXT,
  price INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (editor_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  tg_file_id TEXT NOT NULL,
  duration INTEGER,
  used INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL,
  editor_id INTEGER,
  video_type TEXT NOT NULL,
  deadline_hours INTEGER NOT NULL,
  tags TEXT,
  budget INTEGER NOT NULL,
  status TEXT DEFAULT 'new',           -- new | deposit_paid | in_progress | demo | completed | cancelled
  paid_amount INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  method TEXT,                         -- payme | click | uzum | paynet
  kind TEXT,                           -- deposit | final
  amount INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',       -- pending | paid | failed
  external_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS withdrawals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  editor_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  card_number TEXT NOT NULL,
  status TEXT DEFAULT 'pending',       -- pending | paid | rejected
  created_at TEXT DEFAULT (datetime('now'))
);
`);

export default db;
