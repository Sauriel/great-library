import { listBooks } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const { search } = getQuery(event)
  return listBooks(typeof search === 'string' ? search : undefined)
})
