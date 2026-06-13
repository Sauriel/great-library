import { serializeShelf } from '~~/server/utils/shelf'
import { getShelfRow, getShelfBooks } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const row = await getShelfRow(id)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })

  return { ...serializeShelf(row), books: await getShelfBooks(row) }
})
