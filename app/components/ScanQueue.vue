<script setup lang="ts">
import type { ScanJob } from '~/composables/useLibrary'

const emit = defineEmits<{ manual: [ScanJob] }>()
const { jobs, refreshQueue, toast } = useLibrary()

const active = computed(() => jobs.value.filter((j) => j.status === 'pending' || j.status === 'processing'))
const failed = computed(() => jobs.value.filter((j) => j.status === 'not_found' || j.status === 'error'))

async function dismiss(job: ScanJob) {
  await $fetch(`/api/queue/${job.id}`, { method: 'DELETE' })
  await refreshQueue()
}

async function retry(job: ScanJob) {
  await $fetch(`/api/queue/${job.id}/retry`, { method: 'POST' })
  toast('Erneuter Versuch eingereiht')
  await refreshQueue()
}
</script>

<template>
  <div v-if="jobs.length" class="queue-panel">
    <div class="queue-head">
      <span>📡 Scan-Warteschlange</span>
      <span v-if="active.length" class="pill">{{ active.length }} offen</span>
      <span v-if="failed.length" class="pill" style="color: var(--danger)">{{ failed.length }} ohne Treffer</span>
    </div>

    <div class="queue-list">
      <!-- In Bearbeitung / wartend -->
      <div v-for="job in active" :key="job.id" class="queue-item">
        <span class="spinner"></span>
        <div class="j-meta">
          <span class="j-code">{{ job.content }}</span>
          <small>{{ job.type }}</small>
        </div>
        <span class="j-status">{{ job.status === 'processing' ? 'wird gesucht…' : 'wartet' }}</span>
      </div>

      <!-- Nichts gefunden / Fehler -->
      <div v-for="job in failed" :key="job.id" class="queue-item failed">
        <span>⚠️</span>
        <div class="j-meta">
          <span class="j-code">{{ job.content }}</span>
          <small>{{ job.type }} · {{ job.message || 'nicht gefunden' }}</small>
        </div>
        <div class="j-actions">
          <button class="btn btn-sm" @click="emit('manual', job)">Manuell</button>
          <button class="btn btn-sm" title="Erneut versuchen" @click="retry(job)">↻</button>
          <button class="btn btn-sm btn-danger" title="Verwerfen" @click="dismiss(job)">✕</button>
        </div>
      </div>
    </div>
  </div>
</template>
