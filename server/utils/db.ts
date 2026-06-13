import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const DATA_DIR = join(process.cwd(), 'data')
export const COVERS_DIR = join(DATA_DIR, 'covers')

let _db: DatabaseSync | null = null

/**
 * Lazily open (and migrate) the SQLite database. Uses Node's built-in
 * `node:sqlite` so there is no native build dependency.
 */
export function useDb(): DatabaseSync {
  if (_db) return _db

  mkdirSync(COVERS_DIR, { recursive: true })
  const db = new DatabaseSync(join(DATA_DIR, 'library.db'))
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')

  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      title          TEXT NOT NULL,
      subtitle       TEXT,
      authors        TEXT,
      isbn           TEXT,
      publisher      TEXT,
      published_date TEXT,
      description    TEXT,
      page_count     INTEGER,
      categories     TEXT,
      language       TEXT,
      cover_path     TEXT,
      created_at     TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shelves (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      type       TEXT NOT NULL DEFAULT 'manual',   -- 'manual' | 'smart'
      match_mode TEXT NOT NULL DEFAULT 'all',       -- 'all' | 'any' (smart only)
      criteria   TEXT,                              -- JSON array (smart only)
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shelf_books (
      shelf_id INTEGER NOT NULL,
      book_id  INTEGER NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (shelf_id, book_id),
      FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE,
      FOREIGN KEY (book_id)  REFERENCES books(id)   ON DELETE CASCADE
    );
  `)

  // Enforce at most one book per ISBN (NULL ISBNs — e.g. manual entries
  // without one — are exempt). Wrapped so pre-existing duplicates can't break
  // startup; the application-level check is the primary guard.
  try {
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_books_isbn ON books(isbn) WHERE isbn IS NOT NULL;',
    )
  } catch {
    // duplicates already present — leave the index off, app logic still dedupes
  }

  _db = db
  return db
}
