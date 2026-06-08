import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_PATH = join(process.cwd(), 'data', 'btc_intelligence.db');

let _db = null;

export function getDatabase() {
  if (_db) return _db;

  const dataDir = dirname(DB_PATH);
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }

  _db = new Database(DB_PATH);

  // Enable WAL mode for concurrent read/write
  _db.pragma('journal_mode = WAL');
  _db.pragma('synchronous = NORMAL');
  _db.pragma('cache_size = -64000'); // 64MB cache
  _db.pragma('foreign_keys = ON');
  _db.pragma('temp_store = MEMORY');

  // Run schema migration
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  _db.exec(schema);

  console.log('[Database] Initialized at', DB_PATH);
  return _db;
}

export function closeDatabase() {
  if (_db) {
    _db.close();
    _db = null;
    console.log('[Database] Connection closed');
  }
}

// =============================================
// Generic CRUD Helpers
// =============================================

export function insertRow(table, data) {
  const db = getDatabase();
  const keys = Object.keys(data);
  const placeholders = keys.map(() => '?').join(', ');
  const stmt = db.prepare(
    `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`
  );
  return stmt.run(...Object.values(data));
}

export function insertRowIgnore(table, data) {
  const db = getDatabase();
  const keys = Object.keys(data);
  const placeholders = keys.map(() => '?').join(', ');
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`
  );
  return stmt.run(...Object.values(data));
}

export function getLatestRows(table, limit = 10, orderBy = 'id DESC') {
  const db = getDatabase();
  return db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy} LIMIT ?`).all(limit);
}

export function getLatestRow(table, orderBy = 'id DESC') {
  const db = getDatabase();
  return db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy} LIMIT 1`).get();
}

export function getRowCount(table) {
  const db = getDatabase();
  return db.prepare(`SELECT COUNT(*) as count FROM ${table}`).get().count;
}

export function getRowsSince(table, column, since, limit = 100) {
  const db = getDatabase();
  return db.prepare(
    `SELECT * FROM ${table} WHERE ${column} >= ? ORDER BY ${column} DESC LIMIT ?`
  ).all(since, limit);
}

export function runQuery(sql, params = []) {
  const db = getDatabase();
  return db.prepare(sql).all(...params);
}

export function runExec(sql, params = []) {
  const db = getDatabase();
  return db.prepare(sql).run(...params);
}

export default getDatabase;
