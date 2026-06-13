import { getShelfRow, deleteShelf } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!(await getShelfRow(id))) {
    throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })
  }

  // shelf_books rows are removed via ON DELETE CASCADE. Books themselves stay.
  await deleteShelf(id)
  return { ok: true }
})
