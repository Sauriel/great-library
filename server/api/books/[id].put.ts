import { getBook, updateBook } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!(await getBook(id))) {
    throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden' })
  }

  const body = await readBody<Record<string, any>>(event)
  return updateBook(id, body)
})
