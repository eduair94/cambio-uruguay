<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs :items="breadcrumbs" class="px-0 mb-2" />

    <template v-if="!data">
      <h1 class="cu-section-title mb-3">
        {{
          failureCode === 404
            ? 'No hay suficientes avisos de este modelo'
            : 'No pudimos cargar el modelo'
        }}
      </h1>
      <VBtn color="primary" :to="localePath(CARS_PATH)">Ir al directorio</VBtn>
    </template>

    <template v-else>
      <div class="model-head" :class="{ 'model-head--photo': photo }">
        <PageHead :title="`${name} usados en venta en Uruguay`" align="start" class="mb-0">
          <template #share><ShareButtons corner :url="canonicalUrl" /></template>
          Hoy hay {{ total }} {{ total === 1 ? 'aviso' : 'avisos' }} de <b>{{ name }}</b> usado en
          Mercado Libre, Facebook Marketplace y las webs de automotoras.
          <template v-if="offer">
            El más barato pide <b>{{ formatCarUsd(offer.fromUsd) }}</b> y la mitad pide menos de
            <b>{{ formatCarUsd(offer.medianUsd) }}</b
            >.
          </template>
          <template #after>
            <VBtn color="primary" class="cu-cta-btn" :to="directoryLink">
              {{ total === 1 ? 'Ver el aviso' : `Ver los ${total} avisos` }}
            </VBtn>
            <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
              Avisos leídos el <span>{{ formatCarDate(data.market.generatedAt) }}</span
              >. Son precios pedidos, no una tasación.
            </p>
          </template>
        </PageHead>
        <figure v-if="photo" class="model-head__figure">
          <div class="model-head__photo">
            <DirectoryCardImage :src="photo" :alt="`${name} usado`" icon="mdi-car-outline" eager />
          </div>
          <figcaption class="text-caption text-medium-emphasis mt-1">
            La foto es de un aviso de hoy.
          </figcaption>
        </figure>
      </div>

      <StatRow v-if="stats.length" :stats="stats" class="cu-gap-below" />
      <VAlert
        v-if="!data.indexable"
        type="info"
        variant="outlined"
        density="compact"
        class="cu-gap-below"
      >
        Hay pocos avisos de este modelo, y los precios cambian mucho de un día a otro: tomalos como
        referencia gruesa.
      </VAlert>

      <ListingSectionNav :items="sections" top-label="Resumen" class="mb-8" />

      <PageSection
        v-if="years.length > 1"
        id="anios"
        title="Elegí el año"
        intro="Cuántos hay en venta de cada año y desde cuánto se piden."
        free
      >
        <CarsModelTiles
          :items="years"
          :visible="YEARS_IN_SIGHT"
          more-label="Ver los años anteriores"
        />
      </PageSection>

      <PageSection
        v-if="picks.length"
        id="destacados"
        title="Por dónde empezar"
        intro="Elegidos entre los avisos de hoy, sin los que declaran deuda, choque o papeles pendientes ni los que no dicen en qué moneda está el precio."
        free
      >
        <CarsLabeledCards :items="picks" />
      </PageSection>

      <PageSection v-if="data.listings.length" id="avisos" title="Avisos de hoy">
        <div class="cu-listing-grid">
          <CarsListingCard v-for="car in data.listings" :key="car.key" :car="car" />
        </div>
        <VBtn color="primary" class="cu-cta-btn" :to="directoryLink">
          {{
            total > data.listings.length ? `Ver los ${total} avisos` : 'Filtrar en el directorio'
          }}
        </VBtn>
      </PageSection>

      <PageSection
        v-if="trims.length"
        id="versiones"
        title="Versiones que se venden"
        intro="Las que nombran dos avisos o más. Muchos vendedores no escriben la versión."
      >
        <RowList>
          <RowItem v-for="trim in trims" :key="trim.name" :to="trim.to">
            <span translate="no">{{ name }} {{ trim.name }}</span>
            <template #subtitle>
              {{ trim.count }} avisos · <span>{{ trim.years }}</span>
              <template v-if="trim.from">
                · <span>desde {{ trim.from }}</span></template
              >
            </template>
          </RowItem>
        </RowList>
      </PageSection>

      <section v-if="data.market.years.length" class="mb-8">
        <h2 id="por-anio" class="cu-section-title mb-4">Precio y kilómetros por año</h2>
        <CarsMarketTable
          :rows="data.market.years"
          :year-to="yearDirectoryLink"
          caption="Todas las versiones juntas; sólo años con 5 avisos o más."
        />
      </section>

      <section v-if="data.market.patentes?.length" class="mb-8">
        <h2 id="patente" class="cu-section-title mb-4">Patente del {{ name }} por año</h2>
        <CarsPatenteTable :years="data.market.patentes" />
      </section>

      <CarsOwnerReviews id="duenos" :slug="slug" :name="name" ssr class="mb-8" />

      <CarsPartsForSale
        :brand-slug="data.market.brandSlug"
        :model-slug="data.market.slug"
        class="mb-8"
      />

      <CarsRecalls
        v-if="data.care?.recalls.length"
        id="retiros"
        :recalls="data.care.recalls"
        :name="name"
        class="mb-8"
      />

      <section v-if="data.market.rows.length" class="mb-8">
        <h2 id="por-version" class="cu-section-title mb-4">Precio por año y versión</h2>
        <CarsMarketTable
          :rows="data.market.rows"
          :year-to="yearDirectoryLink"
          show-version
          filterable
          caption="Misma versión, motor y caja; sólo combinaciones con 5 avisos o más."
        />
      </section>

      <section class="mb-8">
        <h2 id="evolucion" class="cu-section-title mb-1">Cómo se mueve el precio</h2>
        <p class="text-body-2 text-medium-emphasis mb-3">
          La mediana de cada día y cuánto cambió el mismo aviso contra su propio precio. Todos los
          modelos en
          <NuxtLink :to="localePath('/evolucion-precio-autos-usados-uruguay')"
            >evolución del precio de autos usados</NuxtLink
          >.
        </p>
        <MarketTrendVerdict :doc="trend" :eyebrow="`${name} · todos los años`" class="mb-4" />
        <MarketSeriesExplorer vertical="autos" :fixed-model="slug" compact />
      </section>

      <section v-if="data.market.guide.length" class="mb-8">
        <h2 id="guia-ml" class="cu-section-title mb-4">Guía de precios de Mercado Libre</h2>
        <CarsGuideTable :rows="data.market.guide" :updated-at="data.market.guideUpdatedAt" />
      </section>

      <CarsModelInfo v-if="data.modelInfo" id="modelo" :info="data.modelInfo" class="mb-8" />

      <section v-if="data.opportunities.length" class="mb-8">
        <h2 id="oportunidades" class="cu-section-title mb-3">Oportunidades de este modelo</h2>
        <div class="cu-listing-grid cu-listing-grid--rows">
          <CarsOpportunityCard
            v-for="item in data.opportunities"
            :key="item.subject.key"
            :item="item"
          />
        </div>
      </section>

      <FaqSection
        v-if="faq.length"
        :items="faq"
        heading="Preguntas frecuentes"
        heading-id="preguntas"
        expanded
        class="cu-gap-below"
      />

      <PageSection v-if="sameBrand.length" id="otros-modelos">
        <template #title>
          <CarsBrandTitle :slug="brandSlug"
            >Otros modelos de <span translate="no">{{ data.market.brand }}</span></CarsBrandTitle
          >
        </template>
        <CarsModelTiles :items="sameBrand" />
        <VBtn
          variant="tonal"
          color="primary"
          append-icon="mdi-arrow-right"
          :to="localePath(carBrandPath(brandSlug))"
        >
          <span
            >Ver todos los <span translate="no">{{ data.market.brand }}</span></span
          >
        </VBtn>
      </PageSection>
      <PageSection
        v-if="similar.length"
        title="Parecidos por la misma plata"
        intro="De otras marcas, con la misma carrocería y un precio del medio parecido."
      >
        <CarsModelTiles :items="similar" />
      </PageSection>
      <PageNextSteps :links="nextSteps" class="cu-gap-below" />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { CAR_COMPARE_LINK_MIN, CAR_COMPARE_PATH } from '~/utils/carCompare'
import { carBrandPath, carBrandSlug } from '~/utils/carBrandPage'
import { displayTrim } from '~/utils/carMarketTable'
import {
  CAR_MODELS_PATH,
  CAR_MODEL_PICK_LABELS,
  carModelAdverts,
  carModelDescription,
  carModelFaq,
  carModelTile,
  carModelTitle,
  carModelTrimQuery,
  carModelYears,
  carYearTile,
  type CarModelIndexRow,
} from '~/utils/carModelPage'
import { CAR_VALUATION_PATH } from '~/utils/carsValuation'
import {
  CARS_PATH,
  carMarketPath,
  carMarketSlugValid,
  formatCarDate,
  formatCarUsd,
  type CarMarketResponse,
} from '~/utils/cars'
import { carModelInfoNote } from '~/utils/carSheetSections'
import { listingSections } from '~/utils/listingSections'
import { modelProductLd } from '~/utils/productLd'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const route = useRoute()
const localePath = useLocalePath()
const slug = computed(() => String(route.params.slug || ''))
const { data, error } = await useAsyncData<CarMarketResponse>(
  () => `car-market-${slug.value}`,
  () => {
    if (!carMarketSlugValid(slug.value))
      throw createError({ statusCode: 404, statusMessage: 'Model not found' })
    return $fetch<CarMarketResponse>(`/api/cars/market/${encodeURIComponent(slug.value)}`)
  }
)
// The page's slug IS the series' marketSlug (`autos|USD|m:<slug>`, classes/marketseries/cohorts.ts).
const trendKey = computed(() => (carMarketSlugValid(slug.value) ? `autos|USD|m:${slug.value}` : ''))
const trendOf = await useMarketTrends(() => (trendKey.value ? [trendKey.value] : []))
const trend = computed(() => (data.value && trendKey.value ? trendOf(trendKey.value) : null))
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
if (import.meta.server && (error.value || !data.value)) {
  const event = useRequestEvent()
  if (event) {
    setResponseStatus(event, failureCode.value)
    useResponseHeader('cache-control').value = 'no-store, max-age=0'
  }
}

const directoryLink = computed(() =>
  localePath({
    path: CARS_PATH,
    query: data.value ? { brand: data.value.market.brandSlug, model: data.value.market.slug } : {},
  })
)
/** Los avisos de este modelo y ese año en el directorio (la fila de la tabla de precios). */
const yearDirectoryLink = (year: number) =>
  localePath({
    path: CARS_PATH,
    query: data.value
      ? {
          brand: data.value.market.brandSlug,
          model: data.value.market.slug,
          yearMin: String(year),
          yearMax: String(year),
        }
      : {},
  })
const name = computed(() =>
  data.value ? `${data.value.market.brand} ${data.value.market.model}` : 'Auto'
)
const total = computed(() => data.value?.market.listings ?? 0)
/** Las cifras de hoy del modelo; sin ellas (pocos avisos limpios) la página no promete un «desde». */
const offer = computed(() => data.value?.market.offer ?? null)
const stats = computed(() => {
  const today = offer.value
  if (!today) return []
  return [
    { label: 'En venta', value: carModelAdverts(total.value) },
    { label: 'El más barato', value: formatCarUsd(today.fromUsd) },
    {
      label: 'Precio del medio',
      value: formatCarUsd(today.medianUsd),
      note: 'La mitad pide menos',
    },
    { label: 'Años', value: carModelYears(today.yearFrom, today.yearTo) },
  ]
})
const picks = computed(() =>
  (data.value?.picks ?? []).map(({ kind, car }) => ({ car, label: CAR_MODEL_PICK_LABELS[kind] }))
)
const trims = computed(() => {
  const market = data.value?.market
  if (!market) return []
  return (offer.value?.trims ?? []).map(trim => {
    const query = carModelTrimQuery(market, trim)
    return {
      name: displayTrim(trim.name),
      count: trim.n,
      years: carModelYears(trim.yearFrom, trim.yearTo),
      from: trim.fromUsd === null ? null : formatCarUsd(trim.fromUsd),
      to: query ? localePath({ path: CARS_PATH, query }) : undefined,
    }
  })
})
const tiles = (rows: readonly CarModelIndexRow[] = []) =>
  rows.map(row => carModelTile(row, localePath))
const sameBrand = computed(() => tiles(data.value?.related.sameBrand))
const similar = computed(() => tiles(data.value?.related.similar))
const brandSlug = computed(() => carBrandSlug(data.value?.market.brandSlug ?? ''))
const photo = computed(() => data.value?.market.photo ?? null)
/** Dos filas en el escritorio, cuatro en el teléfono. */
const YEARS_IN_SIGHT = 8
const years = computed(() =>
  (data.value?.market.byYear ?? []).map(row =>
    carYearTile(data.value!.market.model, row, yearDirectoryLink)
  )
)
const faq = computed(() =>
  carModelFaq(
    name.value,
    offer.value,
    data.value?.market.years ?? [],
    data.value?.picks.find(pick => pick.kind === 'cheapest')?.car ?? null
  )
)
const nextSteps = computed(() => {
  const market = data.value?.market
  if (!market) return []
  return [
    {
      to: `${CAR_VALUATION_PATH}?marca=${market.brandSlug}&modelo=${market.slug}`,
      label: '¿Cuánto vale el tuyo?',
      note: 'El precio de mercado con tu año y tus kilómetros',
    },
    ...(market.listings >= CAR_COMPARE_LINK_MIN
      ? [
          {
            to: `${CAR_COMPARE_PATH}?modelos=${market.slug}`,
            label: 'Compararlo con otros modelos',
            note: 'Precio, consumo, patente y repuestos lado a lado',
          },
        ]
      : []),
    {
      to: CAR_MODELS_PATH,
      label: 'Todos los modelos usados',
      note: 'Cuántos hay de cada uno y desde cuánto',
    },
  ]
})
const breadcrumbs = computed(() => [
  { title: 'Autos usados', to: localePath(CARS_PATH) },
  { title: 'Modelos', to: localePath(CAR_MODELS_PATH) },
  ...(data.value
    ? [{ title: data.value.market.brand, to: localePath(carBrandPath(brandSlug.value)) }]
    : []),
  { title: data.value ? name.value : 'Modelo' },
])
// El año con más avisos, no el más nuevo (que suele tener un puñado).
const latest = computed(
  () =>
    [...(data.value?.market.years ?? [])].sort((a, b) => b.n - a.n || b.year - a.year)[0] ?? null
)
// El índice de la página: los avisos quedan a decenas de pantallas en el celular.
const sections = computed(() => {
  const view = data.value
  if (!view) return []
  const { market } = view
  return listingSections([
    years.value.length > 1 && {
      href: '#anios',
      label: 'Años',
      icon: 'mdi-calendar-search',
      note: 'Cuántos hay de cada uno y desde cuánto',
    },
    picks.value.length && {
      href: '#destacados',
      label: 'Destacados',
      icon: 'mdi-star-outline',
      note: 'El más barato, el de menos kilómetros y el más nuevo',
    },
    view.listings.length && {
      href: '#avisos',
      label: 'Avisos',
      icon: 'mdi-car-multiple',
      note: `${market.listings} a la venta`,
    },
    trims.value.length && {
      href: '#versiones',
      label: 'Versiones',
      icon: 'mdi-car-cog',
      note: `${trims.value.length} con dos avisos o más`,
    },
    market.years.length && {
      href: '#por-anio',
      label: 'Precio por año',
      icon: 'mdi-calendar-outline',
      note: latest.value
        ? `Un ${latest.value.year}, unos ${formatCarUsd(latest.value.median)}`
        : null,
    },
    market.patentes?.length && {
      href: '#patente',
      label: 'Patente',
      icon: 'mdi-card-text-outline',
      note: 'Cuánto paga según el año',
    },
    {
      href: '#duenos',
      label: 'Dueños',
      icon: 'mdi-account-star-outline',
      note: 'Qué opinan quienes lo tienen',
    },
    view.care?.recalls.length && {
      href: '#retiros',
      label: 'Retiros',
      icon: 'mdi-alert-outline',
      note: `${view.care.recalls.length} ${view.care.recalls.length === 1 ? 'campaña' : 'campañas'} de retiro`,
    },
    market.rows.length && {
      href: '#por-version',
      label: 'Año y versión',
      icon: 'mdi-table',
      note: 'Separado por versión, motor y caja',
    },
    {
      href: '#evolucion',
      label: 'Evolución',
      icon: 'mdi-chart-line',
      note: 'Si el precio sube o baja',
    },
    market.guide.length && {
      href: '#guia-ml',
      label: 'Guía de ML',
      icon: 'mdi-book-open-variant',
      note: 'La referencia de Mercado Libre, por versión',
    },
    view.modelInfo && {
      href: '#modelo',
      label: 'El modelo',
      icon: 'mdi-car-info',
      note: carModelInfoNote(view.modelInfo.videos.length),
    },
    view.opportunities.length && {
      href: '#oportunidades',
      label: 'Oportunidades',
      icon: 'mdi-tag-outline',
      note: `${view.opportunities.length} por debajo de sus iguales`,
    },
    faq.value.length && {
      href: '#preguntas',
      label: 'Preguntas',
      icon: 'mdi-help-circle-outline',
      note: 'Cuánto sale, qué versiones y de qué año hay más',
    },
  ])
})

const { canonicalUrl } = usePageSeo(() => {
  const market = data.value?.market
  const today = offer.value
  const path = carMarketPath(slug.value)
  const product =
    market && today
      ? modelProductLd({
          name: `${name.value} usado`,
          brand: market.brand,
          url: `https://cambio-uruguay.com${path}`,
          currency: 'USD',
          image: photo.value,
          range: { low: today.fromUsd, high: today.toUsd, count: today.n },
        })
      : null
  return {
    path,
    title: carModelTitle(name.value, total.value, today),
    description: carModelDescription(name.value, total.value, today),
    crumb: name.value,
    parents: [
      { label: 'Autos usados', path: CARS_PATH },
      { label: 'Modelos', path: CAR_MODELS_PATH },
      ...(market ? [{ label: market.brand, path: carBrandPath(brandSlug.value) }] : []),
    ],
    type: 'website' as const,
    graph: product ? [product] : [],
    // Un modelo con pocos avisos tiene página, pero no promete en Google una oferta que mañana no está.
    robots: data.value?.indexable ? ROBOTS_INDEXABLE : 'noindex, follow',
  }
})
</script>

<style scoped>
.model-head {
  display: grid;
  gap: var(--cu-space-4);
  margin-bottom: var(--cu-space-5);
}
.model-head__figure {
  margin: 0;
}
.model-head__photo {
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: var(--cu-radius-lg);
  background: rgba(var(--v-theme-on-surface), 0.06);
}
@media (min-width: 960px) {
  .model-head--photo {
    grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
    align-items: center;
    gap: var(--cu-space-6);
  }
}
</style>
