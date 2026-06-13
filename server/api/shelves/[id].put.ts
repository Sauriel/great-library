import { serializeShelf, type ShelfRow } from '~~/server/utils/shelf'

export default defineEventHandler(async (event) => {
  const db = useDb()
  const id = Number(getRouterParam(event, 'id'))
  const row = db.prepare('SELECT * FROM shelves WHERE id = ?').get(id) as ShelfRow
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Regal nicht gefunden' })

  const b = await readBody<Record<string, any>>(event)
  const sets: string[] = []
  const params: any[] = []

  if (typeof b.name === 'string' && b.name.trim()) {
    sets.push('name = ?')
    params.push(b.name.trim())
  }
  if (b.match_mode === 'all' || b.match_mode === 'any') {
    sets.push('match_mode = ?')
    params.push(b.match_mode)
  }
  if (Array.isArray(b.criteria)) {
    sets.push('criteria = ?')
    params.push(JSON.stringify(b.criteria))
  }

  if (sets.length) {
    params.push(id)
    db.prepare(`UPDATE shelves SET ${sets.join(', ')} WHERE id = ?`).run(...params)
  }

  const updated = db.prepare('SELECT * FROM shelves WHERE id = ?').get(id) as ShelfRow
  return serializeShelf(updated)
})
