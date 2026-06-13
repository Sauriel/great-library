<script setup lang="ts">
import type { Book } from '~/composables/useLibrary'

const { refreshShelves, toast } = useLibrary()

const search = ref('')
const { data: books, refresh } = await useAsyncData<Book[]>(
  'books',
  () => $fetch('/api/books', { query: search.value ? { search: search.value } : {} }),
  { watch: [search], default: () => [] },
)

const showForm = ref(false)
const editing = ref<Book | null>(null)

const ean = ref('')
const scanning = ref(false)

function openAdd() {
  editing.value = null
  showForm.value = true
}
function openEdit(book: Book) {
  editing.value = book
  showForm.value = true
}

async function refreshAll() {
  await Promise.all([refresh(), refreshShelves()])
}

async function addByEan() {
  const content = ean.value.trim()
  if (!content) return
  scanning.value = true
  try {
    const book = await $fetch<Book>('/api/add', {
      method: 'POST',
      body: { content, type: 'EAN_13' },
    })
    toast(`„${book.title}" hinzugefügt`)
    ean.value = ''
    await refreshAll()
  } catch (e: any) {
    toast(e?.data?.statusMessage || 'EAN konnte nicht gefunden werden', 'error')
  } finally {
    scanning.value = false
  }
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Alle Bücher</h1>
        <p class="subtitle">{{ books?.length ?? 0 }} Bücher in deiner Bibliothek</p>
      </div>
      <div class="toolbar">
        <input v-model="search" placeholder="🔍 Suchen…" style="width: 200px" />
        <button class="btn" @click="openAdd">+ Manuell</button>
      </div>
    </div>

    <div
      class="toolbar"
      style="background: var(--surface); border: 1px solid var(--border); padding: 1rem; border-radius: var(--radius); margin-bottom: 1.5rem"
    >
      <strong style="margin-right: 0.5rem">📷 Per EAN/ISBN:</strong>
      <input
        v-model="ean"
        placeholder="EAN-13 / ISBN eingeben oder scannen"
        style="flex: 1; min-width: 220px"
        @keyup.enter="addByEan"
      />
      <button class="btn btn-primary" :disabled="scanning || !ean.trim()" @click="addByEan">
        <span v-if="scanning" class="spinner"></span>
        Suchen &amp; hinzufügen
      </button>
    </div>

    <div v-if="books && books.length" class="book-grid">
      <BookCard
        v-for="book in books"
        :key="book.id"
        :book="book"
        @edit="openEdit"
        @deleted="refreshAll"
        @changed="refreshShelves"
      />
    </div>
    <div v-else class="empty-state">
      <p style="font-size: 1.1rem">Noch keine Bücher 📭</p>
      <p>Füge dein erstes Buch per EAN/ISBN oder manuell hinzu.</p>
    </div>

    <BookFormModal
      v-if="showForm"
      :book="editing"
      @close="showForm = false"
      @saved="refreshAll"
    />
  </div>
</template>
