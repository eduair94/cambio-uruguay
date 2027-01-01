<!-- Una marca de autos usados: todos sus modelos con foto, cuántos hay de cada uno y desde cuánto. -->
<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs :items="breadcrumbs" class="px-0 mb-2" />

    <template v-if="!data">
      <h1 class="cu-section-title mb-3">
        {{ failureCode === 404 ? 'Esa marca no tiene página' : 'No pudimos cargar la marca' }}
      </h1>
      <p v-if="failureCode === 404" class="mb-4">
        Puede tener muy pocos avisos: buscala en el
        <NuxtLink :to="localePath({ path: CARS_PATH, query: { brand: slug } })"
          >directorio de autos usados</NuxtLink
        >.
      </p>
      <VBtn color="primary" :to="localePath(CAR_MODELS_PATH)">Ver todas las marcas</VBtn>
    </template>

    <template v-else>
      <PageHead align="start" class="mb-6">
        <template #title>
          <span translate="no">{{ name }}</span> usados en venta en Uruguay
        </template>
        <template #share><ShareButtons corner :url="canonicalUrl" /></template>
        Hoy hay {{ total }} avisos de <b translate="no">{{ name }}</b> usado en Mercado Libre,
        Facebook Marketplace y las webs de automotoras.
        <template v-if="cheapest">
          El más barato es un <b translate="no">{{ cheapest.model }}</b> que pide
          <b>{{ formatCarUsd(cheapest.fromUsd!) }}</b
          >.
        </template>
        <template #after>
          <VBtn color="primary" class="cu-cta-btn" :to="directoryLink">
            Ver los {{ total }} avisos
          </VBtn>
          <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
            Avisos leídos el <span>{{ formatCarDate(data.generatedAt) }}</span
            >. Son precios pedidos, no una tasación.
            <template v-if="data.models.some(row => row.photo)"
              >Las fotos son de esos avisos.</template
            >
          </p>
        </template>
      </PageHead>

      <PageSection id="modelos" free>
        <template #title>
          <CarsBrandTitle :slug="data.brand.slug"
            >Modelos de <span translate="no">{{ name }}</span></CarsBrandTitle
          >
        </template>
        <div v-if="data.models.length > 4" class="brand-tools">
          <CarsBodyChips v-model="bodies" :options="bodyOptions" />
          <VSelect
            v-model="sort"
            :items="CAR_MODEL_SORTS"
            label="Ordenar"
            density="comfortable"
            variant="outlined"
            hide-details
            class="brand-tools__sort"
            data-testid="car-brand-sort"
          />
        </div>
        <CarsModelTiles :items="tiles" :eager="2" />
        <template v-if="data.small.length">
          <h3 class="cu-block-title mt-6 mb-3">Con menos de cinco avisos</h3>
          <LinkRows :items="small" :visible="6" more-label="Ver más modelos" />
        </template>
      </PageSection>

      <PageSection v-if="data.listings.length" id="avisos">
        <template #title>
          Avisos de <span translate="no">{{ name }}</span> de hoy
        </template>
        <div class="cu-listing-grid">
          <CarsListingCard v-for="car in data.listings" :key="car.key" :car="car" />
        </div>
        <VBtn color="primary" class="cu-cta-btn" :to="directoryLink">
          Ver los {{ total }} avisos
        </VBtn>
      </PageSection>

      <FaqSection
        v-if="faq.length"
        :items="faq"
        heading="Preguntas frecuentes"
        heading-id="preguntas"
        class="cu-gap-below"
      />

      <PageSection v-if="data.others.length" id="otras-marcas" title="Otras marcas" free>
        <CarsBrandGrid :brands="data.others" />
      </PageSection>
      <PageNextSteps :links="nextSteps" class="cu-gap-below" />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { CAR_ADVISOR_PATH } from '~/utils/carAdvisorFigures'
import {
  CAR_MODEL_SORTS,
  carBrandDescription,
  carBrandFaq,
  carBrandPath,
  carBrandTitle,
  carModelBodies,
  carPagesLd,
  cheapestCarModel,
  filterCarModels,
  sortCarModels,
  type CarBrandResponse,
  type CarModelSort,
} from '~/utils/carBrandPage'
import { CAR_MODELS_PATH, carModelAdverts, carModelTile } from '~/utils/carModelPage'
import { CAR_VALUATION_PATH } from '~/utils/carsValuation'
import { CARS_PATH, carMarketPath, formatCarDate, formatCarUsd } from '~/utils/cars'
import type { PublicCarBodyType } from '~/utils/carsPublic'
import { officialServicesLink } from '~/utils/officialServices'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const NEXT_STEPS = [
  {
    to: CAR_MODELS_PATH,
    label: 'Todas las marcas y modelos',
    note: 'Cuántos hay de cada uno y desde cuánto',
  },
  {
    to: CAR_ADVISOR_PATH,
    label: '¿Qué auto me conviene?',
    note: 'Según tu presupuesto y el uso que le vas a dar',
  },
  {
    to: CAR_VALUATION_PATH,
    label: '¿Cuánto vale el tuyo?',
    note: 'El precio de mercado con tu año y tus kilómetros',
  },
]

const route = useRoute()
const localePath = useLocalePath()
const slug = computed(() => String(route.params.marca || ''))
const { data, error } = await useAsyncData<CarBrandResponse>(
  () => `car-brand-${slug.value}`,
  () => $fetch<CarBrandResponse>(`/api/cars/marcas/${encodeURIComponent(slug.value)}`)
)
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
if (import.meta.server && !data.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, failureCode.value)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
}

const nextSteps = computed(() => [
  ...NEXT_STEPS,
  { ...officialServicesLink(slug.value), note: 'Los talleres que nombra la marca, con teléfono' },
])

const name = computed(() => data.value?.brand.name ?? 'Marca')
const total = computed(() => (data.value?.brand.listings ?? 0).toLocaleString('es-UY'))
const cheapest = computed(() => cheapestCarModel(data.value?.models ?? []))
const directoryLink = computed(() =>
  localePath({ path: CARS_PATH, query: { brand: data.value?.brand.slug } })
)

const sort = ref<CarModelSort>('listings')
const bodies = ref<PublicCarBodyType[]>([])
const bodyOptions = computed(() => carModelBodies(data.value?.models ?? []))
const tiles = computed(() =>
  sortCarModels(
    filterCarModels(data.value?.models ?? [], { bodies: bodies.value }),
    sort.value
  ).map(row => carModelTile(row, localePath))
)
const small = computed(() =>
  (data.value?.small ?? []).map(model => {
    const to = { path: CARS_PATH, query: { brand: data.value!.brand.slug, model: model.slug } }
    const href = localePath(to)
    return { to: CARS_PATH, href, label: model.name, meta: carModelAdverts(model.listings) }
  })
)
const faq = computed(() => (data.value ? carBrandFaq(data.value.brand, data.value.models) : []))

const breadcrumbs = computed(() => [
  { title: 'Autos usados', to: localePath(CARS_PATH) },
  { title: 'Modelos', to: localePath(CAR_MODELS_PATH) },
  { title: name.value },
])
const { canonicalUrl } = usePageSeo(() => {
  const view = data.value
  const path = carBrandPath(slug.value)
  return {
    path,
    title: view
      ? carBrandTitle(view.brand, cheapest.value?.fromUsd ?? null)
      : 'Autos usados por marca',
    description: view
      ? carBrandDescription(view.brand, view.models)
      : 'Todos los modelos de cada marca de autos usados en venta en Uruguay.',
    crumb: name.value,
    parents: [
      { label: 'Autos usados', path: CARS_PATH },
      { label: 'Modelos', path: CAR_MODELS_PATH },
    ],
    type: 'website' as const,
    graph: view
      ? [
          carPagesLd({
            name: `${name.value} usados en venta en Uruguay`,
            path,
            items: view.models.map(row => ({
              name: `${row.brand} ${row.model}`,
              path: carMarketPath(row.slug),
              image: row.photo,
            })),
          }),
        ]
      : [],
    // Una marca con un modelo o un puñado de avisos tiene página, pero no se ofrece en Google.
    robots: view?.indexable ? ROBOTS_INDEXABLE : 'noindex, follow',
  }
})
</script>

<style scoped>
.brand-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-5) var(--cu-space-3);
  margin-bottom: var(--cu-space-4);
}
.brand-tools__sort {
  flex: 0 1 200px;
}
</style>
