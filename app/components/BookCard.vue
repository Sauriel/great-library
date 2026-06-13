<script setup lang="ts">
import type { Book } from '~/composables/useLibrary'

const props = defineProps<{ book: Book }>()
const emit = defineEmits<{ edit: [Book]; deleted: []; changed: [] }>()

const { shelves, toast } = useLibrary()
const menuOpen = ref(false)
const cover = computed(() => coverUrl(props.book))
const media = computed(() => mediaInfo(props.book.media_type))
const manualShelves = computed(() => shelves.value.filter((s) => s.type === 'manual'))

async function remove() {
  if (!confirm(`"${props.book.title}" wirklich löschen?`)) return
  await $fetch(`/api/books/${props.book.id}`, { method: 'DELETE' })
  toast('Buch gelöscht')
  emit('deleted')
}

async function addToShelf(shelfId: number) {
  menuOpen.value = false
  try {
    await $fetch(`/api/shelves/${shelfId}/books`, {
      method: 'POST',
      body: { bookId: props.book.id },
    })
    toast('Zum Regal hinzugefügt')
    emit('changed')
  } catch (e: any) {
    toast(e?.data?.statusMessage || 'Fehler', 'error')
  }
}
</script>

<template>
  <div class="book-card">
    <div class="book-cover">
      <img v-if="cover" :src="cover" :alt="book.title" loading="lazy" />
      <div v-else class="placeholder">{{ book.title }}</div>
      <span class="media-badge" :title="media.label">{{ media.icon }} {{ media.label }}</span>
    </div>
    <div class="book-body">
      <p class="book-title">{{ book.title }}</p>
      <p class="book-author">{{ book.authors || '—' }}</p>
      <div class="book-actions">
        <button class="btn btn-sm" title="Bearbeiten" @click="emit('edit', book)">✏️</button>
        <div style="position: relative">
          <button class="btn btn-sm" title="Zu Regal hinzufügen" @click="menuOpen = !menuOpen">🗄️</button>
          <div
            v-if="menuOpen"
            style="position: absolute; bottom: 110%; left: 0; background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; padding: 0.3rem; z-index: 10; min-width: 160px; box-shadow: var(--shadow)"
          >
            <div
              v-for="s in manualShelves"
              :key="s.id"
              class="nav-link"
              style="padding: 0.4rem 0.6rem"
              @click="addToShelf(s.id)"
            >
              {{ s.name }}
            </div>
            <p v-if="!manualShelves.length" style="padding: 0.4rem 0.6rem; margin: 0; color: var(--muted); font-size: 0.8rem">
              Keine manuellen Regale
            </p>
          </div>
        </div>
        <button class="btn btn-sm btn-danger" title="Löschen" style="margin-left: auto" @click="remove">🗑️</button>
      </div>
    </div>
  </div>
</template>
