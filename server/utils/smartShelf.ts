export interface SmartCriterion {
  field: string
  operator: string
  value: string
}

// Whitelist of columns that smart criteria may target (prevents injection).
const FIELDS: Record<string, string> = {
  media_type: 'media_type',
  title: 'title',
  subtitle: 'subtitle',
  authors: 'authors',
  publisher: 'publisher',
  description: 'description',
  categories: 'categories',
  language: 'language',
  isbn: 'isbn',
  published_date: 'published_date',
}

export const SMART_FIELDS = Object.keys(FIELDS)
export const SMART_OPERATORS = [
  'contains',
  'not_contains',
  'equals',
  'starts_with',
  'ends_with',
] as const

/**
 * Build a parameterised SQL WHERE fragment for a set of smart-shelf criteria.
 * Returns an always-false clause when there are no valid criteria so an
 * empty smart shelf never accidentally matches every book.
 */
export function buildSmartWhere(
  criteria: SmartCriterion[],
  matchMode: 'all' | 'any',
): { where: string; params: string[] } {
  const clauses: string[] = []
  const params: string[] = []

  // Case-insensitive matching via LOWER() works on both SQLite and MariaDB.
  for (const c of criteria) {
    const col = FIELDS[c.field]
    if (!col || c.value == null || c.value === '') continue
    const v = String(c.value)

    switch (c.operator) {
      case 'contains':
        clauses.push(`LOWER(${col}) LIKE LOWER(?)`)
        params.push(`%${v}%`)
        break
      case 'not_contains':
        clauses.push(`(${col} IS NULL OR LOWER(${col}) NOT LIKE LOWER(?))`)
        params.push(`%${v}%`)
        break
      case 'equals':
        clauses.push(`LOWER(${col}) = LOWER(?)`)
        params.push(v)
        break
      case 'starts_with':
        clauses.push(`LOWER(${col}) LIKE LOWER(?)`)
        params.push(`${v}%`)
        break
      case 'ends_with':
        clauses.push(`LOWER(${col}) LIKE LOWER(?)`)
        params.push(`%${v}`)
        break
      default:
        continue
    }
  }

  if (clauses.length === 0) return { where: '1=0', params: [] }
  return { where: clauses.join(matchMode === 'any' ? ' OR ' : ' AND '), params }
}
