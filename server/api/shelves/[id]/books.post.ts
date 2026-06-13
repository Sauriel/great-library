import { getShelfRow, getBook, addBookToShelf } from '~~/server/utils/repo'

// Add a book to a manual shelf (appended to the end).
export default defineEventHandler(async (event) => {
  const shelfId = Number(getRouterParam(event, 'id'))
  const shelf = await getShelfRow(shelfId)
  if (!shelf) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })
  if (shelf.type === 'smart') {
    throw createError({ statusCode: 400, statusMessage: 'Smarte Regale werden automatisch befüllt' })
  }

  const b = await readBody<{ bookId?: number }>(event)
  const bookId = Number(b?.bookId)
  if (!bookId || !(await getBook(bookId))) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültige bookId' })
  }

  await addBookToShelf(shelfId, bookId)
  return { ok: true }
})
