import type { ShelfRow } from '~~/server/utils/shelf'

// Add a book to a manual shelf (appended to the end).
export default defineEventHandler(async (event) => {
  const db = useDb()
  const shelfId = Number(getRouterParam(event, 'id'))
  const shelf = db.prepare('SELECT * FROM shelves WHERE id = ?').get(shelfId) as ShelfRow
  if (!shelf) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })
  if (shelf.type === 'smart') {
    throw createError({
      statusCode: 400,
      statusMessage: 'Smarte Regale werden automatisch befüllt',
    })
  }

  const b = await readBody<{ bookId?: number }>(event)
  const bookId = Number(b?.bookId)
  if (!bookId || !db.prepare('SELECT id FROM books WHERE id = ?').get(bookId)) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige bookId' })
  }

  const max = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS m FROM shelf_books WHERE shelf_id = ?')
    .get(shelfId) as { m: number }

  db.prepare(
    `INSERT OR IGNORE INTO shelf_books (shelf_id, book_id, position) VALUES (?, ?, ?)`,
  ).run(shelfId, bookId, max.m + 1)

  return { ok: true }
})
