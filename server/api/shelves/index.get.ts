import { serializeShelf, getShelfBooks, type ShelfRow } from '~~/server/utils/shelf'

export default defineEventHandler(() => {
  const db = useDb()
  const rows = db.prepare('SELECT * FROM shelves ORDER BY name COLLATE NOCASE').all() as ShelfRow[]

  return rows.map((row) => ({
    ...serializeShelf(row),
    book_count: getShelfBooks(db, row).length,
  }))
})
