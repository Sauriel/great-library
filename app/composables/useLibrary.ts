export interface Book {
  id: number
  media_type: string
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

export interface Criterion {
  field: string
  operator: string
  value: string
}

export interface Shelf {
  id: number
  name: string
  type: 'manual' | 'smart'
  match_mode: 'all' | 'any'
  criteria: Criterion[]
  book_count?: number
  books?: Book[]
}

export interface ToastMsg {
  id: number
  text: string
  type: 'info' | 'error'
}

export interface ScanJob {
  id: number
  code: string
  content: string
  type: string
  status: 'pending' | 'processing' | 'not_found' | 'error'
  message: string | null
  created_at: string
}

let toastSeq = 0

export function useLibrary() {
  const shelves = useState<Shelf[]>('shelves', () => [])
  const toasts = useState<ToastMsg[]>('toasts', () => [])
  const jobs = useState<ScanJob[]>('jobs', () => [])

  async function refreshShelves() {
    shelves.value = await $fetch<Shelf[]>('/api/shelves')
    return shelves.value
  }

  async function refreshQueue() {
    jobs.value = await $fetch<ScanJob[]>('/api/queue')
    return jobs.value
  }

  function toast(text: string, type: 'info' | 'error' = 'info') {
    const id = ++toastSeq
    toasts.value.push({ id, text, type })
    setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id)
    }, 4000)
  }

  return { shelves, toasts, jobs, refreshShelves, refreshQueue, toast }
}

export const coverUrl = (book: Pick<Book, 'cover_path'>) =>
  book.cover_path ? `/covers/${book.cover_path}` : null

export interface MediaTypeInfo {
  value: string
  label: string
  plural: string
  icon: string
}

export const MEDIA_TYPES: MediaTypeInfo[] = [
  { value: 'book', label: 'Buch', plural: 'Bücher', icon: '📚' },
  { value: 'comic', label: 'Comic', plural: 'Comics', icon: '💥' },
  { value: 'dvd', label: 'DVD', plural: 'DVDs', icon: '📀' },
  { value: 'bluray', label: 'Blu-ray', plural: 'Blu-rays', icon: '💿' },
  { value: 'other', label: 'Sonstiges', plural: 'Sonstiges', icon: '🎬' },
]

export const mediaInfo = (type: string | null | undefined): MediaTypeInfo =>
  MEDIA_TYPES.find((m) => m.value === type) ?? MEDIA_TYPES[0]
