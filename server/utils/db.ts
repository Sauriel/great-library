import { join, isAbsolute } from 'node:path'
import { mkdirSync } from 'node:fs'
import type { DbAdapter } from './dbAdapter'
import { createSqliteAdapter } from './dbSqlite'
import { createMariaAdapter } from './dbMaria'

// Data directory (SQLite file + downloaded covers). Override with DATA_DIR,
// e.g. to point at a mounted volume in production.
const DATA_DIR = (() => {
  const d = process.env.DATA_DIR || join(process.cwd(), 'data')
  return isAbsolute(d) ? d : join(process.cwd(), d)
})()

export const COVERS_DIR = join(DATA_DIR, 'covers')

function createAdapter(): DbAdapter {
  const driver = (process.env.DB_DRIVER || 'sqlite').toLowerCase()

  if (driver === 'mariadb' || driver === 'mysql') {
    return createMariaAdapter({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'library',
    })
  }

  if (driver !== 'sqlite') {
    console.warn(`[db] Unbekannter DB_DRIVER "${driver}", verwende sqlite.`)
  }
  const sqlitePath = process.env.DB_SQLITE_PATH
    ? (isAbsolute(process.env.DB_SQLITE_PATH)
        ? process.env.DB_SQLITE_PATH
        : join(process.cwd(), process.env.DB_SQLITE_PATH))
    : join(DATA_DIR, 'library.db')
  return createSqliteAdapter(sqlitePath)
}

let _adapter: Promise<DbAdapter> | null = null

/** Get the initialised database adapter (singleton, lazily initialised). */
export function getDb(): Promise<DbAdapter> {
  if (!_adapter) {
    _adapter = (async () => {
      mkdirSync(COVERS_DIR, { recursive: true })
      const adapter = createAdapter()
      await adapter.init()
      console.log(`[db] Treiber: ${adapter.dialect}`)
      return adapter
    })().catch((err) => {
      // Don't cache the failure — allows recovery if the DB was only briefly
      // unavailable (e.g. container started before the database server).
      _adapter = null
      throw err
    })
  }
  return _adapter
}

/** Close the database connection (used on server shutdown). */
export async function closeDb() {
  if (_adapter) {
    const adapter = await _adapter.catch(() => null)
    _adapter = null
    await adapter?.close()
  }
}

/** True when an error is a unique/duplicate-key violation (either dialect). */
export function isDuplicateError(err: any): boolean {
  if (err?.code === 'ER_DUP_ENTRY') return true
  return /UNIQUE constraint failed|Duplicate entry/i.test(String(err?.message || ''))
}
