import { getShelfRow, reorderShelf } from '~~/server/utils/repo'

// Reorder a manual shelf. Body: { order: number[] } — book ids in new order.
export default defineEventHandler(async (event) => {
  const shelfId = Number(getRouterParam(event, 'id'))
  const shelf = await getShelfRow(shelfId)
  if (!shelf) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })
  if (shelf.type === 'smart') {
    throw createError({ statusCode: 400, statusMessage: 'Smarte Regale können nicht manuell sortiert werden' })
  }

  const { order } = await readBody<{ order?: number[] }>(event)
  if (!Array.isArray(order)) {
    throw createError({ statusCode: 400, statusMessage: '"order" muss ein Array von Buch-IDs sein' })
  }

  await reorderShelf(shelfId, order)
  return { ok: true }
})
