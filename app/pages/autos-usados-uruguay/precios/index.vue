<!-- The way into used cars by make and model: the makes, and the models of the biggest ones with a photo. -->
<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs :items="breadcrumbs" class="px-0 mb-2" />
    <PageHead :title="CAR_MODELS_INDEX.h1" align="start" class="mb-6">
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      Elegí el modelo y mirá cuántos hay en venta en Uruguay, desde cuánto se piden y de qué años se
      consiguen.
      <template v-if="data" #after>
        <VRow dense>
          <VCol cols="12" sm="8" md="6">
            <VTextField
              v-model="search"
              label="Buscar marca o modelo"
              placeholder="Ford Focus"
              prepend-inner-icon="mdi-magnify"
              variant="outlined"
              hide-details
              clearable
              data-testid="car-models-search"
            />
          </VCol>
          <VCol cols="12" class="mt-2">
            <CarsBodyChips v-model="bodies" :options="bodyOptions" />
          </VCol>
        </VRow>
        <p class="text-body-2 text-medium-emphasis mt-4 mb-0" aria-live="polite">
          <span v-if="matches.length === 1">1 modelo con diez avisos o más.</span>
          <span v-else>{{ matches.length }} modelos con diez avisos o más.</span>
          Leídos el <span>{{ formatCarDate(data.generatedAt) }}</span
          >.
          <template v-if="hasPhotos">Las fotos son de avisos de hoy.</template>
        </p>
      </template>
    </PageHead>

    <VAlert v-if="!data" type="info" variant="outlined" class="cu-gap-below">
      La lista se está actualizando. Mientras tanto podés buscar en el
      <NuxtLink :to="localePath(CARS_PATH)">directorio de autos usados</NuxtLink>.
    </VAlert>
    <EmptyResults
      v-else-if="!matches.length"
      art="autos"
      title="Ningún modelo con ese nombre"
      class="cu-gap-below"
      clearable
      @clear="clear"
    >
      Puede tener menos de diez avisos: buscalo en el
      <NuxtLink :to="localePath({ path: CARS_PATH, query: { q: search } })">directorio</NuxtLink>.
    </EmptyResults>
    <template v-else>
      <PageSection v-if="!filtering" id="marcas" title="Elegí la marca" free>
        <CarsBrandGrid :brands="data.brands" />
      </PageSection>
      <PageSection v-for="brand in brands" :id="brand.slug" :key="brand.slug">
        <template #title>
          <CarsBrandTitle :slug="brand.slug"
            ><span translate="no">{{ brand.name }}</span></CarsBrandTitle
          >
        </template>
        <CarsModelTiles :items="brand.tiles" />
        <VBtn
          variant="tonal"
          color="primary"
          append-icon="mdi-arrow-right"
          :to="localePath(carBrandPath(brand.slug))"
        >
          <span v-if="brand.total > 1"
            >Ver los {{ brand.total }} modelos de <span translate="no">{{ brand.name }}</span></span
          >
          <span v-else
            >Ver los avisos de <span translate="no">{{ brand.name }}</span></span
          >
        </VBtn>
      </PageSection>
    </template>

    <PageNextSteps :links="NEXT_STEPS" class="cu-gap-below" />
  </VContainer>
</template>

<script setup lang="ts">
import { CAR_MODELS_INDEX, CAR_MODELS_PATH, carModelTile } from '~/utils/carModelPage'
import {
  carBrandIndexable,
  carBrandPath,
  carModelBodies,
  carModelBrands,
  carPagesLd,
  filterCarModels,
  type CarModelsIndexResponse,
} from '~/utils/carBrandPage'
import { CAR_ADVISOR_PATH } from '~/utils/carAdvisorFigures'
import { CAR_COMPARE_PATH } from '~/utils/carCompare'
import { CARS_PATH, formatCarDate } from '~/utils/cars'
import type { PublicCarBodyType } from '~/utils/carsPublic'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

/** Una fila en el escritorio, dos en el teléfono; los demás, en la página de la marca. */
const MODELS_PER_BRAND = 4
/** Sin filtros: las que más avisos tienen. Las otras están en la grilla de marcas. */
const BRANDS_WITH_MODELS = 10
const NEXT_STEPS = [
  {
    to: CARS_PATH,
    label: 'Todos los autos usados',
    note: 'El directorio, con filtros de precio, año, kilómetros y caja',
  },
  {
    to: CAR_ADVISOR_PATH,
    label: '¿Qué auto me conviene?',
    note: 'Según tu presupuesto y el uso que le vas a dar',
  },
  { to: CAR_COMPARE_PATH, label: 'Comparar modelos', note: 'Hasta tres, lado a lado' },
]

const localePath = useLocalePath()
const { data } = await useAsyncData('car-models', () =>
  $fetch<CarModelsIndexResponse>('/api/cars/modelos')
)
if (import.meta.server && !data.value) {
  // Una falla pasajera es un 503: con 200 y `noindex` Google sacaría la página del índice.
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 503)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
}

const search = ref<string | null>('')
const bodies = ref<PublicCarBodyType[]>([])
const clear = () => {
  search.value = ''
  bodies.value = []
}
const filtering = computed(() => !!search.value?.trim() || bodies.value.length > 0)
const models = computed(() => data.value?.models ?? [])
const hasPhotos = computed(() => models.value.some(row => row.photo))
const bodyOptions = computed(() => carModelBodies(models.value))
const matches = computed(() =>
  filterCarModels(models.value, { search: search.value, bodies: bodies.value })
)
const brands = computed(() => {
  const summaries = new Map((data.value?.brands ?? []).map(brand => [brand.slug, brand]))
  // Los avisos de toda la marca: el mismo orden que la grilla.
  const totals = new Map([...summaries.values()].map(brand => [brand.name, brand.listings]))
  return carModelBrands(matches.value, totals)
    .slice(0, filtering.value ? undefined : BRANDS_WITH_MODELS)
    .map(brand => ({
      slug: brand.slug,
      name: brand.name,
      total: summaries.get(brand.slug)?.models ?? brand.models.length,
      // Quien filtra ve todo lo que coincide.
      tiles: brand.models
        .slice(0, filtering.value ? undefined : MODELS_PER_BRAND)
        .map(row => carModelTile(row, localePath)),
    }))
})

const breadcrumbs = computed(() => [
  { title: 'Autos usados', to: localePath(CARS_PATH) },
  { title: 'Modelos' },
])
const { canonicalUrl } = usePageSeo(() => ({
  path: CAR_MODELS_PATH,
  title: CAR_MODELS_INDEX.title,
  description: CAR_MODELS_INDEX.description,
  crumb: 'Modelos',
  parents: [{ label: 'Autos usados', path: CARS_PATH }],
  type: 'website' as const,
  graph: data.value
    ? [
        carPagesLd({
          name: CAR_MODELS_INDEX.h1,
          path: CAR_MODELS_PATH,
          items: data.value.brands
            .filter(carBrandIndexable)
            .map(brand => ({ name: `${brand.name} usados`, path: carBrandPath(brand.slug) })),
        }),
      ]
    : [],
  // Sin la lista no hay nada que ofrecerle a Google.
  robots: data.value ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>
