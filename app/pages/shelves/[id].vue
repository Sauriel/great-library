<script setup lang="ts">
import type { Shelf, Book } from '~/composables/useLibrary'

const route = useRoute()
const router = useRouter()
const { refreshShelves, toast } = useLibrary()

const shelfId = computed(() => route.params.id as string)

const { data: shelf, refresh } = await useAsyncData<Shelf>(
  () => `shelf-${shelfId.value}`,
  () => $fetch(`/api/shelves/${shelfId.value}`),
  { watch: [shelfId] },
)

const showEdit = ref(false)
const editingBook = ref<Book | null>(null)
const showBookForm = ref(false)

const FIELD_LABELS: Record<string, string> = {
  media_type: 'Format', title: 'Titel', subtitle: 'Untertitel', authors: 'Autor',
  publisher: 'Verlag', description: 'Beschreibung', categories: 'Kategorie',
  language: 'Sprache', isbn: 'ISBN', published_date: 'Erscheinungsdatum',
}

// Show the readable label for a criterion value (e.g. "dvd" -> "DVD").
function critValue(field: string, value: string) {
  return field === 'media_type' ? mediaInfo(value).label : value
}
const OP_LABELS: Record<string, string> = {
  contains: 'enthält', not_contains: 'enthält nicht', equals: 'ist gleich',
  starts_with: 'beginnt mit', ends_with: 'endet mit',
}

async function refreshAll() {
  await Promise.all([refresh(), refreshShelves()])
}

async function deleteShelf() {
  if (!confirm(`Regal "${shelf.value?.name}" löschen? (Bücher bleiben erhalten)`)) return
  await $fetch(`/api/shelves/${shelfId.value}`, { method: 'DELETE' })
  toast('Regal gelöscht')
  await refreshShelves()
  router.push('/')
}

async function removeFromShelf(book: Book) {
  await $fetch(`/api/shelves/${shelfId.value}/books/${book.id}`, { method: 'DELETE' })
  await refreshAll()
}

async function move(index: number, dir: -1 | 1) {
  const books = shelf.value?.books
  if (!books) return
  const target = index + dir
  if (target < 0 || target >= books.length) return
  ;[books[index], books[target]] = [books[target], books[index]]
  await $fetch(`/api/shelves/${shelfId.value}/order`, {
    method: 'PUT',
    body: { order: books.map((b) => b.id) },
  })
}

function editBook(book: Book) {
  editingBook.value = book
  showBookForm.value = true
}
</script>

<template>
  <div v-if="shelf">
    <div class="page-header">
      <div>
        <h1>{{ shelf.type === 'smart' ? '✨' : '🗄️' }} {{ shelf.name }}</h1>
        <p class="subtitle">
          {{ shelf.books?.length ?? 0 }} Bücher ·
          {{ shelf.type === 'smart' ? 'Smartes Regal (automatisch)' : 'Manuelles Regal' }}
        </p>
      </div>
      <div class="toolbar">
        <button class="btn" @click="showEdit = true">✏️ Bearbeiten</button>
        <button class="btn btn-danger" @click="deleteShelf">🗑️ Regal löschen</button>
      </div>
    </div>

    <div
      v-if="shelf.type === 'smart' && shelf.criteria.length"
      style="background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.8rem 1rem; margin-bottom: 1.5rem; color: var(--muted); font-size: 0.9rem"
    >
      Regeln ({{ shelf.match_mode === 'all' ? 'alle' : 'mindestens eine' }}):
      <span v-for="(c, i) in shelf.criteria" :key="i">
        <strong style="color: var(--text)">{{ FIELD_LABELS[c.field] || c.field }}</strong>
        {{ OP_LABELS[c.operator] || c.operator }}
        „<strong style="color: var(--text)">{{ critValue(c.field, c.value) }}</strong>"<span v-if="i < shelf.criteria.length - 1">; </span>
      </span>
    </div>

    <!-- Manual shelf: ordered list with reorder controls -->
    <template v-if="shelf.type === 'manual'">
      <div v-if="shelf.books && shelf.books.length">
        <div v-for="(book, i) in shelf.books" :key="book.id" class="book-list-item">
          <div class="order-btns">
            <button class="btn btn-sm" :disabled="i === 0" @click="move(i, -1)">▲</button>
            <button class="btn btn-sm" :disabled="i === shelf.books.length - 1" @click="move(i, 1)">▼</button>
          </div>
          <img v-if="coverUrl(book)" :src="coverUrl(book)!" :alt="book.title" />
          <div v-else class="mini-ph"></div>
          <div class="meta">
            <div class="t">{{ mediaInfo(book.media_type).icon }} {{ book.title }}</div>
            <div class="a">{{ book.authors || '—' }}</div>
          </div>
          <button class="btn btn-sm" @click="editBook(book)">✏️</button>
          <button class="btn btn-sm btn-danger" @click="removeFromShelf(book)">Entfernen</button>
        </div>
      </div>
      <div v-else class="empty-state">
        <p>Dieses Regal ist leer.</p>
        <p>Füge Bücher über das 🗄️-Symbol auf einer Buchkarte hinzu.</p>
      </div>
    </template>

    <!-- Smart shelf: read-only grid of matched books -->
    <template v-else>
      <div v-if="shelf.books && shelf.books.length" class="book-grid">
        <BookCard
          v-for="book in shelf.books"
          :key="book.id"
          :book="book"
          @edit="editBook"
          @deleted="refreshAll"
          @changed="refreshAll"
        />
      </div>
      <div v-else class="empty-state">
        <p>Kein Buch erfüllt aktuell die Kriterien dieses smarten Regals.</p>
      </div>
    </template>

    <ShelfFormModal v-if="showEdit" :shelf="shelf" @close="showEdit = false" @saved="refreshAll" />
    <BookFormModal
      v-if="showBookForm"
      :book="editingBook"
      @close="showBookForm = false"
      @saved="refreshAll"
    />
  </div>
</template>
