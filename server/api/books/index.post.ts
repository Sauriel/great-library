import { getBookByIsbn, createBook } from '~~/server/utils/repo'

// Manually create a book (without an online lookup).
const VALID_TYPES = ['book', 'comic', 'dvd', 'bluray', 'other']

export default defineEventHandler(async (event) => {
  const b = await readBody<Record<string, any>>(event)

  if (!b?.title?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Titel ist erforderlich' })
  }

  const isbn = b.isbn?.trim() || null
  if (isbn) {
    const dup = (await getBookByIsbn(isbn)) as { title: string } | undefined
    if (dup) {
      throw createError({
        statusCode: 409,
        statusMessage: `Ein Eintrag mit dieser ISBN existiert bereits: „${dup.title}"`,
      })
    }
  }

  const book = await createBook({
    media_type: VALID_TYPES.includes(b.media_type) ? b.media_type : 'book',
    title: b.title.trim(),
    subtitle: b.subtitle || null,
    authors: b.authors || null,
    isbn,
    publisher: b.publisher || null,
    published_date: b.published_date || null,
    description: b.description || null,
    page_count: b.page_count ? Number(b.page_count) : null,
    categories: b.categories || null,
    language: b.language || null,
    cover_path: b.cover_path || null,
  })

  setResponseStatus(event, 201)
  return book
})
