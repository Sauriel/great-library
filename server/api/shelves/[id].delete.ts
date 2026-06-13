export default defineEventHandler((event) => {
  const db = useDb()
  const id = Number(getRouterParam(event, 'id'))
  const row = db.prepare('SELECT id FROM shelves WHERE id = ?').get(id)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })

  // shelf_books rows are removed via ON DELETE CASCADE. Books themselves stay.
  db.prepare('DELETE FROM shelves WHERE id = ?').run(id)
  return { ok: true }
})
