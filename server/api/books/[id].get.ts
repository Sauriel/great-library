import { getBook, getBookShelves } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const book = await getBook(id)
  if (!book) throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden' })

  return { ...book, shelves: await getBookShelves(id) }
})
