import type { SmartCriterion } from './smartShelf'

export interface ShelfRow {
  id: number
  name: string
  type: 'manual' | 'smart'
  match_mode: 'all' | 'any'
  criteria: string | null
  created_at: string
}

/** Convert a raw DB row into an API-friendly shelf object (parsed criteria). */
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
