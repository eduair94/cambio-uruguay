<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Cortadoras de césped', to: localePath(CORTACESPED_PATH) },
        { title: landing.name },
      ]"
      class="px-0 pb-2"
    />
    <header class="mb-6">
      <h1 class="cu-page-title mb-2">{{ landing.name }}</h1>
      <DirectoryLead>
        {{ landing.lead }}
        <template v-if="readAt">
          Última lectura el {{ readAt }}. Son precios pedidos en avisos, no precios de venta
          cerrados.
        </template>
      </DirectoryLead>
    </header>

    <CortacespedDirectory
      v-if="payload.status === 'ok'"
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :pending="pending"
      @update="update"
    />
    <VAlert
      v-else
      type="warning"
      variant="tonal"
      density="comfortable"
      icon="mdi-database-off-outline"
      class="mb-6"
    >
      No pudimos leer el directorio en este momento. Probá de nuevo en unos minutos.
    </VAlert>

    <SearchLandingsLinks :landings="MOWER_LANDINGS" :current="landing.path" />
  </VContainer>
</template>

<script setup lang="ts">
import { CORTACESPED_PATH, cortacespedLongDate } from '~/utils/cortacesped'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { MOWER_LANDINGS } from '~/utils/searchLandings/mowers'

// El directorio de cortadoras con un filtro puesto: /cortadoras-de-cesped-uruguay/tractores.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const landing = useSearchLanding(MOWER_LANDINGS)
const { query, data, pending, payload, update } = await useCortacespedDirectory({ landing })

const readAt = computed(() => cortacespedLongDate(payload.value.coverage?.generatedAt || null))

useSearchLandingSeo({
  landing,
  directory: { label: 'Cortadoras de césped', path: CORTACESPED_PATH },
  tag: 'JARDÍN · PRECIOS',
  total: () => payload.value.total,
  failed: () => payload.value.status !== 'ok',
  // The adverts have no page here: the list in the schema would only point outside.
  items: () => [],
})
</script>
