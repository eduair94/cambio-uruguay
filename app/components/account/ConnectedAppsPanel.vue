<!-- The applications the reader gave access to their account (docs/api/OAUTH.md), and how to end it. -->
<template>
  <section id="aplicaciones" class="mb-8">
    <h2 class="cu-block-title mb-1">Aplicaciones conectadas</h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Asistentes de IA y programas que pueden ver tu cuenta. Para conectar el tuyo, seguí los pasos
      de
      <NuxtLink :to="`${localePath('/buscar-con-ia')}#tu-cuenta`">Buscar con tu IA</NuxtLink>.
    </p>
    <LoadingState v-if="state === 'loading'" label="Buscando tus aplicaciones…" />
    <LoadError v-else-if="state === 'error'" @retry="load" />
    <p v-else-if="!apps.length" class="mb-0">Ninguna aplicación tiene acceso a tu cuenta.</p>
    <div v-else class="record-grid">
      <RecordCard
        v-for="app in apps"
        :key="app.id"
        icon="mdi-robot-outline"
        :title="app.name"
        title-tag="h3"
      >
        <template #status>
          <span class="notranslate">{{ app.destination.label }}</span>
        </template>
        <BulletList class="text-body-2 mb-0">
          <li>{{ app.scopes.includes('account:write') ? 'Ve y cambia' : 'Sólo ve' }}</li>
          <li>
            <span>Conectada el</span> <span>{{ formatDay(app.createdAt) }}</span>
          </li>
          <li>
            <span>Último uso:</span> <span>{{ formatDay(app.lastUsedAt) }}</span>
          </li>
        </BulletList>
        <template #foot>
          <VBtn
            variant="text"
            color="danger-ink"
            prepend-icon="mdi-link-off"
            @click="((ending = app), (open = true))"
          >
            Quitar acceso
          </VBtn>
        </template>
      </RecordCard>
    </div>
    <ConfirmRemoveDialog
      v-model="open"
      title="¿Quitar el acceso?"
      text="La aplicación deja de ver tu cuenta enseguida. Tus avisos y tus listas quedan como están."
      action="Quitar acceso"
      :loading="busy"
      @confirm="end"
    />
  </section>
</template>

<script setup lang="ts">
import { formatDay } from '~/utils/apiKeys'
import type { OAuthConnectedApp } from '~/utils/oauth'

const localePath = useLocalePath()
const { authFetch } = useAuthFetch()
const apps = ref<OAuthConnectedApp[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')
const ending = ref<OAuthConnectedApp | null>(null)
const open = ref(false)
const busy = ref(false)

async function load() {
  state.value = 'loading'
  try {
    apps.value = await authFetch<OAuthConnectedApp[]>('/api/me/connected-apps')
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

async function end() {
  if (!ending.value) return
  busy.value = true
  try {
    await authFetch(`/api/me/connected-apps/${ending.value.id}`, { method: 'DELETE' })
  } catch {
    // Already ended from another tab, or the server did not answer: the list says which.
  } finally {
    busy.value = false
    open.value = false
  }
  await load()
}

onMounted(load)
</script>
