export default defineEventHandler((event) => {
  const db = useDb()
  const { search } = getQuery(event)

  if (search && typeof search === 'string' && search.trim()) {
    const q = `%${search.trim()}%`
    return db
      .prepare(
        `SELECT * FROM books
         WHERE title LIKE ? COLLATE NOCASE
            OR authors LIKE ? COLLATE NOCASE
            OR isbn LIKE ? COLLATE NOCASE
         ORDER BY title COLLATE NOCASE`,
      )
      .all(q, q, q)
  }

  return db.prepare('SELECT * FROM books ORDER BY created_at DESC').all()
})
