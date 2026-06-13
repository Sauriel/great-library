import type { ShelfRow } from '~~/server/utils/shelf'

// Reorder a manual shelf. Body: { order: number[] } — book ids in new order.
export default defineEventHandler(async (event) => {
  const db = useDb()
  const shelfId = Number(getRouterParam(event, 'id'))
  const shelf = db.prepare('SELECT * FROM shelves WHERE id = ?').get(shelfId) as ShelfRow
  if (!shelf) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })
  if (shelf.type === 'smart') {
    throw createError({ statusCode: 400, statusMessage: 'Smarte Regale können nicht manuell sortiert werden' })
  }

  const { order } = await readBody<{ order?: number[] }>(event)
  if (!Array.isArray(order)) {
    throw createError({ statusCode: 400, statusMessage: '"order" muss ein Array von Buch-IDs sein' })
  }

  const update = db.prepare('UPDATE shelf_books SET position = ? WHERE shelf_id = ? AND book_id = ?')
  order.forEach((bookId, index) => update.run(index, shelfId, Number(bookId)))

  return { ok: true }
})
