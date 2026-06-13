// Manually create a book (without an online lookup).
export default defineEventHandler(async (event) => {
  const db = useDb()
  const b = await readBody<Record<string, any>>(event)

  if (!b?.title?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Titel ist erforderlich' })
  }

  const isbn = b.isbn?.trim() || null
  if (isbn) {
    const dup = db.prepare('SELECT id, title FROM books WHERE isbn = ?').get(isbn) as
      | { id: number; title: string }
      | undefined
    if (dup) {
      throw createError({
        statusCode: 409,
        statusMessage: `Ein Buch mit dieser ISBN existiert bereits: „${dup.title}"`,
      })
    }
  }

  const info = db
    .prepare(
      `INSERT INTO books
         (title, subtitle, authors, isbn, publisher, published_date,
          description, page_count, categories, language, cover_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      b.title.trim(),
      b.subtitle || null,
      b.authors || null,
      isbn,
      b.publisher || null,
      b.published_date || null,
      b.description || null,
      b.page_count ? Number(b.page_count) : null,
      b.categories || null,
      b.language || null,
      b.cover_path || null,
    )

  setResponseStatus(event, 201)
  return db.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid as number)
})
