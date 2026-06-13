import { serializeShelf } from '~~/server/utils/shelf'
import { listShelves, getShelfBooks } from '~~/server/utils/repo'

export default defineEventHandler(async () => {
  const rows = await listShelves()
  return Promise.all(
    rows.map(async (row) => ({
      ...serializeShelf(row),
      book_count: (await getShelfBooks(row)).length,
    })),
  )
})
