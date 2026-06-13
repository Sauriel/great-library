import { serializeShelf, getShelfBooks, type ShelfRow } from '~~/server/utils/shelf'

export default defineEventHandler((event) => {
  const db = useDb()
  const id = Number(getRouterParam(event, 'id'))
  const row = db.prepare('SELECT * FROM shelves WHERE id = ?').get(id) as ShelfRow
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })

  return { ...serializeShelf(row), books: getShelfBooks(db, row) }
})
