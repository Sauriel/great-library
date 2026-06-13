<script setup lang="ts">
import type { Book } from '~/composables/useLibrary'

const props = defineProps<{ book?: Book | null }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const { toast } = useLibrary()

const isEdit = computed(() => !!props.book?.id)
const saving = ref(false)

const form = reactive({
  media_type: props.book?.media_type ?? 'book',
  title: props.book?.title ?? '',
  subtitle: props.book?.subtitle ?? '',
  authors: props.book?.authors ?? '',
  isbn: props.book?.isbn ?? '',
  publisher: props.book?.publisher ?? '',
  published_date: props.book?.published_date ?? '',
  page_count: props.book?.page_count ?? '',
  categories: props.book?.categories ?? '',
  language: props.book?.language ?? '',
  description: props.book?.description ?? '',
})

async function save() {
  if (!form.title.trim()) {
    toast('Titel ist erforderlich', 'error')
    return
  }
  saving.value = true
  try {
    if (isEdit.value) {
      await $fetch(`/api/books/${props.book!.id}`, { method: 'PUT', body: form })
      toast('Buch aktualisiert')
    } else {
      await $fetch('/api/books', { method: 'POST', body: form })
      toast('Buch hinzugefügt')
    }
    emit('saved')
    emit('close')
  } catch (e: any) {
    toast(e?.data?.statusMessage || 'Speichern fehlgeschlagen', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal">
      <h2>{{ isEdit ? 'Buch bearbeiten' : 'Buch manuell hinzufügen' }}</h2>

      <div class="modal-row">
        <label>Format</label>
        <select v-model="form.media_type" style="width: 100%">
          <option v-for="m in MEDIA_TYPES" :key="m.value" :value="m.value">
            {{ m.icon }} {{ m.label }}
          </option>
        </select>
      </div>
      <div class="modal-row">
        <label>Titel *</label>
        <input v-model="form.title" style="width: 100%" placeholder="Titel" />
      </div>
      <div class="modal-row">
        <label>Untertitel</label>
        <input v-model="form.subtitle" style="width: 100%" />
      </div>
      <div class="modal-grid">
        <div class="modal-row">
          <label>Autor(en)</label>
          <input v-model="form.authors" style="width: 100%" placeholder="Komma-getrennt" />
        </div>
        <div class="modal-row">
          <label>ISBN / EAN</label>
          <input v-model="form.isbn" style="width: 100%" />
        </div>
        <div class="modal-row">
          <label>Verlag</label>
          <input v-model="form.publisher" style="width: 100%" />
        </div>
        <div class="modal-row">
          <label>Erscheinungsdatum</label>
          <input v-model="form.published_date" style="width: 100%" />
        </div>
        <div class="modal-row">
          <label>Seiten</label>
          <input v-model="form.page_count" type="number" style="width: 100%" />
        </div>
        <div class="modal-row">
          <label>Sprache</label>
          <input v-model="form.language" style="width: 100%" placeholder="z.B. de" />
        </div>
      </div>
      <div class="modal-row">
        <label>Kategorien</label>
        <input v-model="form.categories" style="width: 100%" placeholder="Komma-getrennt" />
      </div>
      <div class="modal-row">
        <label>Beschreibung</label>
        <textarea v-model="form.description"></textarea>
      </div>

      <div class="modal-actions">
        <button class="btn" @click="emit('close')">Abbrechen</button>
        <button class="btn btn-primary" :disabled="saving" @click="save">
          <span v-if="saving" class="spinner"></span>
          {{ isEdit ? 'Speichern' : 'Hinzufügen' }}
        </button>
      </div>
    </div>
  </div>
</template>
