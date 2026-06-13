import { removeBookFromShelf } from '~~/server/utils/repo'

// Remove a book from a manual shelf (the book itself is kept).
export default defineEventHandler(async (event) => {
  const shelfId = Number(getRouterParam(event, 'id'))
  const bookId = Number(getRouterParam(event, 'bookId'))
  await removeBookFromShelf(shelfId, bookId)
  return { ok: true }
})
