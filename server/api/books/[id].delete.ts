import { unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { COVERS_DIR } from '~~/server/utils/db'

export default defineEventHandler(async (event) => {
  const db = useDb()
  const id = Number(getRouterParam(event, 'id'))
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as any
  if (!book) throw createError({ statusCode: 404, statusMessage: 'Buch nicht gefunden' })

  // shelf_books rows are removed via ON DELETE CASCADE.
  db.prepare('DELETE FROM books WHERE id = ?').run(id)

  if (book.cover_path) {
    await unlink(join(COVERS_DIR, book.cover_path)).catch(() => {})
  }

  return { ok: true }
})
