<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Celulares', to: localePath(PHONES_PATH) },
        { title: landing.name },
      ]"
      class="px-0 pb-2"
    />
    <header class="mb-6">
      <h1 class="cu-page-title mb-2">{{ landing.name }}</h1>
      <DirectoryLead>
        {{ landing.lead }}
        <template v-if="readAt">Última lectura el {{ readAt }}.</template>
      </DirectoryLead>
    </header>

    <PhonesDirectory v-if="cards.length" :query="query" :cards="cards" @update="update" />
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

    <SearchLandingsLinks :landings="PHONE_LANDINGS" :current="landing.path" />
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { PHONES_PATH, phoneOffers, phoneSearch } from '~/utils/phoneDirectory'
import { PHONE_LANDINGS } from '~/utils/searchLandings/phones'

// El directorio de celulares con un filtro puesto: /celulares-uruguay/celulares-samsung.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const landing = useSearchLanding(PHONE_LANDINGS)
const { data, cards, query, update } = await usePhonesDirectory({ landing })

const readAt = computed(() => {
  const date = new Date(data.value?.generatedAt || '')
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('es-UY', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'America/Montevideo',
      })
})
const found = computed(() => phoneSearch(cards.value, query.value))

useSearchLandingSeo({
  landing,
  directory: { label: 'Celulares', path: PHONES_PATH },
  tag: 'CELULARES · PRECIOS',
  // Offers, not models: one per seller of a new phone and one per used advert, as the description says.
  total: () => phoneOffers(found.value, query.value.estado),
  failed: () => !cards.value.length,
  items: () => found.value.map(card => ({ name: card.name, path: `${PHONES_PATH}/${card.slug}` })),
})
</script>
