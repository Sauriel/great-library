// Update an existing book. Only the provided, editable fields are changed.
const EDITABLE = [
  'title',
  'subtitle',
  'authors',
  'isbn',
  'publisher',
  'published_date',
  'description',
  'page_count',
  'categories',
  'language',
  'cover_path',
] as const

export default defineEventHandler(async (event) => {
  const db = useDb()
  const id = Number(getRouterParam(event, 'id'))
  const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(id)
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Buch nicht gefunden' })

  const b = await readBody<Record<string, any>>(event)
  const sets: string[] = []
  const params: any[] = []

  for (const field of EDITABLE) {
    if (field in b) {
      sets.push(`${field} = ?`)
      let val = b[field]
      if (field === 'page_count') val = val ? Number(val) : null
      params.push(val === '' ? null : val ?? null)
    }
  }

  if (sets.length) {
    sets.push(`updated_at = datetime('now')`)
    params.push(id)
    db.prepare(`UPDATE books SET ${sets.join(', ')} WHERE id = ?`).run(...params)
  }

  return db.prepare('SELECT * FROM books WHERE id = ?').get(id)
})
