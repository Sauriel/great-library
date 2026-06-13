// Remove a book from a manual shelf (the book itself is kept).
export default defineEventHandler((event) => {
  const db = useDb()
  const shelfId = Number(getRouterParam(event, 'id'))
  const bookId = Number(getRouterParam(event, 'bookId'))

  db.prepare('DELETE FROM shelf_books WHERE shelf_id = ? AND book_id = ?').run(shelfId, bookId)
  return { ok: true }
})
