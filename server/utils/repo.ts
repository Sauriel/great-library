import { getDb } from './db'
import { buildSmartWhere } from './smartShelf'
import { serializeShelf, type ShelfRow } from './shelf'

// 'YYYY-MM-DD HH:MM:SS' — accepted by both SQLite (TEXT) and MariaDB (DATETIME).
const nowStr = () => new Date().toISOString().slice(0, 19).replace('T', ' ')

const BOOK_FIELDS = [
  'media_type', 'title', 'subtitle', 'authors', 'isbn', 'publisher',
  'published_date', 'description', 'page_count', 'categories', 'language', 'cover_path',
] as const

// ---------------------------------------------------------------- books

export async function listBooks(search?: string) {
  const db = await getDb()
  if (search?.trim()) {
    const q = `%${search.trim()}%`
    return db.all(
      `SELECT * FROM books
       WHERE LOWER(title) LIKE LOWER(?)
          OR LOWER(authors) LIKE LOWER(?)
          OR LOWER(isbn) LIKE LOWER(?)
       ORDER BY LOWER(title)`,
      [q, q, q],
    )
  }
  return db.all('SELECT * FROM books ORDER BY created_at DESC, id DESC')
}

export async function getBook(id: number) {
  const db = await getDb()
  return db.get('SELECT * FROM books WHERE id = ?', [id])
}

export async function getBookByIsbn(isbn: string) {
  const db = await getDb()
  return db.get('SELECT * FROM books WHERE isbn = ?', [isbn])
}

export async function createBook(data: Record<string, any>) {
  const db = await getDb()
  const cols = BOOK_FIELDS.filter((f) => data[f] !== undefined)
  const placeholders = cols.map(() => '?').join(', ')
  const values = cols.map((f) => data[f] ?? null)
  const { insertId } = await db.run(
    `INSERT INTO books (${cols.join(', ')}) VALUES (${placeholders})`,
    values,
  )
  return getBook(insertId)
}

export async function updateBook(id: number, fields: Record<string, any>) {
  const db = await getDb()
  const sets: string[] = []
  const params: any[] = []
  for (const f of BOOK_FIELDS) {
    if (f in fields) {
      sets.push(`${f} = ?`)
      let v = fields[f]
      if (f === 'page_count') v = v ? Number(v) : null
      params.push(v === '' ? null : v ?? null)
    }
  }
  if (sets.length) {
    sets.push('updated_at = ?')
    params.push(nowStr(), id)
    await db.run(`UPDATE books SET ${sets.join(', ')} WHERE id = ?`, params)
  }
  return getBook(id)
}

/** Delete a book; returns its cover filename so the caller can remove the file. */
export async function deleteBook(id: number): Promise<string | null> {
  const db = await getDb()
  const book = (await getBook(id)) as any
  if (!book) return null
  await db.run('DELETE FROM books WHERE id = ?', [id])
  return book.cover_path ?? null
}

export async function getBookShelves(id: number) {
  const db = await getDb()
  return db.all(
    `SELECT s.* FROM shelves s
     JOIN shelf_books sb ON sb.shelf_id = s.id
     WHERE sb.book_id = ?`,
    [id],
  )
}

// --------------------------------------------------------------- shelves

export async function listShelves(): Promise<ShelfRow[]> {
  const db = await getDb()
  return db.all<ShelfRow>('SELECT * FROM shelves ORDER BY LOWER(name)')
}

export async function getShelfRow(id: number): Promise<ShelfRow | undefined> {
  const db = await getDb()
  return db.get<ShelfRow>('SELECT * FROM shelves WHERE id = ?', [id])
}

export async function createShelf(data: Record<string, any>) {
  const db = await getDb()
  const type = data.type === 'smart' ? 'smart' : 'manual'
  const matchMode = data.match_mode === 'any' ? 'any' : 'all'
  const criteria = type === 'smart' && Array.isArray(data.criteria) ? JSON.stringify(data.criteria) : null
  const { insertId } = await db.run(
    'INSERT INTO shelves (name, type, match_mode, criteria) VALUES (?, ?, ?, ?)',
    [data.name.trim(), type, matchMode, criteria],
  )
  return serializeShelf((await getShelfRow(insertId))!)
}

export async function updateShelf(id: number, fields: Record<string, any>) {
  const db = await getDb()
  const sets: string[] = []
  const params: any[] = []
  if (typeof fields.name === 'string' && fields.name.trim()) {
    sets.push('name = ?')
    params.push(fields.name.trim())
  }
  if (fields.match_mode === 'all' || fields.match_mode === 'any') {
    sets.push('match_mode = ?')
    params.push(fields.match_mode)
  }
  if (Array.isArray(fields.criteria)) {
    sets.push('criteria = ?')
    params.push(JSON.stringify(fields.criteria))
  }
  if (sets.length) {
    params.push(id)
    await db.run(`UPDATE shelves SET ${sets.join(', ')} WHERE id = ?`, params)
  }
  return serializeShelf((await getShelfRow(id))!)
}

export async function deleteShelf(id: number) {
  const db = await getDb()
  await db.run('DELETE FROM shelves WHERE id = ?', [id])
}

/** Resolve the books on a shelf (manual list ordered by position, or smart query). */
export async function getShelfBooks(shelf: ShelfRow) {
  const db = await getDb()
  if (shelf.type === 'smart') {
    const { criteria } = serializeShelf(shelf)
    const { where, params } = buildSmartWhere(criteria, shelf.match_mode)
    return db.all(`SELECT * FROM books WHERE ${where} ORDER BY LOWER(title)`, params)
  }
  return db.all(
    `SELECT b.* FROM books b
     JOIN shelf_books sb ON sb.book_id = b.id
     WHERE sb.shelf_id = ?
     ORDER BY sb.position, LOWER(b.title)`,
    [shelf.id],
  )
}

export async function addBookToShelf(shelfId: number, bookId: number) {
  const db = await getDb()
  const max = (await db.get<{ m: number }>(
    'SELECT COALESCE(MAX(position), -1) AS m FROM shelf_books WHERE shelf_id = ?',
    [shelfId],
  ))!
  const ignore = db.dialect === 'sqlite' ? 'INSERT OR IGNORE' : 'INSERT IGNORE'
  await db.run(`${ignore} INTO shelf_books (shelf_id, book_id, position) VALUES (?, ?, ?)`, [
    shelfId,
    bookId,
    Number(max.m) + 1,
  ])
}

export async function removeBookFromShelf(shelfId: number, bookId: number) {
  const db = await getDb()
  await db.run('DELETE FROM shelf_books WHERE shelf_id = ? AND book_id = ?', [shelfId, bookId])
}

export async function reorderShelf(shelfId: number, order: number[]) {
  const db = await getDb()
  for (let i = 0; i < order.length; i++) {
    await db.run('UPDATE shelf_books SET position = ? WHERE shelf_id = ? AND book_id = ?', [
      i,
      shelfId,
      Number(order[i]),
    ])
  }
}

// ------------------------------------------------------------- scan queue

export interface ScanJob {
  id: number
  code: string
  content: string
  type: string
  status: 'pending' | 'processing' | 'not_found' | 'error'
  message: string | null
  attempts: number
  created_at: string
}

/** Enqueue a scan. Returns true when newly inserted (false = already queued). */
export async function enqueueJob(content: string, type: string, code: string): Promise<boolean> {
  const db = await getDb()
  const ignore = db.dialect === 'sqlite' ? 'INSERT OR IGNORE' : 'INSERT IGNORE'
  const r = await db.run(
    `${ignore} INTO scan_jobs (code, content, type, status) VALUES (?, ?, ?, 'pending')`,
    [code, content, type],
  )
  return r.affectedRows > 0
}

/** All jobs the user still cares about (processing/pending first, then failures). */
export async function listJobs(): Promise<ScanJob[]> {
  const db = await getDb()
  return db.all<ScanJob>(
    `SELECT id, code, content, type, status, message, attempts, created_at
     FROM scan_jobs
     ORDER BY CASE status WHEN 'processing' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, created_at, id`,
  )
}

/** Atomically claim the oldest pending job for processing. */
export async function claimNextJob(): Promise<ScanJob | null> {
  const db = await getDb()
  const job = await db.get<ScanJob>(
    "SELECT * FROM scan_jobs WHERE status = 'pending' ORDER BY created_at, id LIMIT 1",
  )
  if (!job) return null
  const r = await db.run(
    "UPDATE scan_jobs SET status = 'processing', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'pending'",
    [nowStr(), job.id],
  )
  if (r.affectedRows === 0) return null // grabbed by another pass
  return { ...job, status: 'processing' }
}

export async function deleteJob(id: number) {
  const db = await getDb()
  await db.run('DELETE FROM scan_jobs WHERE id = ?', [id])
}

export async function markJob(id: number, status: 'not_found' | 'error', message: string | null) {
  const db = await getDb()
  await db.run('UPDATE scan_jobs SET status = ?, message = ?, updated_at = ? WHERE id = ?', [
    status,
    message,
    nowStr(),
    id,
  ])
}

/** Put a failed job back into the queue (manual retry). */
export async function retryJob(id: number) {
  const db = await getDb()
  await db.run(
    "UPDATE scan_jobs SET status = 'pending', message = NULL, updated_at = ? WHERE id = ?",
    [nowStr(), id],
  )
}

/** On startup, requeue jobs that were mid-processing when the server stopped. */
export async function requeueStuckJobs() {
  const db = await getDb()
  await db.run("UPDATE scan_jobs SET status = 'pending' WHERE status = 'processing'")
}
