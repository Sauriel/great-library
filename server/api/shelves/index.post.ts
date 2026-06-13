import { createShelf } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const b = await readBody<Record<string, any>>(event)
  if (!b?.name?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Name ist erforderlich' })
  }

  setResponseStatus(event, 201)
  return createShelf(b)
})
