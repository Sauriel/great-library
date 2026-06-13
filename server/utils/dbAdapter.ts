export type DbDialect = 'sqlite' | 'mariadb'

export interface RunResult {
  insertId: number
  affectedRows: number
}

/**
 * Unified async database interface implemented by both the SQLite and the
 * MariaDB adapter. All SQL uses `?` positional placeholders, which both
 * `node:sqlite` and `mysql2` accept.
 */
export interface DbAdapter {
  dialect: DbDialect
  init(): Promise<void>
  all<T = any>(sql: string, params?: any[]): Promise<T[]>
  get<T = any>(sql: string, params?: any[]): Promise<T | undefined>
  run(sql: string, params?: any[]): Promise<RunResult>
  close(): Promise<void>
}
