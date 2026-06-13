<script setup lang="ts">
import type { Shelf, Criterion } from '~/composables/useLibrary'

const props = defineProps<{ shelf?: Shelf | null }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const { toast } = useLibrary()

const isEdit = computed(() => !!props.shelf?.id)
const saving = ref(false)

const FIELDS = [
  { value: 'media_type', label: 'Format' },
  { value: 'title', label: 'Titel' },
  { value: 'subtitle', label: 'Untertitel' },
  { value: 'authors', label: 'Autor' },
  { value: 'publisher', label: 'Verlag' },
  { value: 'description', label: 'Beschreibung' },
  { value: 'categories', label: 'Kategorie' },
  { value: 'language', label: 'Sprache' },
  { value: 'isbn', label: 'ISBN' },
  { value: 'published_date', label: 'Erscheinungsdatum' },
]
const OPERATORS = [
  { value: 'contains', label: 'enthält' },
  { value: 'not_contains', label: 'enthält nicht' },
  { value: 'equals', label: 'ist gleich' },
  { value: 'starts_with', label: 'beginnt mit' },
  { value: 'ends_with', label: 'endet mit' },
]

const form = reactive({
  name: props.shelf?.name ?? '',
  type: props.shelf?.type ?? ('manual' as 'manual' | 'smart'),
  match_mode: props.shelf?.match_mode ?? ('all' as 'all' | 'any'),
  criteria: (props.shelf?.criteria?.length
    ? JSON.parse(JSON.stringify(props.shelf.criteria))
    : [{ field: 'title', operator: 'contains', value: '' }]) as Criterion[],
})

function addCriterion() {
  form.criteria.push({ field: 'title', operator: 'contains', value: '' })
}
function removeCriterion(i: number) {
  form.criteria.splice(i, 1)
}

async function save() {
  if (!form.name.trim()) {
    toast('Name ist erforderlich', 'error')
    return
  }
  saving.value = true
  const body: any = { name: form.name, type: form.type }
  if (form.type === 'smart') {
    body.match_mode = form.match_mode
    body.criteria = form.criteria.filter((c) => c.value.trim() !== '')
  }
  try {
    if (isEdit.value) {
      await $fetch(`/api/shelves/${props.shelf!.id}`, { method: 'PUT', body })
    } else {
      await $fetch('/api/shelves', { method: 'POST', body })
    }
    toast(isEdit.value ? 'Regal gespeichert' : 'Regal erstellt')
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
      <h2>{{ isEdit ? 'Regal bearbeiten' : 'Neues Regal' }}</h2>

      <div class="modal-row">
        <label>Name *</label>
        <input v-model="form.name" style="width: 100%" placeholder="z.B. Lieblingsbücher" />
      </div>

      <div v-if="!isEdit" class="modal-row">
        <label>Typ</label>
        <select v-model="form.type" style="width: 100%">
          <option value="manual">Manuell (Bücher selbst zuordnen)</option>
          <option value="smart">Smart (automatisch nach Kriterien)</option>
        </select>
      </div>

      <template v-if="form.type === 'smart'">
        <div class="modal-row">
          <label>Bücher müssen folgende Kriterien erfüllen:</label>
          <select v-model="form.match_mode" style="width: 100%">
            <option value="all">ALLE Kriterien (UND)</option>
            <option value="any">MINDESTENS EINES (ODER)</option>
          </select>
        </div>

        <div v-for="(c, i) in form.criteria" :key="i" class="criteria-row">
          <select v-model="c.field">
            <option v-for="f in FIELDS" :key="f.value" :value="f.value">{{ f.label }}</option>
          </select>
          <select v-model="c.operator">
            <option v-for="o in OPERATORS" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <select v-if="c.field === 'media_type'" v-model="c.value">
            <option v-for="m in MEDIA_TYPES" :key="m.value" :value="m.value">{{ m.label }}</option>
          </select>
          <input v-else v-model="c.value" placeholder="Wert" />
          <button class="btn btn-sm btn-danger" @click="removeCriterion(i)">✕</button>
        </div>
        <button class="btn btn-sm" @click="addCriterion">+ Kriterium</button>
      </template>

      <div class="modal-actions">
        <button class="btn" @click="emit('close')">Abbrechen</button>
        <button class="btn btn-primary" :disabled="saving" @click="save">
          <span v-if="saving" class="spinner"></span>
          Speichern
        </button>
      </div>
    </div>
  </div>
</template>
