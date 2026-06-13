import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { COVERS_DIR } from './db'

export interface BookMetadata {
  title: string
  subtitle: string | null
  authors: string | null
  isbn: string | null
  publisher: string | null
  published_date: string | null
  description: string | null
  page_count: number | null
  categories: string | null
  language: string | null
  cover_path: string | null
}

export const cleanIsbn = (raw: string) => raw.replace(/[^0-9Xx]/g, '').toUpperCase()

/**
 * Look up book metadata for an EAN-13 / ISBN online.
 * Primary source: Google Books. Fallback: Open Library.
 * Downloads the cover image into the covers directory and returns its
 * relative filename in `cover_path`.
 */
export async function lookupByEan(ean: string): Promise<BookMetadata> {
  const isbn = cleanIsbn(ean)
  if (!isbn) throw new Error('Leere/ungültige EAN')

  const meta =
    (await fromGoogleBooks(isbn)) ?? (await fromOpenLibrary(isbn))

  if (!meta) {
    throw new Error(`Keine Metadaten für EAN ${ean} gefunden`)
  }

  // Try to download a cover. Prefer the source-provided URL, fall back to
  // the Open Library cover service by ISBN.
  const coverUrl =
    meta._coverUrl ?? `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`
  meta.cover_path = await downloadCover(coverUrl, isbn)

  delete meta._coverUrl
  return meta
}

type RawMeta = BookMetadata & { _coverUrl?: string | null }

async function fromGoogleBooks(isbn: string): Promise<RawMeta | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`,
    )
    if (!res.ok) return null
    const data: any = await res.json()
    const v = data?.items?.[0]?.volumeInfo
    if (!v) return null

    let cover: string | null = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail ?? null
    if (cover) cover = cover.replace(/^http:/, 'https:').replace(/&zoom=\d/, '&zoom=1')

    return {
      title: v.title ?? 'Unbekannter Titel',
      subtitle: v.subtitle ?? null,
      authors: Array.isArray(v.authors) ? v.authors.join(', ') : null,
      isbn,
      publisher: v.publisher ?? null,
      published_date: v.publishedDate ?? null,
      description: v.description ?? null,
      page_count: typeof v.pageCount === 'number' ? v.pageCount : null,
      categories: Array.isArray(v.categories) ? v.categories.join(', ') : null,
      language: v.language ?? null,
      cover_path: null,
      _coverUrl: cover,
    }
  } catch {
    return null
  }
}

async function fromOpenLibrary(isbn: string): Promise<RawMeta | null> {
  try {
    const res = await fetch(
      `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
    )
    if (!res.ok) return null
    const data: any = await res.json()
    const b = data?.[`ISBN:${isbn}`]
    if (!b) return null

    return {
      title: b.title ?? 'Unbekannter Titel',
      subtitle: b.subtitle ?? null,
      authors: Array.isArray(b.authors) ? b.authors.map((a: any) => a.name).join(', ') : null,
      isbn,
      publisher: Array.isArray(b.publishers) ? b.publishers.map((p: any) => p.name).join(', ') : null,
      published_date: b.publish_date ?? null,
      description: typeof b.notes === 'string' ? b.notes : null,
      page_count: typeof b.number_of_pages === 'number' ? b.number_of_pages : null,
      categories: Array.isArray(b.subjects) ? b.subjects.map((s: any) => s.name).slice(0, 8).join(', ') : null,
      language: null,
      cover_path: null,
      _coverUrl: b.cover?.large ?? b.cover?.medium ?? null,
    }
  } catch {
    return null
  }
}

async function downloadCover(url: string, isbn: string): Promise<string | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    // Open Library returns a tiny 1x1 placeholder for unknown covers.
    if (buf.byteLength < 1000) return null

    const type = res.headers.get('content-type') ?? 'image/jpeg'
    const ext = type.includes('png') ? 'png' : 'jpg'
    const filename = `${isbn || Date.now()}.${ext}`
    await writeFile(join(COVERS_DIR, filename), buf)
    return filename
  } catch {
    return null
  }
}
