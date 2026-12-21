<!-- Los repuestos de una marca: el mismo directorio, con lo que se pide por cada pieza. Es otra
     página, y no un filtro, porque «repuestos fiat» es lo que se escribe en el buscador. -->
<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Repuestos de autos', to: localePath(CAR_PARTS_PATH) },
        { title: name },
      ]"
      class="px-0 pb-2"
    />
    <header class="mb-2">
      <h1 class="cr-title cu-page-title">Repuestos {{ name }} en Uruguay</h1>
      <p class="cr-lead">
        <template v-if="summary">{{ lead }}</template>
        Son precios <strong>pedidos en avisos</strong>, y cada uno lleva a la publicación original.
      </p>
      <p v-if="summary?.carsForSale" class="cr-lead">
        <NuxtLink :to="carsLink" class="cu-link" data-testid="cr-cars-link">{{
          carsLabel
        }}</NuxtLink>
      </p>
    </header>

    <RepuestosDirectory :query="query" :payload="payload" :pending="pending" @update="update">
      <template v-if="priced" #top>
        <CollapsibleSection icon="mdi-cash-multiple" class="mb-6">
          <template #title>Cuánto se pide por cada pieza de {{ car }}</template>
          <RepuestosPiecePrices :summary="summary!" />
          <p class="cr-note">
            Mediana de los precios pedidos, en pesos. La raya quiere decir que hay menos de
            {{ CAR_PARTS_MEDIAN_MIN }} precios: con tan pocos no publicamos una cifra.
          </p>
        </CollapsibleSection>
      </template>

      <section v-if="siblings.length" class="cr-section" aria-labelledby="cr-otras">
        <h2 id="cr-otras" class="cu-section-title">Repuestos de otras marcas</h2>
        <RepuestosBrandLinks :brands="siblings" />
      </section>
    </RepuestosDirectory>
  </VContainer>
</template>

<script setup lang="ts">
import {
  CAR_PARTS_BRAND_MIN_INDEX,
  CAR_PARTS_MEDIAN_MIN,
  CAR_PARTS_PATH,
  carPartsBrandPath,
  carPartsFiltered,
  carPartsIndexableBrands,
  carPartsNumber,
  type CarPartsSummary,
} from '~/utils/carPartsDirectory'
import { CARS_PATH } from '~/utils/cars'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

definePageMeta({
  wide: true,
  validate: route => /^[a-z0-9][a-z0-9.+-]*$/.test(String(route.params.marca ?? '')),
})
const route = useRoute()
const localePath = useLocalePath()
const slug = String(route.params.marca)
const { query, payload, pending, update } = await useCarPartsDirectory(slug)

const known = computed(() => payload.value.coverage?.brands.find(row => row.value === slug) ?? null)
// Una marca que no existe es un 404. Si la base no contesta no se sabe, y la página lo dice.
if (payload.value.status === 'ok' && !known.value)
  throw createError({ statusCode: 404, statusMessage: 'Marca no encontrada', fatal: true })

const { data: summary } = await useAsyncData(
  `repuestos-resumen-${slug}`,
  () =>
    $fetch<CarPartsSummary>('/api/repuestos/resumen', {
      query: { marca: slug, modelo: query.value.modelo || undefined },
    }).catch(() => null),
  { watch: [() => query.value.modelo] }
)

const name = computed(
  () => known.value?.label ?? summary.value?.brand ?? slug.charAt(0).toUpperCase() + slug.slice(1)
)
/** La marca, o el modelo si hay uno elegido: la tabla de precios es la de esa búsqueda. */
const car = computed(() => [name.value, summary.value?.model].filter(Boolean).join(' '))
const priced = computed(() =>
  (summary.value?.pieces ?? []).some(row => row.usedMedian !== null || row.newMedian !== null)
)
const lead = computed(() => {
  const data = summary.value!
  const parts = `${carPartsNumber(data.used)} piezas usadas y ${carPartsNumber(data.fresh)} nuevas`
  const whole = data.vehicles
    ? `, y ${carPartsNumber(data.vehicles)} ${data.vehicles === 1 ? 'auto que se vende' : 'autos que se venden'} por partes`
    : ''
  return `Hoy hay ${parts} para ${car.value}${whole}.`
})
const carsLink = computed(() =>
  localePath({
    path: CARS_PATH,
    query: { brand: slug, ...(query.value.modelo ? { model: query.value.modelo } : {}) },
  })
)
const carsLabel = computed(() => {
  const count = summary.value!.carsForSale
  return `Ver ${count === 1 ? 'el' : 'los'} ${carPartsNumber(count)} ${car.value} usados en venta`
})
const siblings = computed(() =>
  carPartsIndexableBrands(payload.value.coverage?.brands ?? []).filter(row => row.value !== slug)
)

// ── SEO ────────────────────────────────────────────────────────────────────
// Absoluto y literal, nunca con localePath: esta familia es sólo en español.
const canonical = `https://cambio-uruguay.com${carPartsBrandPath(slug)}`
const title = computed(() => `Repuestos ${name.value} usados y nuevos`)
const description = computed(
  () =>
    `Repuestos ${name.value} en Uruguay, usados de desarmadora y nuevos: precio de cada pieza por modelo y año, y autos ${name.value} que se venden por partes.`
)
const indexable = computed(
  () =>
    (payload.value.status === 'unavailable' ||
      (known.value?.count ?? 0) >= CAR_PARTS_BRAND_MIN_INDEX) &&
    !carPartsFiltered(query.value)
)

defineOgImageComponent('Cambio', {
  title: `Repuestos ${name.value} en Uruguay`,
  subtitle: 'Usados y nuevos, por modelo y año',
  tag: 'AUTOS · REPUESTOS',
})

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonical,
  twitterCard: 'summary_large_image',
  robots: () => (indexable.value ? ROBOTS_INDEXABLE : 'noindex, follow'),
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: title.value,
            description: description.value,
            url: canonical,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Repuestos de autos',
                item: `https://cambio-uruguay.com${CAR_PARTS_PATH}`,
              },
              { '@type': 'ListItem', position: 3, name: name.value, item: canonical },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.cr-title {
  margin: 0 0 8px;
}
/* El reset de Vuetify 4 no cero-ea el margen de bloque del texto (app/AGENTS.md). */
.cr-lead {
  max-width: 68ch;
  margin: 0;
}
.cr-lead + .cr-lead {
  margin-top: 8px;
}
.cr-note {
  margin: 12px 0 0;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.cr-section {
  margin-top: 40px;
}
.cr-section h2 {
  margin: 0 0 12px;
}
</style>
