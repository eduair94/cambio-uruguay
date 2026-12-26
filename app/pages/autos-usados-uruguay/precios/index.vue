<!-- Every used-car model with adverts today, by brand: the way into the page of each one. -->
<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs :items="breadcrumbs" class="px-0 mb-2" />
    <PageHead :title="CAR_MODELS_INDEX.h1" align="start" class="mb-6">
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      Elegí el modelo y mirá cuántos hay en venta en Uruguay, cuál es el más barato y cuánto se pide
      según el año y la versión.
      <template v-if="data" #after>
        <VRow>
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
        </VRow>
        <p class="text-body-2 text-medium-emphasis mt-3 mb-0" aria-live="polite">
          {{ shown }} modelos con diez avisos o más, leídos el
          <span>{{ formatCarDate(data.generatedAt) }}</span
          >.
        </p>
      </template>
    </PageHead>

    <VAlert v-if="!data" type="info" variant="outlined" class="cu-gap-below">
      La lista se está actualizando. Mientras tanto podés buscar en el
      <NuxtLink :to="localePath(CARS_PATH)">directorio de autos usados</NuxtLink>.
    </VAlert>
    <EmptyResults
      v-else-if="!brands.length"
      art="autos"
      title="Ningún modelo con ese nombre"
      class="cu-gap-below"
      clearable
      @clear="search = ''"
    >
      Puede tener menos de diez avisos: buscalo en el
      <NuxtLink :to="localePath({ path: CARS_PATH, query: { q: search } })">directorio</NuxtLink>.
    </EmptyResults>
    <PageSection v-for="brand in brands" :id="brand.slug" :key="brand.slug">
      <template #title>
        <span translate="no">{{ brand.name }}</span>
      </template>
      <LinkRows
        :items="brand.rows"
        :visible="searching ? undefined : MODELS_IN_SIGHT"
        more-label="Ver más modelos"
      />
    </PageSection>

    <PageNextSteps :links="NEXT_STEPS" class="cu-gap-below" />
  </VContainer>
</template>

<script setup lang="ts">
import {
  CAR_MODELS_INDEX,
  CAR_MODELS_PATH,
  carModelBrands,
  carModelLinkRow,
  type CarModelsIndexResponse,
} from '~/utils/carModelPage'
import { CAR_ADVISOR_PATH } from '~/utils/carAdvisorFigures'
import { CAR_COMPARE_PATH } from '~/utils/carCompare'
import { CARS_PATH, formatCarDate } from '~/utils/cars'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

/** Por marca; los demás quedan plegados, igual en el HTML. */
const MODELS_IN_SIGHT = 6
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
const searching = computed(() => !!search.value?.trim())
const brands = computed(() =>
  carModelBrands(data.value?.models ?? [], search.value ?? '').map(brand => ({
    ...brand,
    rows: brand.models.map(model => carModelLinkRow(model, localePath)),
  }))
)
const shown = computed(() => brands.value.reduce((sum, brand) => sum + brand.models.length, 0))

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
  // Sin la lista no hay nada que ofrecerle a Google.
  robots: data.value ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>
