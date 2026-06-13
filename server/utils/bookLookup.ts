import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { COVERS_DIR } from './db'

export type MediaType = 'book' | 'comic' | 'dvd' | 'bluray' | 'other'

export interface BookMetadata {
  media_type: MediaType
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

// Barcode formats (as sent by the scanner) that identify a physical product
// we can resolve online — books, comics, DVDs, Blu-rays, …
export const LOOKUP_TYPES = new Set(['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'ISBN'])

/**
 * Normalised dedup key for a scan. Product barcodes collapse to their digits
 * (so "978-0-…" and "9780…" match); anything else is keyed by type+content.
 */
export function jobCode(content: string, type: string): string {
  return LOOKUP_TYPES.has(type) ? cleanIsbn(content) : `${type}:${content}`
}

// Bookland barcodes (books/comics with an ISBN) start with 978/979.
const looksLikeIsbn = (digits: string) =>
  /^(978|979)\d{10}$/.test(digits) || /^\d{9}[\dX]$/.test(digits)

/**
 * Look up metadata for a scanned barcode and classify its media type.
 * ISBNs are resolved as books/comics via Google Books / Open Library;
 * other barcodes (DVDs, Blu-rays, …) via UPCitemdb. Downloads the cover
 * and returns its relative filename in `cover_path`.
 */
export async function lookupByEan(ean: string): Promise<BookMetadata> {
  const code = cleanIsbn(ean)
  if (!code) throw new Error('Leere/ungültige Nummer')

  let meta: RawMeta | null = null
  if (looksLikeIsbn(code)) {
    meta = (await fromGoogleBooks(code)) ?? (await fromOpenLibrary(code))
  }
  // Fall back to the product database (also catches books not in the book APIs).
  if (!meta) meta = await fromUpcItemDb(code)

  if (!meta) {
    throw new Error(`Keine Metadaten für Code ${ean} gefunden`)
  }

  const coverUrl =
    meta._coverUrl ??
    (looksLikeIsbn(code) ? `https://covers.openlibrary.org/b/isbn/${code}-L.jpg` : null)
  meta.cover_path = coverUrl ? await downloadCover(coverUrl, code) : null

  delete meta._coverUrl
  return meta
}

type RawMeta = BookMetadata & { _coverUrl?: string | null }

function classifyBook(categories: string | null): MediaType {
  const c = (categories ?? '').toLowerCase()
  if (c.includes('comic') || c.includes('graphic novel') || c.includes('manga')) return 'comic'
  return 'book'
}

function classifyProduct(title: string, description: string, category: string): MediaType {
  const t = `${title} ${description} ${category}`.toLowerCase()
  if (/blu-?ray|\buhd\b|\b4k\b|\bbd\b/.test(t)) return 'bluray'
  if (/\bdvd\b|video|\bvhs\b/.test(t)) return 'dvd'
  if (/comic|graphic novel|manga/.test(t)) return 'comic'
  if (/\bbook\b|paperback|hardcover/.test(t)) return 'book'
  return 'other'
}

async function fromGoogleBooks(isbn: string): Promise<RawMeta | null> {
  try {
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`)
    if (!res.ok) return null
    const data: any = await res.json()
    const v = data?.items?.[0]?.volumeInfo
    if (!v) return null

    let cover: string | null = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail ?? null
    if (cover) cover = cover.replace(/^http:/, 'https:').replace(/&zoom=\d/, '&zoom=1')
    const categories = Array.isArray(v.categories) ? v.categories.join(', ') : null

    return {
      media_type: classifyBook(categories),
      title: v.title ?? 'Unbekannter Titel',
      subtitle: v.subtitle ?? null,
      authors: Array.isArray(v.authors) ? v.authors.join(', ') : null,
      isbn,
      publisher: v.publisher ?? null,
      published_date: v.publishedDate ?? null,
      description: v.description ?? null,
      page_count: typeof v.pageCount === 'number' ? v.pageCount : null,
      categories,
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

    const categories = Array.isArray(b.subjects)
      ? b.subjects.map((s: any) => s.name).slice(0, 8).join(', ')
      : null

    return {
      media_type: classifyBook(categories),
      title: b.title ?? 'Unbekannter Titel',
      subtitle: b.subtitle ?? null,
      authors: Array.isArray(b.authors) ? b.authors.map((a: any) => a.name).join(', ') : null,
      isbn,
      publisher: Array.isArray(b.publishers) ? b.publishers.map((p: any) => p.name).join(', ') : null,
      published_date: b.publish_date ?? null,
      description: typeof b.notes === 'string' ? b.notes : null,
      page_count: typeof b.number_of_pages === 'number' ? b.number_of_pages : null,
      categories,
      language: null,
      cover_path: null,
      _coverUrl: b.cover?.large ?? b.cover?.medium ?? null,
    }
  } catch {
    return null
  }
}

async function fromUpcItemDb(code: string): Promise<RawMeta | null> {
  try {
    const res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`)
    if (!res.ok) return null
    const data: any = await res.json()
    const item = data?.items?.[0]
    if (!item?.title) return null

    const category: string = item.category ?? ''
    const description: string = item.description ?? ''
    const media_type = classifyProduct(item.title, description, category)
    const image = Array.isArray(item.images) ? item.images.find((u: string) => /^https:/.test(u)) ?? item.images[0] : null

    return {
      media_type,
      // Strip redundant "[DVD]" / "(Blu-ray)" noise from the title.
      title: String(item.title).replace(/\s*[\[(](dvd|blu-?ray|widescreen)[\])]/gi, '').trim() || item.title,
      subtitle: null,
      authors: item.brand || null,
      isbn: code,
      publisher: item.publisher || item.brand || null,
      published_date: null,
      description: description || null,
      page_count: null,
      categories: category || null,
      language: null,
      cover_path: null,
      _coverUrl: image,
    }
  } catch {
    return null
  }
}

async function downloadCover(url: string, code: string): Promise<string | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    // Cover services return a tiny placeholder when nothing is found.
    if (buf.byteLength < 1000) return null

    const type = res.headers.get('content-type') ?? 'image/jpeg'
    const ext = type.includes('png') ? 'png' : 'jpg'
    const filename = `${code || Date.now()}.${ext}`
    await writeFile(join(COVERS_DIR, filename), buf)
    return filename
  } catch {
    return null
  }
}
