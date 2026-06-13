import { lookupByEan, cleanIsbn } from '~~/server/utils/bookLookup'

/**
 * POST /api/add
 * Body: { content: string, type: string }
 *
 * When `type` is "EAN_13", `content` is treated as an EAN/ISBN: the book's
 * metadata and cover are fetched online and stored. Any other type stores
 * `content` directly as the book title.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ content?: string; type?: string }>(event)
  const content = body?.content?.trim()
  const type = body?.type?.trim()

  if (!content || !type) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Felder "content" und "type" sind erforderlich',
    })
  }

  const db = useDb()

  let meta = {
    title: content,
    subtitle: null as string | null,
    authors: null as string | null,
    isbn: null as string | null,
    publisher: null as string | null,
    published_date: null as string | null,
    description: null as string | null,
    page_count: null as number | null,
    categories: null as string | null,
    language: null as string | null,
    cover_path: null as string | null,
  }

  if (type === 'EAN_13') {
    // Skip the online lookup entirely if this ISBN is already catalogued —
    // this is what stops repeated scans of the same book from duplicating it.
    const isbn = cleanIsbn(content)
    const existing = db.prepare('SELECT * FROM books WHERE isbn = ?').get(isbn) as
      | Record<string, unknown>
      | undefined
    if (existing) {
      setResponseStatus(event, 200)
      return { ...existing, ok: true, duplicate: true }
    }

    try {
      meta = await lookupByEan(content)
    } catch (err: any) {
      throw createError({
        statusCode: 404,
        statusMessage: err?.message || 'Buch konnte nicht gefunden werden',
      })
    }
  }

  let lastId: number
  try {
    const info = db
      .prepare(
        `INSERT INTO books
           (title, subtitle, authors, isbn, publisher, published_date,
            description, page_count, categories, language, cover_path)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        meta.title,
        meta.subtitle,
        meta.authors,
        meta.isbn,
        meta.publisher,
        meta.published_date,
        meta.description,
        meta.page_count,
        meta.categories,
        meta.language,
        meta.cover_path,
      )
    lastId = info.lastInsertRowid as number
  } catch (err: any) {
    // Lost a race against a concurrent scan of the same ISBN — return the
    // book that won instead of erroring out.
    if (String(err?.message).includes('UNIQUE') && meta.isbn) {
      const existing = db.prepare('SELECT * FROM books WHERE isbn = ?').get(meta.isbn) as
        | Record<string, unknown>
        | undefined
      if (existing) {
        setResponseStatus(event, 200)
        return { ...existing, ok: true, duplicate: true }
      }
    }
    throw err
  }

  const book = db
    .prepare('SELECT * FROM books WHERE id = ?')
    .get(lastId) as Record<string, unknown>

  setResponseStatus(event, 201)
  // `ok: true` lets the barcode-scanner app's responseIsOk() check report
  // success; the book fields remain available for our own frontend.
  return { ...book, ok: true }
})
