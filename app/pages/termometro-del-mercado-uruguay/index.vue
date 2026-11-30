<!--
THESIS: "¿Suben o bajan los precios?" se contesta con un veredicto que aguanta la estadística, no con
la mediana de hoy contra la de ayer. Cada día miramos cientos de series (alquileres por barrio,
viviendas en venta, autos por modelo y las cotizaciones) y decimos de cada una si sube, baja o no
tiene una tendencia clara, con el método escrito en la página.
STORY: los cuatro mercados con sus conteos y lo que más se mueve; las cotizaciones con el percentil
del año; el último informe mensual; cómo lo medimos; FAQ.
FORM: página de lectura; sin resumen (antes de la primera corrida o si la lectura falla) dibuja el
método y el FAQ.
-->
<template>
  <VContainer class="page py-6 py-md-10">
    <header class="hero mb-6">
      <p class="eyebrow">Precios · Uruguay</p>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-2">
        ¿Suben o bajan los precios en Uruguay?
      </h1>
      <p class="text-body-1 text-medium-emphasis mb-2">
        Todos los días miramos las series de precios que guardamos —alquileres por barrio, viviendas
        en venta, autos usados por modelo y las cotizaciones— y decimos de cada una si sube, baja o
        no tiene una tendencia clara. En alquileres, viviendas y autos son precios pedidos en
        avisos, no de contratos ni ventas cerradas, y sus series empiezan el {{ sinceDay }}; las
        cotizaciones tienen historia más larga.
      </p>
      <p v-if="dataDay" class="text-body-2 text-medium-emphasis mb-0">Datos al {{ dataDay }}.</p>
    </header>

    <p v-if="!summary" class="empty-note text-body-1 mb-8">
      Todavía no hay datos para mostrar. Volvé más tarde; abajo está cómo lo medimos.
    </p>

    <template v-else>
      <section class="page-section" aria-labelledby="mercados-title">
        <h2 id="mercados-title" class="section-heading mb-3">Los mercados</h2>
        <VRow>
          <VCol v-for="card in marketCards" :key="card.vertical" cols="12" md="4">
            <VCard variant="outlined" class="market-card pa-4 h-100">
              <p class="eyebrow">{{ card.label }}</p>
              <p class="text-body-2 mb-3">
                {{ card.counts ?? 'Todavía sin series con datos suficientes.' }}
              </p>
              <template v-if="card.up.length">
                <p class="text-subtitle-2 font-weight-bold mb-1">
                  Suben, de las series con más avisos
                </p>
                <ul class="mover-list mb-3">
                  <li v-for="row in card.up" :key="row.key">
                    <NuxtLink :to="localePath(row.path)">{{ row.label }}</NuxtLink
                    >: {{ moverRateCopy(row) }}
                  </li>
                </ul>
              </template>
              <template v-if="card.down.length">
                <p class="text-subtitle-2 font-weight-bold mb-1">
                  Bajan, de las series con más avisos
                </p>
                <ul class="mover-list mb-0">
                  <li v-for="row in card.down" :key="row.key">
                    <NuxtLink :to="localePath(row.path)">{{ row.label }}</NuxtLink
                    >: {{ moverRateCopy(row) }}
                  </li>
                </ul>
              </template>
            </VCard>
          </VCol>
        </VRow>
      </section>

      <section class="page-section" aria-labelledby="cotizaciones-title">
        <h2 id="cotizaciones-title" class="section-heading mb-3">Las cotizaciones</h2>
        <p v-if="fxCounts" class="text-body-2 text-medium-emphasis mb-3">{{ fxCounts }}</p>
        <VRow>
          <VCol v-for="row in fxRows" :key="row.code" cols="12" sm="6" md="3">
            <VCard variant="outlined" class="market-card pa-4 h-100">
              <p class="eyebrow">
                <NuxtLink :to="localePath(row.path)">{{ row.name }}</NuxtLink>
              </p>
              <p class="text-body-2 font-weight-bold mb-1">
                {{ row.verdict ?? 'Sin veredicto todavía' }}
              </p>
              <p v-if="row.position" class="text-body-2 text-medium-emphasis mb-0">
                {{ row.position }}
              </p>
            </VCard>
          </VCol>
        </VRow>
      </section>

      <section v-if="latestReport" class="page-section" aria-labelledby="informe-title">
        <h2 id="informe-title" class="section-heading mb-3">El informe del mes</h2>
        <p class="text-body-1 mb-0">
          Una vez por mes congelamos la foto del último día y la publicamos con sus titulares:
          <NuxtLink :to="localePath(reportPath(latestReport))">{{
            reportTitle(latestReport)
          }}</NuxtLink
          >.
        </p>
      </section>
    </template>

    <section class="page-section" aria-labelledby="como-title">
      <h2 id="como-title" class="section-heading mb-3">Cómo lo medimos</h2>
      <ul class="method-list">
        <li>
          <strong>Precios pedidos en avisos.</strong> En alquileres, viviendas y autos medimos la
          mediana de lo que se pide cada día en los avisos (en las zonas y los agregados, ajustada
          por composición cuando las subcohortes alcanzan, para que no se mueva sólo porque cambió
          qué se publica), no lo que se firma ni lo que se paga. Una serie entra con
          {{ TREND_MIN_DAILY_N }} avisos o más por día; con menos, no decimos nada.
        </li>
        <li>
          <strong>Alquileres, viviendas y autos.</strong> Una prueba de Mann-Kendall, que mira si
          los días posteriores tienden a estar por encima o por debajo de los anteriores sin suponer
          una recta, con una corrección por autocorrelación: el precio de hoy se parece al de ayer,
          y sin corregirlo cualquier serie parecería tener tendencia.
        </li>
        <li>
          <strong>Cotizaciones.</strong> La deriva de la serie diaria con errores de Newey-West, que
          tienen en cuenta que una cotización arrastra lo que hizo los días anteriores.
        </li>
        <li>
          <strong>Muchas series a la vez.</strong> Como miramos cientos de series, alguna daría
          «sube» por azar; corregimos por comparaciones múltiples para que esos falsos «sube» sean
          pocos.
        </li>
        <li>
          <strong>Un cambio que importe.</strong> Además de ser claro, el cambio tiene que ser de
          {{ materiality }} por mes o más. Un movimiento menor queda como «sin tendencia clara».
        </li>
        <li>
          <strong>Tres días seguidos.</strong> El veredicto publicado cambia sólo si el nuevo se
          sostiene {{ TREND_HYSTERESIS_RUNS }} días seguidos, para que no salte de un día al otro.
        </li>
        <li>{{ MARKET_TRENDS_SEASONAL_NOTE }}</li>
        <li>{{ MARKET_TRENDS_AUTOS_AGE_NOTE }}</li>
      </ul>
    </section>

    <section class="page-section" aria-labelledby="seguir-title">
      <h2 id="seguir-title" class="section-heading mb-3">Para seguir</h2>
      <ul class="method-list">
        <li>
          La serie entera, por zona, tipo y dormitorios:
          <NuxtLink :to="localePath('/evolucion-precio-alquileres-uruguay')">alquileres</NuxtLink>,
          <NuxtLink :to="localePath('/evolucion-precio-viviendas-uruguay')"
            >viviendas en venta</NuxtLink
          >
          y
          <NuxtLink :to="localePath('/evolucion-precio-autos-usados-uruguay')"
            >autos usados</NuxtLink
          >.
        </li>
        <li>
          Aviso por aviso,
          <NuxtLink :to="localePath('/cambios-de-precio-uruguay')"
            >qué bajó y qué subió de precio</NuxtLink
          >.
        </li>
      </ul>
    </section>

    <FaqSection :items="faq" heading="Preguntas frecuentes" :expanded="true" />
  </VContainer>
</template>

<script setup lang="ts">
import type { FaqItem } from '~/utils/faqAnswers'
import { currencyDisplayName, type CurrencyCode } from '~/utils/currencyPages'
import { marketDay } from '~/utils/marketSeries'
import {
  countsCopy,
  fxPositionCopy,
  isReportMonth,
  isTrendDay,
  MARKET_TREND_FX_CODES,
  MARKET_TRENDS_AUTOS_AGE_NOTE,
  MARKET_TRENDS_SEASONAL_NOTE,
  MARKET_TRENDS_SERIES_SINCE,
  moverRateCopy,
  moverRows,
  reportPath,
  reportTitle,
  TREND_HYSTERESIS_RUNS,
  TREND_MATERIALITY_PER_MONTH,
  TREND_MIN_DAILY_N,
  TREND_REPORT_MIN_N,
  TREND_VERTICAL_LABEL,
  trendLinkPath,
  verdictCopy,
  type MarketTrendSummary,
  type TrendVertical,
} from '~/utils/marketTrends'

const localePath = useLocalePath()

const { data } = await useFetch<{ summary: MarketTrendSummary | null }>('/api/market-trends', {
  key: 'market-trends-summary',
  default: () => ({ summary: null }),
})
const summary = computed(() => data.value?.summary ?? null)
// The models are `strict: false`: every field read below is checked before it is rendered.
const dataDay = computed(() =>
  isTrendDay(summary.value?.dataAsOf) ? marketDay(summary.value!.dataAsOf) : null
)
const latestReport = computed(() =>
  isReportMonth(summary.value?.latestReport) ? summary.value!.latestReport : null
)

const FX_KEYS = MARKET_TREND_FX_CODES.map(code => `fx|${code}`)
const trendOf = await useMarketTrends(() => (summary.value ? FX_KEYS : []))

const sinceDay = marketDay(MARKET_TRENDS_SERIES_SINCE)
const materiality = `${(TREND_MATERIALITY_PER_MONTH * 100).toLocaleString('es-UY')} %`
const MOVERS_PER_CARD = 3
const MARKETS: TrendVertical[] = ['alquiler', 'venta', 'autos']

const marketCards = computed(() =>
  MARKETS.map(vertical => ({
    vertical,
    label: TREND_VERTICAL_LABEL[vertical],
    counts: countsCopy(summary.value?.markets?.[vertical]),
    up: moverRows(summary.value?.movers?.up, vertical, MOVERS_PER_CARD),
    down: moverRows(summary.value?.movers?.down, vertical, MOVERS_PER_CARD),
  }))
)

const fxCounts = computed(() => countsCopy(summary.value?.markets?.fx))

const fxRows = computed(() =>
  MARKET_TREND_FX_CODES.map(code => {
    const doc = trendOf(`fx|${code}`)
    return {
      code,
      name: currencyDisplayName(code as CurrencyCode),
      path: trendLinkPath({ kind: 'cotizacion', code }) ?? '/cotizacion',
      verdict: verdictCopy(doc)?.title ?? null,
      position: fxPositionCopy(doc),
    }
  })
)

const faq: FaqItem[] = [
  {
    id: 'termometro-que-es',
    question: '¿Qué es el termómetro del mercado?',
    answer:
      'Un veredicto por serie de precios: sube, baja o no tiene una tendencia clara. Lo calculamos todos los días sobre las series que ya publicamos de alquileres, viviendas en venta y autos usados, y sobre la cotización del dólar, el euro, el real y el peso argentino.',
  },
  {
    id: 'termometro-precios-pedidos',
    question: '¿Son los precios a los que se alquila o se vende?',
    answer:
      'No. Son los precios pedidos en los avisos publicados. El contrato o la venta que se cierra puede ser otro número; lo que medimos es hacia dónde se mueve lo que se pide.',
  },
  {
    id: 'termometro-sin-tendencia',
    question: '¿Qué quiere decir «sin tendencia clara»?',
    answer: `Que con los datos que hay no se puede afirmar que suba ni que baje: o el movimiento no se distingue del ruido de todos los días, o es menor a ${materiality} por mes. No quiere decir que el precio esté quieto.`,
  },
  {
    id: 'termometro-tres-dias',
    question: '¿Por qué el veredicto tarda en cambiar?',
    answer: `Porque cambia sólo si el nuevo se repite ${TREND_HYSTERESIS_RUNS} días seguidos. Una serie al borde del umbral podría decir «sube» un día y «sin tendencia» al siguiente; esperar tres días evita publicar ese vaivén.`,
  },
  {
    id: 'termometro-informe',
    question: '¿Qué es el informe del mes?',
    answer: `La foto congelada del último día de cada mes, con sus titulares. Un titular exige que el veredicto se haya repetido los tres últimos días del mes y que la serie tenga ${TREND_REPORT_MIN_N} avisos por día o más. El informe no se recalcula después: lo que dijo ese día queda escrito.`,
  },
  {
    id: 'termometro-desde-cuando',
    question: '¿Desde cuándo hay datos?',
    answer: `Las series diarias de alquileres, viviendas y autos empiezan el ${sinceDay}. Por eso las ventanas son de 30, 60 y 90 días en los mercados (y de hasta un año en las cotizaciones, que tienen historia más larga), y por eso el primer informe cubre unas 10 semanas.`,
  },
]

const canonicalUrl = 'https://cambio-uruguay.com/termometro-del-mercado-uruguay'
const title = 'Termómetro del mercado: ¿suben o bajan?'
const description =
  'Si suben, bajan o no tienen tendencia clara alquileres, viviendas, autos usados y el dólar en Uruguay, con el método a la vista, actualizado cada día.'

defineOgImageComponent('Cambio', {
  title: 'Termómetro del mercado',
  subtitle: '¿Suben o bajan los precios?',
  tag: 'PRECIOS',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'suben los alquileres uruguay, bajan los precios uruguay, tendencia precio autos usados, va a subir el dolar uruguay, termometro del mercado',
    },
  ],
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
            item: canonicalUrl,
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
.method-list {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* Its bottom margin comes from the mb-* utility on each list. */
.mover-list {
  margin-top: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.market-card {
  border-color: rgba(var(--v-theme-primary), 0.35);
}
.empty-note {
  border-left: 3px solid rgb(var(--v-theme-primary));
  padding-left: 12px;
}
</style>
