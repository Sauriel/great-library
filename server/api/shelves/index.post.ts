import { serializeShelf, type ShelfRow } from '~~/server/utils/shelf'

export default defineEventHandler(async (event) => {
  const db = useDb()
  const b = await readBody<Record<string, any>>(event)

  if (!b?.name?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Name ist erforderlich' })
  }

  const type = b.type === 'smart' ? 'smart' : 'manual'
  const matchMode = b.match_mode === 'any' ? 'any' : 'all'
  const criteria = type === 'smart' && Array.isArray(b.criteria) ? JSON.stringify(b.criteria) : null

  const info = db
    .prepare('INSERT INTO shelves (name, type, match_mode, criteria) VALUES (?, ?, ?, ?)')
    .run(b.name.trim(), type, matchMode, criteria)

  const row = db
    .prepare('SELECT * FROM shelves WHERE id = ?')
    .get(info.lastInsertRowid as number) as ShelfRow

  setResponseStatus(event, 201)
  return serializeShelf(row)
})
