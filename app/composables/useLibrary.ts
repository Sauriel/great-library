export interface Book {
  id: number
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

let toastSeq = 0

export function useLibrary() {
  const shelves = useState<Shelf[]>('shelves', () => [])
  const toasts = useState<ToastMsg[]>('toasts', () => [])

  async function refreshShelves() {
    shelves.value = await $fetch<Shelf[]>('/api/shelves')
    return shelves.value
  }

  function toast(text: string, type: 'info' | 'error' = 'info') {
    const id = ++toastSeq
    toasts.value.push({ id, text, type })
    setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id)
    }, 4000)
  }

  return { shelves, toasts, refreshShelves, toast }
}

export const coverUrl = (book: Pick<Book, 'cover_path'>) =>
  book.cover_path ? `/covers/${book.cover_path}` : null
