<script setup lang="ts">
const { shelves, toasts, refreshShelves } = useLibrary()
const showShelfModal = ref(false)

await useAsyncData('shelves-nav', () => refreshShelves())

const manualShelves = computed(() => shelves.value.filter((s) => s.type === 'manual'))
const smartShelves = computed(() => shelves.value.filter((s) => s.type === 'smart'))
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <p class="brand">📚 Große Bibliothek</p>

      <NuxtLink to="/" class="nav-link">
        <span>Meine Sammlung</span>
      </NuxtLink>

      <div class="nav-section-title">
        <span>Regale</span>
        <span class="btn btn-sm" style="padding: 0 0.4rem" @click="showShelfModal = true">+</span>
      </div>
      <NuxtLink v-for="s in manualShelves" :key="s.id" :to="`/shelves/${s.id}`" class="nav-link">
        <span>🗄️ {{ s.name }}</span>
        <span class="badge">{{ s.book_count }}</span>
      </NuxtLink>
      <p v-if="!manualShelves.length" class="nav-link" style="cursor: default; font-size: 0.82rem">
        Noch keine Regale
      </p>

      <div class="nav-section-title"><span>Smarte Regale</span></div>
      <NuxtLink v-for="s in smartShelves" :key="s.id" :to="`/shelves/${s.id}`" class="nav-link">
        <span>✨ {{ s.name }}</span>
        <span class="badge">{{ s.book_count }}</span>
      </NuxtLink>
      <p v-if="!smartShelves.length" class="nav-link" style="cursor: default; font-size: 0.82rem">
        Noch keine smarten Regale
      </p>
    </aside>

    <main class="content">
      <slot />
    </main>

    <ShelfFormModal v-if="showShelfModal" @close="showShelfModal = false" @saved="refreshShelves()" />

    <div>
      <div v-for="t in toasts" :key="t.id" class="toast" :class="{ error: t.type === 'error' }">
        {{ t.text }}
      </div>
    </div>
  </div>
</template>
