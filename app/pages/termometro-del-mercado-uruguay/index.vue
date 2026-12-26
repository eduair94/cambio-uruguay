<!--
THESIS: "¿Suben o bajan los precios?" se contesta con un veredicto que aguanta la estadística, no con
la mediana de hoy contra la de ayer. Cada día miramos cientos de series (alquileres por barrio,
viviendas en venta, autos por modelo y las cotizaciones) y decimos de cada una si sube, baja o no
tiene una tendencia clara, con el método escrito en la página.
STORY: la respuesta en una frase; cada mercado como una escala de frío (baja) a caliente (sube) con
lo que más se mueve al lado; las cotizaciones con su rango del año; el último informe mensual; cómo
lo medimos; FAQ.
FORM: página de lectura. La escala es el termómetro: casi todo cae en el medio («sin tendencia
clara») y eso es el hallazgo, así que el ancho de cada tramo es proporcional y los tramos chicos
llevan su número al lado, nunca sólo el color. Sin resumen (antes de la primera corrida o si la
lectura falla) dibuja el método y el FAQ.
-->
<template>
  <VContainer class="page py-6 py-md-10">
    <header class="hero">
      <ShareButtons corner />
      <h1 class="hero__title cu-page-title">¿Suben o bajan los precios en Uruguay?</h1>
      <p class="hero__lead">
        Todos los días miramos las series de precios que guardamos —alquileres por barrio, viviendas
        en venta, autos usados por modelo y las cotizaciones— y decimos de cada una si sube, baja o
        no tiene una tendencia clara.
      </p>
      <p class="hero__note text-medium-emphasis">
        En alquileres, viviendas y autos son precios pedidos en avisos, no de contratos ni ventas
        cerradas, y sus series empiezan el {{ sinceDay }}; las cotizaciones tienen historia más
        larga.
      </p>
      <p v-if="overall" class="hero__answer">
        <span class="hero__answer-main">{{ overall }}</span>
        <span v-if="dataDay" class="hero__answer-day text-medium-emphasis">
          Datos al {{ dataDay }}.
        </span>
      </p>
      <RssFeedLink id="termometro" class="mt-2 ms-n3" />
    </header>

    <p v-if="!summary" class="empty-note">
      Todavía no hay datos para mostrar. Volvé más tarde; abajo está cómo lo medimos.
    </p>

    <template v-else>
      <section class="page-section" aria-labelledby="mercados-title">
        <h2 id="mercados-title" class="section-heading cu-section-title">Los mercados</h2>
        <p class="section-intro text-medium-emphasis">
          Cada barra va de lo que baja, a la izquierda, a lo que sube, a la derecha. Al lado, las
          series que se mueven y tienen más avisos.
        </p>

        <div class="markets">
          <article
            v-for="card in marketCards"
            :key="card.vertical"
            class="market"
            :aria-labelledby="`mercado-${card.vertical}`"
          >
            <div class="market__gauge">
              <h3 :id="`mercado-${card.vertical}`" class="market__name">{{ card.label }}</h3>
              <template v-if="card.scale">
                <p class="market__eligible text-medium-emphasis">
                  {{ card.scale.eligible }} series con datos suficientes
                </p>
                <div class="scale" role="img" :aria-label="card.scale.aria">
                  <span
                    v-for="seg in card.scale.segments"
                    :key="seg.tone"
                    class="scale__seg"
                    :class="`tone-fill--${seg.tone}`"
                    :style="{ flexGrow: seg.count }"
                  />
                </div>
                <ul class="scale-legend" aria-hidden="true">
                  <li
                    v-for="seg in card.scale.legend"
                    :key="seg.tone"
                    class="scale-legend__item"
                    :class="`scale-legend__item--${seg.tone}`"
                  >
                    <strong class="scale-legend__n" :class="`tone-ink--${seg.tone}`">{{
                      seg.n
                    }}</strong>
                    <span class="scale-legend__word">{{ seg.word }}</span>
                  </li>
                </ul>
              </template>
              <p v-else class="market__eligible text-medium-emphasis">
                Todavía sin series con datos suficientes.
              </p>
            </div>

            <div v-if="card.groups.length" class="market__movers">
              <p v-if="card.windowNote" class="movers-note text-medium-emphasis">
                {{ card.windowNote }}
              </p>
              <div v-for="group in card.groups" :key="group.tone" class="movers">
                <h4 class="movers__title">
                  <VIcon
                    :icon="TONE_ICON[group.tone]"
                    size="18"
                    class="tone-ink"
                    :class="`tone-ink--${group.tone}`"
                  />
                  {{ group.title }}
                </h4>
                <ul class="movers__list">
                  <li v-for="row in group.rows" :key="row.key" class="mover">
                    <div class="mover__what">
                      <NuxtLink :to="localePath(row.path)" class="mover__link cu-link">{{
                        row.label
                      }}</NuxtLink>
                      <span class="mover__meta text-medium-emphasis">{{ row.meta }}</span>
                    </div>
                    <p class="mover__rate">
                      <strong class="mover__pct tone-ink" :class="`tone-ink--${group.tone}`">{{
                        row.pct
                      }}</strong>
                      <span class="mover__unit text-medium-emphasis">por mes</span>
                    </p>
                  </li>
                </ul>
              </div>
            </div>
            <p v-else-if="card.scale" class="market__quiet text-medium-emphasis">
              Ninguna serie con una tendencia clara por ahora: todas quedan en el medio.
            </p>
          </article>
        </div>
      </section>

      <section class="page-section" aria-labelledby="cotizaciones-title">
        <h2 id="cotizaciones-title" class="section-heading cu-section-title">Las cotizaciones</h2>
        <p v-if="fxCounts" class="section-intro text-medium-emphasis">
          {{ fxCounts }} La barra es el rango del último año, del mínimo al máximo.
        </p>
        <div class="fx-grid">
          <article
            v-for="row in fxRows"
            :key="row.code"
            class="fx"
            :aria-labelledby="`fx-${row.code}`"
          >
            <h3 :id="`fx-${row.code}`" class="fx__name">
              <NuxtLink :to="localePath(row.path)" class="fx__link">{{ row.name }}</NuxtLink>
            </h3>
            <p class="fx__verdict">
              <VIcon
                :icon="TONE_ICON[row.tone]"
                size="18"
                class="tone-ink"
                :class="`tone-ink--${row.tone}`"
              />
              <span>{{ row.verdict ?? 'Sin veredicto todavía' }}</span>
            </p>
            <template v-if="row.range">
              <p class="fx__today">
                <span class="fx__value">{{ row.range.today }}</span>
                <span class="fx__day text-medium-emphasis">{{ row.range.day }}</span>
              </p>
              <div class="range" role="img" :aria-label="row.range.aria">
                <span class="range__track" />
                <span class="range__mark" :style="{ left: `${row.range.at}%` }" />
              </div>
              <p class="range__ends text-medium-emphasis" aria-hidden="true">
                <span>{{ row.range.min }}</span>
                <span>{{ row.range.max }}</span>
              </p>
              <p class="fx__pct text-medium-emphasis">
                Percentil {{ row.range.percentile }}: el {{ row.range.percentile }}&nbsp;% de los
                días del último año cotizó igual o más barato que hoy.
              </p>
            </template>
          </article>
        </div>
      </section>

      <section v-if="latestReport" class="page-section" aria-labelledby="informe-title">
        <h2 id="informe-title" class="section-heading cu-section-title">El informe del mes</h2>
        <NuxtLink :to="localePath(reportPath(latestReport))" class="report-link">
          <span class="report-link__text">
            <strong class="report-link__title">{{ reportTitle(latestReport) }}</strong>
            <span class="report-link__desc text-medium-emphasis">
              Una vez por mes congelamos la foto del último día y la publicamos con sus titulares.
            </span>
          </span>
          <VIcon icon="mdi-arrow-right" size="20" class="report-link__arrow" />
        </NuxtLink>
      </section>
    </template>

    <section class="page-section" aria-labelledby="como-title">
      <h2 id="como-title" class="section-heading cu-section-title">Cómo lo medimos</h2>
      <dl class="method">
        <div class="method__item">
          <dt>Precios pedidos en avisos</dt>
          <dd>
            En alquileres, viviendas y autos medimos la mediana de lo que se pide cada día en los
            avisos (en las zonas y los agregados, ajustada por composición cuando las subcohortes
            alcanzan, para que no se mueva sólo porque cambió qué se publica), no lo que se firma ni
            lo que se paga. Una serie entra con {{ TREND_MIN_DAILY_N }} avisos o más por día; con
            menos, no decimos nada.
          </dd>
        </div>
        <div class="method__item">
          <dt>Alquileres, viviendas y autos</dt>
          <dd>
            Una prueba de Mann-Kendall, que mira si los días posteriores tienden a estar por encima
            o por debajo de los anteriores sin suponer una recta, con una corrección por
            autocorrelación: el precio de hoy se parece al de ayer, y sin corregirlo cualquier serie
            parecería tener tendencia.
          </dd>
        </div>
        <div class="method__item">
          <dt>Cotizaciones</dt>
          <dd>
            La deriva de la serie diaria con errores de Newey-West, que tienen en cuenta que una
            cotización arrastra lo que hizo los días anteriores.
          </dd>
        </div>
        <div class="method__item">
          <dt>Muchas series a la vez</dt>
          <dd>
            Como miramos cientos de series, alguna daría «sube» por azar; corregimos por
            comparaciones múltiples para que esos falsos «sube» sean pocos.
          </dd>
        </div>
        <div class="method__item">
          <dt>Un cambio que importe</dt>
          <dd>
            Además de ser claro, el cambio tiene que ser de {{ materiality }} por mes o más. Un
            movimiento menor queda como «sin tendencia clara».
          </dd>
        </div>
        <div class="method__item">
          <dt>Tres días seguidos</dt>
          <dd>
            El veredicto publicado cambia sólo si el nuevo se sostiene
            {{ TREND_HYSTERESIS_RUNS }} días seguidos, para que no salte de un día al otro.
          </dd>
        </div>
      </dl>
      <ul class="notes text-medium-emphasis">
        <li>{{ MARKET_TRENDS_SEASONAL_NOTE }}</li>
        <li>{{ MARKET_TRENDS_AUTOS_AGE_NOTE }}</li>
      </ul>
    </section>

    <section class="page-section" aria-labelledby="seguir-title">
      <h2 id="seguir-title" class="section-heading cu-section-title">Para seguir</h2>
      <ul class="notes">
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
import { marketDay, marketPct } from '~/utils/marketSeries'
import {
  countsCopy,
  isReportMonth,
  isTrendDay,
  MARKET_TREND_FX_CODES,
  MARKET_TRENDS_AUTOS_AGE_NOTE,
  MARKET_TRENDS_SEASONAL_NOTE,
  MARKET_TRENDS_SERIES_SINCE,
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
  type MarketTrendPublicDoc,
  type MarketTrendSummary,
  type TrendCounts,
  type TrendVertical,
  type VerdictCopy,
} from '~/utils/marketTrends'

type Tone = VerdictCopy['tone']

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

const TONE_ICON: Record<Tone, string> = {
  up: 'mdi-trending-up',
  down: 'mdi-trending-down',
  flat: 'mdi-trending-neutral',
}

const num = (n: number): string => n.toLocaleString('es-UY')
/** "-3,8 %" with a real minus sign: in a column of figures the hyphen reads as a dash. */
const signedPct = (rate: number): string => marketPct(rate).replace(/^-/, '−')
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)

const validCounts = (c: TrendCounts | null | undefined): c is TrendCounts =>
  !!c && [c.sube, c.baja, c.sinTendencia, c.eligible].every(Number.isFinite) && c.eligible > 0

/** The thermometer: cool (baja) on the left, warm (sube) on the right, a segment per non-zero count. */
function scaleOf(c: TrendCounts | null | undefined) {
  if (!validCounts(c)) return null
  const all = [
    { tone: 'down' as Tone, count: c.baja, word: plural(c.baja, 'baja', 'bajan') },
    { tone: 'flat' as Tone, count: c.sinTendencia, word: 'sin tendencia clara' },
    { tone: 'up' as Tone, count: c.sube, word: plural(c.sube, 'sube', 'suben') },
  ]
  return {
    eligible: num(c.eligible),
    segments: all.filter(s => s.count > 0),
    legend: all.map(s => ({ ...s, n: num(s.count) })),
    aria: `De ${num(c.eligible)} series: ${num(c.baja)} ${all[0]!.word}, ${num(c.sinTendencia)} sin tendencia clara y ${num(c.sube)} ${all[2]!.word}.`,
  }
}

/** "Hoy, de 1.318 series con datos suficientes, 6 suben, 24 bajan y 1.288 no tienen…" */
const overall = computed(() => {
  const markets = summary.value?.markets
  if (!markets) return null
  const rows = (['alquiler', 'venta', 'autos', 'fx'] as TrendVertical[])
    .map(v => markets[v])
    .filter(validCounts)
  if (!rows.length) return null
  const sum = (k: keyof TrendCounts) => rows.reduce((acc, c) => acc + c[k], 0)
  const up = sum('sube')
  const down = sum('baja')
  const flat = sum('sinTendencia')
  return `De ${num(sum('eligible'))} series con datos suficientes, ${num(up)} ${plural(up, 'sube', 'suben')}, ${num(down)} ${plural(down, 'baja', 'bajan')} y ${num(flat)} no ${plural(flat, 'tiene', 'tienen')} una tendencia clara.`
})

const marketCards = computed(() =>
  MARKETS.map(vertical => {
    // Ordered by adverts, not by size of the move: the heading says so.
    const groups = [
      {
        tone: 'up' as Tone,
        title: 'Suben, de las series con más avisos',
        rows: moverRows(summary.value?.movers?.up, vertical, MOVERS_PER_CARD),
      },
      {
        tone: 'down' as Tone,
        title: 'Bajan, de las series con más avisos',
        rows: moverRows(summary.value?.movers?.down, vertical, MOVERS_PER_CARD),
      },
    ].filter(g => g.rows.length)
    const windows = new Set(groups.flatMap(g => g.rows.map(r => r.windowDays)))
    const oneWindow = windows.size === 1 ? [...windows][0]! : null
    return {
      vertical,
      label: TREND_VERTICAL_LABEL[vertical],
      scale: scaleOf(summary.value?.markets?.[vertical]),
      windowNote: oneWindow ? `Ritmo por mes en los últimos ${oneWindow} días.` : null,
      groups: groups.map(g => ({
        tone: g.tone,
        title: g.title,
        rows: g.rows.map(r => ({
          key: r.key,
          label: r.label,
          path: r.path,
          pct: signedPct(r.ratePerMonth),
          meta: [
            Number.isFinite(r.n) ? `${num(r.n)} avisos` : null,
            oneWindow ? null : `últimos ${r.windowDays} días`,
          ]
            .filter(Boolean)
            .join(' · '),
        })),
      })),
    }
  })
)

const fxCounts = computed(() => countsCopy(summary.value?.markets?.fx))

const fxMoney = (value: number): string =>
  `$ ${value.toLocaleString('es-UY', {
    minimumFractionDigits: Math.abs(value) < 1 ? 3 : 2,
    maximumFractionDigits: Math.abs(value) < 1 ? 4 : 2,
  })}`

/** Today inside the year's range. Null when any of the four numbers is missing. */
function rangeOf(doc: MarketTrendPublicDoc | null | undefined) {
  const fx = doc?.fx
  const v = doc?.latest?.v
  if (!fx || typeof v !== 'number') return null
  if (![fx.percentile1y, fx.min1y, fx.max1y, v].every(Number.isFinite)) return null
  const span = fx.max1y - fx.min1y
  const at = span > 0 ? Math.min(100, Math.max(0, ((v - fx.min1y) / span) * 100)) : 50
  const day = isTrendDay(doc?.dataAsOf) ? `al ${marketDay(doc!.dataAsOf)}` : ''
  return {
    today: fxMoney(v),
    day,
    at: Math.round(at * 10) / 10,
    min: fxMoney(fx.min1y),
    max: fxMoney(fx.max1y),
    percentile: fx.percentile1y,
    aria: `Último año: mínimo ${fxMoney(fx.min1y)}, máximo ${fxMoney(fx.max1y)}; hoy ${fxMoney(v)}.`,
  }
}

const fxRows = computed(() =>
  MARKET_TREND_FX_CODES.map(code => {
    const doc = trendOf(`fx|${code}`)
    const copy = verdictCopy(doc)
    return {
      code,
      name: currencyDisplayName(code as CurrencyCode),
      path: trendLinkPath({ kind: 'cotizacion', code }) ?? '/cotizacion',
      verdict: copy?.title ?? null,
      tone: (copy?.tone ?? 'flat') as Tone,
      range: rangeOf(doc),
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
/* Every text block declares its own top margin (DESIGN.md, The Text Block Owns Its Top Margin). */
@layer vuetify-overrides.cu-reset {
  :where(.page) :where(p, h1, h2, h3, h4, ul, dl, dd) {
    margin-top: 0;
  }
}

/* Thermometer: warm = sube, cool = baja, the middle is ink. Fills use the theme tokens; text and
   icons mix them toward the ink so they clear AA on both surfaces (the raw amber is ~2.9:1). */
.page {
  --tone-up: rgb(var(--v-theme-secondary));
  --tone-down: rgb(var(--v-theme-info));
  --tone-flat: rgba(var(--v-theme-on-surface), 0.16);
  --hairline: rgba(var(--v-border-color), var(--v-border-opacity));
}
.tone-fill--up {
  background: var(--tone-up);
}
.tone-fill--down {
  background: var(--tone-down);
}
.tone-fill--flat {
  background: var(--tone-flat);
}
.tone-ink--up {
  color: color-mix(in srgb, var(--tone-up) 62%, rgb(var(--v-theme-on-surface)));
}
.tone-ink--down {
  color: color-mix(in srgb, var(--tone-down) 62%, rgb(var(--v-theme-on-surface)));
}
.tone-ink--flat {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* ---- hero ---- */
.hero {
  max-width: 72ch;
}
.hero__title {
  margin-bottom: 16px;
}
.hero__lead {
  font-size: 1.075rem;
  line-height: 1.65;
  margin-bottom: 8px;
}
.hero__note {
  font-size: 0.95rem;
  line-height: 1.5;
  margin-bottom: 0;
}
.hero__answer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 24px 0 0;
  padding: 16px 24px;
  border: 1px solid var(--hairline);
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.03);
}
.hero__answer-main {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.hero__answer-day {
  font-size: 0.8rem;
}

/* ---- sections ---- */
.page-section {
  margin-top: var(--cu-section-gap);
}
.section-heading {
  margin-bottom: 8px;
}
.section-intro {
  max-width: 72ch;
  font-size: 0.95rem;
  line-height: 1.5;
  margin-bottom: 24px;
}

/* A heading with no intro under it keeps the distance the intro would have given. */
.section-heading + .report-link,
.section-heading + .method {
  margin-top: 16px;
}

/* ---- markets ---- */
.markets {
  border: 1px solid var(--hairline);
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
}
.market {
  display: grid;
  gap: 24px;
  padding: 24px;
}
.market + .market {
  border-top: 1px solid var(--hairline);
}
@media (min-width: 960px) {
  .market {
    grid-template-columns: minmax(240px, 300px) minmax(0, 1fr);
    gap: 40px;
    padding: 32px;
  }
}
.market__gauge,
.market__movers {
  min-width: 0;
}
.market__name {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 4px;
}
.market__eligible {
  font-size: 0.8rem;
  margin-bottom: 16px;
}
.market__quiet {
  align-self: center;
  font-size: 0.95rem;
  margin-bottom: 0;
}
.scale {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: 999px;
  overflow: hidden;
}
/* A segment of 1 in 600 would be a hairline nobody sees; its count is printed below anyway. */
.scale__seg {
  flex-basis: 0;
  min-width: 4px;
}
/* The counts sit under the end of the bar they belong to: baja left, sube right. */
.scale-legend {
  display: grid;
  grid-template-columns: minmax(0, auto) minmax(0, 1fr) minmax(0, auto);
  gap: 16px;
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
}
.scale-legend__item {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
}
.scale-legend__item--flat {
  align-items: center;
  text-align: center;
}
.scale-legend__item--up {
  align-items: flex-end;
  text-align: right;
}
.scale-legend__n {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.scale-legend__item--flat .scale-legend__n {
  color: rgb(var(--v-theme-on-surface));
}
.scale-legend__word {
  font-size: 0.8rem;
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.movers-note {
  font-size: 0.8rem;
  margin-bottom: 8px;
}
.movers + .movers {
  margin-top: 24px;
}
.movers__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
  margin-bottom: 0;
}
.movers__list {
  list-style: none;
  padding: 0;
  margin-bottom: 0;
}
/* Label left, figure right at every width: the figure is short, so the label is what wraps. */
.mover {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--hairline);
}
.mover:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.mover__what {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mover__link {
  font-size: 1rem;
  line-height: 1.4;
}
.mover__link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.mover__meta {
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}
.mover__rate {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  margin-bottom: 0;
  white-space: nowrap;
}
.mover__pct {
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.mover__unit {
  font-size: 0.75rem;
}

/* ---- currencies ---- */
.fx-grid {
  display: grid;
  gap: 1px;
  border: 1px solid var(--hairline);
  border-radius: 16px;
  overflow: hidden;
  background: var(--hairline);
}
/* Four currencies: two by two. Three columns left the fourth alone beside an empty grey block. */
@media (min-width: 600px) {
  .fx-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fx:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
}
.fx {
  min-width: 0;
  padding: 24px;
  background: rgb(var(--v-theme-surface));
}
.fx__name {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 8px;
}
.fx__link {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.fx__link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.fx__verdict {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.45;
  margin-bottom: 16px;
}
.fx__verdict .v-icon {
  flex: none;
}
.fx__today {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin-bottom: 8px;
}
.fx__value {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.fx__day {
  font-size: 0.8rem;
}
.range {
  position: relative;
  height: 16px;
}
.range__track {
  position: absolute;
  inset: 6px 0;
  border-radius: 999px;
  background: rgba(var(--v-theme-on-surface), 0.14);
}
/* 12px dot with a 2px surface ring so it reads on the track in both themes. */
.range__mark {
  position: absolute;
  top: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface));
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface));
  transform: translateX(-50%);
}
.range__ends {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  margin: 4px 0 12px;
}
.fx__pct {
  font-size: 0.8rem;
  line-height: 1.45;
  margin-bottom: 0;
}

/* ---- report ---- */
.report-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  max-width: 72ch;
  padding: 20px 24px;
  border: 1px solid var(--hairline);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-decoration: none;
  transition: box-shadow 0.24s cubic-bezier(0.2, 0, 0, 1);
}
.report-link:hover {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
}
.report-link__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.report-link__title {
  font-size: 1rem;
  color: rgb(var(--v-theme-link));
}
.report-link__desc {
  font-size: 0.875rem;
}
.report-link__arrow {
  flex: none;
  color: rgb(var(--v-theme-link));
}

/* ---- method ---- */
.method {
  display: grid;
  gap: 24px;
  margin-bottom: 0;
}
@media (min-width: 960px) {
  .method {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px 40px;
  }
}
.method dt {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  margin-bottom: 4px;
}
.method dd {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.55;
}
.notes {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 72ch;
  padding-left: 20px;
  margin-bottom: 0;
  font-size: 0.95rem;
  line-height: 1.5;
}
.method + .notes {
  margin-top: 24px;
}

.empty-note {
  margin: 32px 0 0;
  padding: 16px 24px;
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.08);
  font-size: 1rem;
}
</style>
