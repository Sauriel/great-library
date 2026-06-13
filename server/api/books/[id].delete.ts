import { unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { COVERS_DIR } from '~~/server/utils/db'
import { getBook, deleteBook } from '~~/server/utils/repo'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!(await getBook(id))) {
    throw createError({ statusCode: 404, statusMessage: 'Eintrag nicht gefunden' })
  }

  // shelf_books rows are removed via ON DELETE CASCADE.
  const coverPath = await deleteBook(id)
  if (coverPath) {
    await unlink(join(COVERS_DIR, coverPath)).catch(() => {})
  }

  return { ok: true }
})
