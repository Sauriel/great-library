import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { DbAdapter } from './dbAdapter'
import { SQLITE_SCHEMA } from './dbSchema'

/**
 * SQLite adapter built on Node's native `node:sqlite`. Calls are synchronous
 * under the hood but exposed as promises to match the shared interface.
 * Uses a rollback journal with synchronous=FULL so committed data is durable
 * across restarts/crashes (no separate WAL that can be lost).
 */
export function createSqliteAdapter(path: string): DbAdapter {
  let db: DatabaseSync

  return {
    dialect: 'sqlite',

    async init() {
      mkdirSync(dirname(path), { recursive: true })
      db = new DatabaseSync(path)
      db.exec('PRAGMA journal_mode = DELETE;')
      db.exec('PRAGMA synchronous = FULL;')
      db.exec('PRAGMA foreign_keys = ON;')
      db.exec(SQLITE_SCHEMA)

      // Migrate older databases that predate media support.
      const hasMediaType = (db.prepare('PRAGMA table_info(books)').all() as any[]).some(
        (c) => c.name === 'media_type',
      )
      if (!hasMediaType) {
        db.exec("ALTER TABLE books ADD COLUMN media_type TEXT NOT NULL DEFAULT 'book';")
      }

      try {
        db.exec(
          'CREATE UNIQUE INDEX IF NOT EXISTS idx_books_isbn ON books(isbn) WHERE isbn IS NOT NULL;',
        )
      } catch {
        // pre-existing duplicates — app-level checks still dedupe
      }
    },

    async all<T = any>(sql: string, params: any[] = []) {
      return db.prepare(sql).all(...params) as T[]
    },

    async get<T = any>(sql: string, params: any[] = []) {
      return db.prepare(sql).get(...params) as T | undefined
    },

    async run(sql: string, params: any[] = []) {
      const r = db.prepare(sql).run(...params)
      return { insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) }
    },

    async close() {
      try {
        db?.close()
      } catch {
        // already closed
      }
    },
  }
}
