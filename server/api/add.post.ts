import { lookupByEan, cleanIsbn, type MediaType } from '~~/server/utils/bookLookup'
import { isDuplicateError } from '~~/server/utils/db'
import { getBookByIsbn, createBook } from '~~/server/utils/repo'

// Barcode formats (as sent by the scanner) that identify a physical product
// we can resolve online — books, comics, DVDs, Blu-rays, …
const LOOKUP_TYPES = new Set(['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'ISBN'])

/**
 * POST /api/add
 * Body: { content: string, type: string }
 *
 * When `type` is a product-barcode format the code is resolved online: the
 * media type (book/comic/dvd/bluray) is detected automatically along with all
 * metadata and the cover. Any other type stores `content` directly as title.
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

  let meta: Record<string, any> = {
    media_type: 'other' as MediaType,
    title: content,
    isbn: null,
  }

  if (LOOKUP_TYPES.has(type)) {
    // Skip the online lookup entirely if this code is already catalogued —
    // this is what stops repeated scans of the same item from duplicating it.
    const code = cleanIsbn(content)
    const existing = (await getBookByIsbn(code)) as Record<string, unknown> | undefined
    if (existing) {
      setResponseStatus(event, 200)
      return { ...existing, ok: true, duplicate: true }
    }

    try {
      meta = await lookupByEan(content)
    } catch (err: any) {
      throw createError({
        statusCode: 404,
        statusMessage: err?.message || 'Eintrag konnte nicht gefunden werden',
      })
    }
  }

  let book: Record<string, unknown> | undefined
  try {
    book = (await createBook(meta)) as Record<string, unknown>
  } catch (err: any) {
    // Lost a race against a concurrent scan of the same ISBN — return the
    // book that won instead of erroring out.
    if (isDuplicateError(err) && meta.isbn) {
      const existing = (await getBookByIsbn(meta.isbn)) as Record<string, unknown> | undefined
      if (existing) {
        setResponseStatus(event, 200)
        return { ...existing, ok: true, duplicate: true }
      }
    }
    throw err
  }

  setResponseStatus(event, 201)
  // `ok: true` lets the barcode-scanner app's responseIsOk() check report
  // success; the book fields remain available for our own frontend.
  return { ...book, ok: true }
})
