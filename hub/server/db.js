import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'

export const DATA_DIR = path.resolve(process.env.DATA_DIR || 'data')
export const FILES_DIR = path.join(DATA_DIR, 'files')
export const TMP_DIR = path.join(DATA_DIR, 'tmp')
fs.mkdirSync(FILES_DIR, { recursive: true })
fs.mkdirSync(TMP_DIR, { recursive: true })

export const db = new DatabaseSync(path.join(DATA_DIR, 'hub.db'))

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL DEFAULT 'manual',
  remote_id TEXT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'misc',
  points INTEGER DEFAULT 0,
  description TEXT DEFAULT '',
  connection_info TEXT DEFAULT '',
  tags TEXT DEFAULT '[]',
  hints TEXT DEFAULT '[]',
  remote_files TEXT DEFAULT '[]',
  solves INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'todo',
  priority INTEGER DEFAULT 0,
  assignees TEXT DEFAULT '[]',
  flag TEXT,
  solved_by TEXT,
  solved_at INTEGER,
  created_at INTEGER,
  updated_at INTEGER,
  UNIQUE(source, remote_id)
);

CREATE TABLE IF NOT EXISTS clips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT, kind TEXT DEFAULT 'text', title TEXT DEFAULT '',
  content TEXT DEFAULT '', file_id INTEGER, challenge_id INTEGER,
  pinned INTEGER DEFAULT 0, created_at INTEGER
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT, kind TEXT DEFAULT 'system', content TEXT,
  challenge_id INTEGER, created_at INTEGER
);

CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  challenge_id INTEGER, name TEXT, rel_path TEXT UNIQUE, size INTEGER,
  uploaded_by TEXT, source TEXT DEFAULT 'upload', origin_url TEXT, created_at INTEGER
);

CREATE TABLE IF NOT EXISTS notes (name TEXT PRIMARY KEY, state BLOB, text TEXT DEFAULT '', updated_at INTEGER);

CREATE TABLE IF NOT EXISTS hooks (
  id TEXT PRIMARY KEY, label TEXT, created_by TEXT,
  resp_status INTEGER DEFAULT 200, resp_type TEXT DEFAULT 'text/plain', resp_body TEXT DEFAULT 'ok',
  created_at INTEGER
);

CREATE TABLE IF NOT EXISTS hook_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, hook_id TEXT, method TEXT, url TEXT,
  headers TEXT, body TEXT, ip TEXT, created_at INTEGER
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, challenge_id INTEGER, author TEXT,
  flag TEXT, result TEXT, message TEXT, created_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_msgs_chal ON messages(challenge_id);
CREATE INDEX IF NOT EXISTS idx_files_chal ON files(challenge_id);
CREATE INDEX IF NOT EXISTS idx_hookreq ON hook_requests(hook_id);
`)

const cache = new Map()
function stmt(sql) {
  let s = cache.get(sql)
  if (!s) { s = db.prepare(sql); cache.set(sql, s) }
  return s
}

const plain = (row) => (row ? { ...row } : row)
export const all = (sql, ...p) => stmt(sql).all(...p).map(plain)
export const get = (sql, ...p) => plain(stmt(sql).get(...p))
export const run = (sql, ...p) => stmt(sql).run(...p)

export function getSetting(key, fallback = null) {
  const row = get('SELECT value FROM settings WHERE key = ?', key)
  return row ? row.value : fallback
}
export function setSetting(key, value) {
  run('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value)
}
export function getJSONSetting(key, fallback) {
  try { const v = getSetting(key); return v == null ? fallback : JSON.parse(v) } catch { return fallback }
}
export const setJSONSetting = (key, value) => setSetting(key, JSON.stringify(value))

export const now = () => Date.now()
