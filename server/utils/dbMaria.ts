import mysql from 'mysql2/promise'
import type { DbAdapter } from './dbAdapter'
import { MARIADB_SCHEMA } from './dbSchema'

export interface MariaConfig {
  host: string
  port: number
  user: string
  password: string
  database: string
}

/**
 * MariaDB/MySQL adapter using a mysql2 connection pool. mysql2 uses the same
 * `?` placeholder syntax as node:sqlite, so the repository SQL is shared.
 */
export function createMariaAdapter(cfg: MariaConfig): DbAdapter {
  let pool: mysql.Pool

  return {
    dialect: 'mariadb',

    async init() {
      pool = mysql.createPool({
        host: cfg.host,
        port: cfg.port,
        user: cfg.user,
        password: cfg.password,
        database: cfg.database,
        connectionLimit: 5,
        charset: 'utf8mb4',
        // Return DATETIME as plain strings (consistent with SQLite's TEXT).
        dateStrings: true,
        namedPlaceholders: false,
      })

      for (const stmt of MARIADB_SCHEMA) {
        await pool.query(stmt)
      }

      // Defensive migration for databases created before media support.
      const [cols] = (await pool.query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'books' AND COLUMN_NAME = 'media_type'`,
        [cfg.database],
      )) as any[]
      if (!cols.length) {
        await pool.query("ALTER TABLE books ADD COLUMN media_type VARCHAR(20) NOT NULL DEFAULT 'book'")
      }
    },

    async all<T = any>(sql: string, params: any[] = []) {
      const [rows] = await pool.query(sql, params)
      return rows as T[]
    },

    async get<T = any>(sql: string, params: any[] = []) {
      const [rows] = (await pool.query(sql, params)) as any[]
      return rows[0] as T | undefined
    },

    async run(sql: string, params: any[] = []) {
      const [res] = (await pool.query(sql, params)) as any[]
      return { insertId: Number(res.insertId ?? 0), affectedRows: Number(res.affectedRows ?? 0) }
    },

    async close() {
      await pool?.end()
    },
  }
}
