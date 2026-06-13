<script setup lang="ts">
import type { Book, ScanJob } from '~/composables/useLibrary'

const { refreshShelves, refreshQueue, jobs, toast } = useLibrary()

const search = ref('')
const { data: books, refresh } = await useAsyncData<Book[]>(
  'books',
  () => $fetch('/api/books', { query: search.value ? { search: search.value } : {} }),
  { watch: [search], default: () => [] },
)

const showForm = ref(false)
const editing = ref<Book | null>(null)
// Job to remove from the queue once a "manual" add from it is saved.
const formJobId = ref<number | null>(null)

const ean = ref('')

// --- Scan queue polling: refresh the list whenever an active job finishes ---
let pollTimer: ReturnType<typeof setInterval> | null = null
const activeCount = computed(
  () => jobs.value.filter((j) => j.status === 'pending' || j.status === 'processing').length,
)

onMounted(async () => {
  await refreshQueue()
  let prevActive = activeCount.value
  pollTimer = setInterval(async () => {
    await refreshQueue()
    // Something finished processing -> new entries may have appeared.
    if (activeCount.value < prevActive) await refreshAll()
    prevActive = activeCount.value
  }, 2000)
})
onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
})

// Filter by media type ('' = all).
const filter = ref('')
const counts = computed(() => {
  const c: Record<string, number> = {}
  for (const b of books.value ?? []) c[b.media_type] = (c[b.media_type] ?? 0) + 1
  return c
})
const visibleTypes = computed(() => MEDIA_TYPES.filter((m) => counts.value[m.value]))
const filteredBooks = computed(() =>
  filter.value ? (books.value ?? []).filter((b) => b.media_type === filter.value) : books.value ?? [],
)

function openAdd() {
  editing.value = null
  formJobId.value = null
  showForm.value = true
}
function openEdit(book: Book) {
  editing.value = book
  formJobId.value = null
  showForm.value = true
}

// Open the manual form pre-filled from a "not found" queue job.
function manualFromJob(job: ScanJob) {
  editing.value = { isbn: job.code } as Book
  formJobId.value = job.id
  showForm.value = true
}

async function refreshAll() {
  await Promise.all([refresh(), refreshShelves()])
}

// After saving the manual form, drop the originating queue job (if any).
async function onFormSaved() {
  if (formJobId.value != null) {
    await $fetch(`/api/queue/${formJobId.value}`, { method: 'DELETE' }).catch(() => {})
    formJobId.value = null
    await refreshQueue()
  }
  await refreshAll()
}

async function addByEan() {
  const content = ean.value.trim()
  if (!content) return
  try {
    await $fetch('/api/add', { method: 'POST', body: { content, type: 'EAN_13' } })
    toast('In die Warteschlange aufgenommen')
    ean.value = ''
    await refreshQueue()
  } catch (e: any) {
    toast(e?.data?.statusMessage || 'Konnte nicht eingereiht werden', 'error')
  }
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Meine Sammlung</h1>
        <p class="subtitle">{{ books?.length ?? 0 }} Einträge in deiner Bibliothek</p>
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
      <strong style="margin-right: 0.5rem">📷 Per Barcode:</strong>
      <input
        v-model="ean"
        placeholder="EAN / ISBN / UPC eingeben oder scannen"
        style="flex: 1; min-width: 220px"
        @keyup.enter="addByEan"
      />
      <button class="btn btn-primary" :disabled="!ean.trim()" @click="addByEan">
        Einreihen
      </button>
    </div>

    <ScanQueue @manual="manualFromJob" />

    <div v-if="books && books.length" class="filter-tabs">
      <span class="filter-tab" :class="{ active: filter === '' }" @click="filter = ''">
        Alle <span class="count">{{ books.length }}</span>
      </span>
      <span
        v-for="m in visibleTypes"
        :key="m.value"
        class="filter-tab"
        :class="{ active: filter === m.value }"
        @click="filter = m.value"
      >
        {{ m.icon }} {{ m.plural }} <span class="count">{{ counts[m.value] }}</span>
      </span>
    </div>

    <div v-if="filteredBooks.length" class="book-grid">
      <BookCard
        v-for="book in filteredBooks"
        :key="book.id"
        :book="book"
        @edit="openEdit"
        @deleted="refreshAll"
        @changed="refreshShelves"
      />
    </div>
    <div v-else class="empty-state">
      <p style="font-size: 1.1rem">{{ books && books.length ? 'Keine Treffer in dieser Kategorie.' : 'Noch keine Einträge 📭' }}</p>
      <p v-if="!books || !books.length">Füge deinen ersten Eintrag per Barcode oder manuell hinzu.</p>
    </div>

    <BookFormModal
      v-if="showForm"
      :book="editing"
      @close="showForm = false"
      @saved="onFormSaved"
    />
  </div>
</template>
