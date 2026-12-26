<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Autos usados', to: localePath(CARS_PATH) },
        { title: data ? `${data.market.brand} ${data.market.model}` : 'Modelo' },
      ]"
      class="px-0 mb-2"
    />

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
      <header class="mb-6">
        <h1 class="cu-page-title mb-2">{{ heading }}</h1>
        <p class="text-body-1">
          {{ data.market.listings }} avisos vigentes de {{ data.market.brand }}
          {{ data.market.model }} usado en Mercado Libre, Facebook Marketplace y webs de
          automotoras, leídos el {{ formatCarDate(data.market.generatedAt) }}. Son precios pedidos,
          agrupados por año y por versión; no es una tasación.
        </p>
        <p class="text-body-1 mb-0">
          ¿Tenés uno y querés saber cuánto pedir?
          <NuxtLink
            :to="
              localePath({
                path: CAR_VALUATION_PATH,
                query: { marca: data.market.brandSlug, modelo: data.market.slug },
              })
            "
          >
            Calculalo con tus kilómetros
          </NuxtLink>
          ·
          <NuxtLink :to="localePath(CAR_SELL_PATH)">guía para vender</NuxtLink>
          <template v-if="data.indexable">
            ·
            <NuxtLink
              :to="localePath({ path: CAR_COMPARE_PATH, query: { modelos: data.market.slug } })"
            >
              compararlo con otros modelos
            </NuxtLink>
          </template>
        </p>
        <VAlert
          v-if="!data.indexable"
          type="info"
          variant="outlined"
          density="compact"
          class="mt-3"
        >
          Con menos de {{ CAR_MARKET_INDEX_MIN }} avisos los rangos cambian mucho de un día a otro:
          tomalos como referencia gruesa.
        </VAlert>
      </header>

      <ListingSectionNav :items="sections" top-label="Resumen" class="mb-8" />

      <section v-if="data.market.years.length" class="mb-8">
        <h2 id="por-anio" class="cu-block-title mb-4">Precio por año</h2>
        <CarsMarketTable
          :rows="data.market.years"
          :year-to="yearDirectoryLink"
          caption="Todas las versiones juntas; sólo años con 5 avisos o más."
        />
      </section>

      <section v-if="data.market.patentes?.length" class="mb-8">
        <h2 id="patente" class="cu-block-title mb-4">Patente del {{ name }} por año</h2>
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
        <h2 id="por-version" class="cu-block-title mb-4">Precio por año y versión</h2>
        <CarsMarketTable
          :rows="data.market.rows"
          :year-to="yearDirectoryLink"
          show-version
          filterable
          caption="Misma versión, motor y caja; sólo combinaciones con 5 avisos o más."
        />
      </section>

      <section class="mb-8">
        <h2 id="evolucion" class="cu-block-title mb-1">Cómo se mueve el precio</h2>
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
        <h2 id="guia-ml" class="cu-block-title mb-4">Guía de precios de Mercado Libre</h2>
        <CarsGuideTable :rows="data.market.guide" :updated-at="data.market.guideUpdatedAt" />
      </section>

      <CarsModelInfo v-if="data.modelInfo" id="modelo" :info="data.modelInfo" class="mb-8" />

      <section v-if="data.opportunities.length" class="mb-8">
        <h2 id="oportunidades" class="cu-block-title mb-3">Oportunidades de este modelo</h2>
        <div class="cu-listing-grid cu-listing-grid--rows">
          <CarsOpportunityCard
            v-for="item in data.opportunities"
            :key="item.subject.key"
            :item="item"
          />
        </div>
      </section>

      <section v-if="data.listings.length" class="mb-8">
        <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
          <h2 id="avisos" class="cu-block-title mb-0">Avisos vigentes</h2>
          <VBtn variant="text" class="cu-btn-flush" :to="directoryLink">
            Filtrar en el directorio
          </VBtn>
        </div>
        <div class="cu-listing-grid">
          <CarsListingCard v-for="car in data.listings" :key="car.key" :car="car" />
        </div>
      </section>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { CAR_COMPARE_PATH } from '~/utils/carCompare'
import { CAR_SELL_PATH, CAR_VALUATION_PATH } from '~/utils/carsValuation'
import {
  CAR_MARKET_INDEX_MIN,
  CARS_PATH,
  carMarketPath,
  carMarketSlugValid,
  formatCarDate,
  formatCarUsd,
  type CarMarketResponse,
} from '~/utils/cars'
import { carModelInfoNote } from '~/utils/carSheetSections'
import { listingSections } from '~/utils/listingSections'
import { pickTitle } from '~/utils/liveRateSeo'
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
const heading = computed(() => `${name.value} usado: precios en Uruguay`)
const canonical = computed(() => `https://cambio-uruguay.com${carMarketPath(slug.value)}`)
// The description quotes the best-sampled year, not the newest one (which often has a handful).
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
    market.years.length && {
      href: '#por-anio',
      label: 'Por año',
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
      label: 'Por versión',
      icon: 'mdi-car-cog',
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
      icon: 'mdi-star-outline',
      note: `${view.opportunities.length} por debajo de sus iguales`,
    },
    view.listings.length && {
      href: '#avisos',
      label: 'Avisos',
      icon: 'mdi-car-multiple',
      note: `${market.listings} a la venta`,
    },
  ])
})
const description = computed(() =>
  latest.value
    ? `Cuánto se pide por un ${name.value} usado en Uruguay: un ${latest.value.year} tiene mediana de ${formatCarUsd(latest.value.median)} sobre ${latest.value.n} avisos. Precios por año y versión, actualizados todos los días.`
    : `Precios pedidos por ${name.value} usado en Uruguay, por año y versión.`
)

// La misma cifra de la descripción, en el título: las consultas de esta familia piden el precio
// ("suzuki alto 800 usado precio uruguay") y el SERP mostraba "precios en Uruguay" sin ninguno.
// Un año con menos de cinco avisos no da una mediana para ponerle al modelo en el título.
const seoTitle = computed(() => {
  const year = latest.value
  if (!year || year.n < 5) return heading.value
  const usd = formatCarUsd(year.median)
  return pickTitle(
    [`${name.value} ${year.year} usado: ${usd}`, `${name.value} ${year.year}: ${usd}`],
    heading.value
  )
})

useSeoMeta({
  title: () => `${seoTitle.value} | Cambio Uruguay`,
  description,
  ogTitle: heading,
  ogDescription: description,
  ogUrl: canonical,
  // A model with few adverts exists as a page but must not promise a range the sample can't hold.
  robots: () => (data.value?.indexable ? ROBOTS_INDEXABLE : 'noindex, follow'),
})

const productLd = computed(() => {
  const market = data.value?.market
  if (!market) return null
  return modelProductLd({
    name: `${name.value} usado`,
    brand: market.brand,
    url: canonical.value,
    currency: 'USD',
    range: market.years.length
      ? {
          low: Math.min(...market.years.map(row => row.p25)),
          high: Math.max(...market.years.map(row => row.p75)),
          count: market.listings,
        }
      : null,
  })
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: data.value
    ? [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              ...(productLd.value ? [productLd.value] : []),
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Autos usados',
                    item: `https://cambio-uruguay.com${CARS_PATH}`,
                  },
                  { '@type': 'ListItem', position: 2, name: name.value, item: canonical.value },
                ],
              },
            ],
          }),
        },
      ]
    : [],
}))
</script>
