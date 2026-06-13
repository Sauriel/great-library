export default defineEventHandler((event) => {
  const db = useDb()
  const id = Number(getRouterParam(event, 'id'))
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id)
  if (!book) throw createError({ statusCode: 404, statusMessage: 'Buch nicht gefunden' })

  const shelves = db
    .prepare(
      `SELECT s.* FROM shelves s
       JOIN shelf_books sb ON sb.shelf_id = s.id
       WHERE sb.book_id = ?`,
    )
    .all(id)

  return { ...book, shelves }
})
