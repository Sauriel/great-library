import { getShelfRow, updateShelf } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!(await getShelfRow(id))) {
    throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })
  }

  const body = await readBody<Record<string, any>>(event)
  return updateShelf(id, body)
})
