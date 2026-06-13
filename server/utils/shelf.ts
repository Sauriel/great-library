import type { DatabaseSync } from 'node:sqlite'
import { buildSmartWhere, type SmartCriterion } from './smartShelf'

export interface ShelfRow {
  id: number
  name: string
  type: 'manual' | 'smart'
  match_mode: 'all' | 'any'
  criteria: string | null
  created_at: string
}

/** Convert a raw DB row into an API-friendly shelf object. */
export function serializeShelf(row: ShelfRow) {
  let criteria: SmartCriterion[] = []
  if (row.criteria) {
    try {
      criteria = JSON.parse(row.criteria)
    } catch {
      criteria = []
    }
  }
  return { ...row, criteria }
}

/** Resolve the books belonging to a shelf (manual list or smart query). */
export function getShelfBooks(db: DatabaseSync, shelf: ShelfRow) {
  if (shelf.type === 'smart') {
    const criteria = serializeShelf(shelf).criteria
    const { where, params } = buildSmartWhere(criteria, shelf.match_mode)
    return db
      .prepare(`SELECT * FROM books WHERE ${where} ORDER BY title COLLATE NOCASE`)
      .all(...params)
  }

  return db
    .prepare(
      `SELECT b.* FROM books b
       JOIN shelf_books sb ON sb.book_id = b.id
       WHERE sb.shelf_id = ?
       ORDER BY sb.position, b.title COLLATE NOCASE`,
    )
    .all(shelf.id)
}
