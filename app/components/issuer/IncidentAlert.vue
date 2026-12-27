<template>
  <VAlert
    v-if="incident"
    type="warning"
    variant="tonal"
    :density="compact ? 'compact' : 'comfortable'"
    icon="mdi-shield-alert-outline"
  >
    <template v-if="compact">
      <p class="text-body-2 mt-0 mb-1">
        <strong>{{ incident.issuerName }}:</strong> <span>{{ incident.short }}</span>
        <span v-if="borrowed" class="d-block mt-1">
          Esta app usa la cuenta de <strong>{{ incident.issuerName }}</strong
          >, así que puede no dejarte entrar.
        </span>
        <span v-if="capped" class="d-block mt-1">
          Mientras dure, su puntaje queda en {{ score }}; sin el incidente sumaría
          {{ rubricScore }}.
        </span>
      </p>
      <NuxtLink :to="localePath(incident.notePath)" class="cu-link text-body-2">
        Qué funciona hoy
      </NuxtLink>
    </template>

    <template v-else>
      <p class="text-subtitle-1 font-weight-bold mt-0 mb-1">
        <span>{{ incident.issuerName }}</span
        >: <span>{{ incident.title }}</span>
      </p>
      <p class="text-body-2 cu-prose mt-0 mb-3">
        <span>{{ incident.summary }}</span>
        <span v-if="borrowed" class="d-block mt-1">
          Esta app usa la cuenta de <strong>{{ incident.issuerName }}</strong
          >, así que puede no dejarte entrar.
        </span>
        <span v-if="capped" class="d-block mt-1">
          Mientras dure, su puntaje queda en {{ score }}; sin el incidente sumaría
          {{ rubricScore }}.
        </span>
      </p>
      <VRow dense>
        <VCol v-for="list in lists" :key="list.title" cols="12" md="6">
          <p class="text-body-2 font-weight-bold mt-0 mb-1">{{ list.title }}</p>
          <ul class="cu-list-reset text-body-2">
            <li v-for="item in list.items" :key="item" class="d-flex align-start ga-2 mb-1">
              <VIcon size="18" class="flex-shrink-0" aria-hidden="true">{{ list.icon }}</VIcon>
              <span>{{ item }}</span>
            </li>
          </ul>
        </VCol>
      </VRow>
      <p class="text-body-2 cu-prose mt-2 mb-2">
        <strong>Sin confirmar:</strong> <span>{{ incident.unknown }}</span>
      </p>
      <p class="text-body-2 cu-prose mt-0 mb-3">
        <strong>Cuidado con los mensajes falsos:</strong> <span>{{ incident.advice }}</span>
      </p>
      <VBtn
        :to="localePath(incident.notePath)"
        variant="tonal"
        size="small"
        append-icon="mdi-arrow-right"
        class="mb-3"
      >
        Seguir el caso
      </VBtn>
      <p class="text-caption mt-0 mb-0">
        <span>Fuentes leídas el {{ updatedLabel }}:</span>
        <template v-for="(source, i) in incident.sources" :key="source.url">
          <span v-if="i > 0" aria-hidden="true"> · </span>{{ ' ' }}
          <a :href="source.url" target="_blank" rel="noopener noreferrer" class="cu-link">{{
            source.label
          }}</a>
        </template>
      </p>
    </template>
  </VAlert>
</template>

<script setup lang="ts">
import { dateLabel } from '~/utils/entityPages'
import { activeIncident } from '~/utils/issuerIncidents'

/**
 * El aviso de un emisor con un incidente activo. Sin incidente no dibuja nada, así que una lista lo
 * pone en todas sus filas y sólo aparece donde corresponde.
 */
const props = defineProps<{
  issuerId: string
  /** Un renglón y el enlace a la nota, para una fila de una lista. */
  compact?: boolean
  /** El puntaje publicado y el de la rúbrica, donde la lista muestra uno: el aviso explica el tope. */
  score?: number
  rubricScore?: number
}>()

const localePath = useLocalePath()

const incident = computed(() => activeIncident(props.issuerId))
/** The incident is not its own: it signs in with the account of the issuer that has it. */
const borrowed = computed(() => incident.value && incident.value.issuerId !== props.issuerId)
const capped = computed(
  () =>
    props.score !== undefined && props.rubricScore !== undefined && props.score < props.rubricScore
)
const updatedLabel = computed(() => (incident.value ? dateLabel(incident.value.updatedAt) : ''))
const lists = computed(() => [
  { title: 'Funciona', icon: 'mdi-check', items: incident.value?.works ?? [] },
  { title: 'No funciona', icon: 'mdi-close', items: incident.value?.down ?? [] },
])
</script>
