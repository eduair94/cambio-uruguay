<!--
THESIS: el informe del mes es una foto congelada: lo que el termómetro decía el último día del mes,
con los titulares que aguantaron tres días seguidos. No se recalcula después, así que alguien que
llega en un año lee lo que era cierto ese día.
STORY: los titulares, cada uno enlazado a su serie; los conteos por mercado; qué exige un titular;
el enlace al termómetro de hoy.
FORM: página de lectura; un mes sin informe (o una URL que no es un mes) es 404.
-->
<template>
  <VContainer v-if="report" class="page py-6 py-md-10">
    <header class="hero mb-6">
      <p class="eyebrow">Termómetro del mercado · Informe mensual</p>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-2">
        Qué subió y qué bajó en {{ monthLabel }}
      </h1>
      <p class="text-body-1 text-medium-emphasis mb-2">
        Foto congelada al {{ marketDay(report.dataAsOf) }}: lo que decía el termómetro el último día
        con datos del mes. Son precios pedidos en avisos, no de contratos ni ventas cerradas.
      </p>
      <p v-if="coverage" class="text-body-2 text-medium-emphasis mb-0">{{ coverage }}</p>
    </header>

    <section class="page-section" aria-labelledby="titulares-title">
      <h2 id="titulares-title" class="section-heading mb-3">Los titulares</h2>
      <ul class="headline-list">
        <li v-for="(h, i) in report.headlines" :key="h.seriesKey ?? `h-${i}`">
          <NuxtLink v-if="headlineLinkPath(h)" :to="localePath(headlineLinkPath(h)!)">{{
            h.text
          }}</NuxtLink>
          <span v-else>{{ h.text }}</span>
          <span v-if="h.n > 0 && h.vertical !== 'fx'" class="text-medium-emphasis">
            ({{ h.n.toLocaleString('es-UY') }} avisos el último día)</span
          >
        </li>
      </ul>
      <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
        Un titular exige que el veredicto se repita los tres últimos días del mes y, en los
        mercados, {{ TREND_REPORT_MIN_N }} avisos por día o más.
      </p>
    </section>

    <section class="page-section" aria-labelledby="conteos-title">
      <h2 id="conteos-title" class="section-heading mb-3">Cuántas series se movieron</h2>
      <ul class="method-list">
        <li v-for="row in countRows" :key="row.vertical">
          <strong>{{ row.label }}.</strong> {{ row.text }}
        </li>
      </ul>
    </section>

    <section class="page-section" aria-labelledby="seguir-title">
      <h2 id="seguir-title" class="section-heading mb-3">Para seguir</h2>
      <p class="text-body-1 mb-0">
        Lo que dice hoy, y cómo lo medimos, en el
        <NuxtLink :to="localePath(MARKET_TRENDS_PATH)">termómetro del mercado</NuxtLink>.
      </p>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { marketDay } from '~/utils/marketSeries'
import {
  countsCopy,
  headlineLinkPath,
  MARKET_TRENDS_PATH,
  reportCoverageNote,
  reportMonthLabel,
  reportPath,
  reportTitle,
  TREND_REPORT_MIN_N,
  TREND_VERTICAL_LABEL,
  type MarketTrendReport,
  type TrendVertical,
} from '~/utils/marketTrends'

definePageMeta({
  // Anything that is not "AAAA-MM" 404s before a request is made.
  validate: async route => {
    const trends = await import('~/utils/marketTrends')
    return trends.isReportMonth(String(route.params.mes ?? ''))
  },
})

const localePath = useLocalePath()
const route = useRoute()
const mes = computed(() => String(route.params.mes ?? ''))

const { data } = await useAsyncData(`market-trends-report-${mes.value}`, () =>
  $fetch<{ report: MarketTrendReport | null }>(`/api/market-trends/report/${mes.value}`)
)
const report = computed(() => data.value?.report ?? null)

// A month without a report is a 404, with the HTTP status set on SSR (same as newsletter/[fecha]).
if (!report.value) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
  throw createError({ statusCode: 404, statusMessage: 'Informe no encontrado', fatal: true })
}

const monthLabel = computed(() => reportMonthLabel(mes.value))
const coverage = computed(() => reportCoverageNote(mes.value))
const VERTICALS: TrendVertical[] = ['alquiler', 'venta', 'autos', 'fx']
const countRows = computed(() =>
  VERTICALS.map(vertical => ({
    vertical,
    label: TREND_VERTICAL_LABEL[vertical],
    text: countsCopy(report.value?.counts?.[vertical]) ?? 'Sin series con datos suficientes.',
  }))
)

const canonicalUrl = computed(() => `https://cambio-uruguay.com${reportPath(mes.value)}`)
const title = computed(() => reportTitle(mes.value))
const description = computed(
  () =>
    `Qué subió y qué bajó en ${monthLabel.value}: alquileres, viviendas, autos usados y cotizaciones en Uruguay, con la foto congelada del último día del mes.`
)

defineOgImageComponent('Cambio', {
  title: () => title.value,
  subtitle: 'Qué subió y qué bajó',
  tag: 'PRECIOS',
})

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description: () => description.value,
  ogTitle: () => title.value,
  ogDescription: () => description.value,
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Cambio Uruguay',
            item: 'https://cambio-uruguay.com/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Termómetro del mercado',
            item: `https://cambio-uruguay.com${MARKET_TRENDS_PATH}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: title.value,
            item: canonicalUrl.value,
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.eyebrow {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
  margin-bottom: 4px;
}
.section-heading {
  font-size: 1.25rem;
  font-weight: 800;
}
.page-section {
  margin-bottom: 32px;
}
.method-list,
.headline-list {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
