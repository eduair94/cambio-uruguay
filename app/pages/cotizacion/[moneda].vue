<template>
  <!-- `data` is null only for an unknown slug, where setup throws a 404. Gating
       the whole page on it keeps that error-path SSR render empty (and crash-free)
       so the thrown 404 status is what the response carries. -->
  <VContainer v-if="data" class="pb-8">
    <!-- Header -->
    <v-row>
      <v-col cols="12">
        <v-card variant="elevated" class="overflow-hidden" elevation="8">
          <div class="bg-gradient-cotizacion pa-6 on-dark">
            <div class="d-flex align-center ga-4">
              <v-avatar size="56" class="d-none d-md-flex flex-shrink-0 bg-white">
                <v-icon size="32" color="primary">mdi-cash-multiple</v-icon>
              </v-avatar>
              <div class="flex-grow-1">
                <ShareButtons
                  corner
                  :url="canonicalUrl"
                  :text="$t('cotizacion.metaTitle', { currency: currencyName, prep })"
                />
                <h1 class="cu-page-title text-white mb-2">
                  {{ $t('cotizacion.h1', { currency: currencyName, prep }) }}
                </h1>
                <p class="text-body-1 text-grey-lighten-2 mb-0 cotizacion-intro">
                  {{ $t('cotizacion.intro', { currency: currencyName, prep }) }}
                </p>
              </div>
            </div>
          </div>

          <v-card-text class="d-flex align-center flex-wrap ga-2 py-4">
            <!-- El mensaje no tiene singular: con una sola casa, la tabla de abajo ya la nombra. -->
            <v-chip v-if="quotes.length !== 1" color="primary" variant="tonal" size="small">
              <v-icon start size="small">mdi-bank</v-icon>
              {{ $t('cotizacion.housesCount', { count: quotes.length }) }}
            </v-chip>
            <v-chip color="success" variant="tonal" size="small">
              <v-icon start size="small">mdi-autorenew</v-icon>
              {{ $t('cotizacion.updatedAuto') }}
            </v-chip>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <!-- Best buy / best sell highlights -->
    <v-row v-if="bestBuy || bestSell" class="mt-4">
      <v-col v-if="bestSell" cols="12" md="6">
        <v-card
          :to="localePath(`/casa/${bestSell.origin}`)"
          class="pa-4"
          color="success"
          variant="tonal"
          data-testid="cotizacion-best-sell"
        >
          <div class="text-overline">{{ $t('cotizacion.bestToBuy') }}</div>
          <div class="d-flex align-center justify-space-between flex-wrap ga-2">
            <span class="text-h6 font-weight-bold">{{ bestSell.name }}</span>
            <span class="text-h6">{{ formatRate(bestSell.sell) }}</span>
          </div>
        </v-card>
      </v-col>
      <v-col v-if="bestBuy" cols="12" md="6">
        <v-card
          :to="localePath(`/casa/${bestBuy.origin}`)"
          class="pa-4"
          color="primary"
          variant="tonal"
          data-testid="cotizacion-best-buy"
        >
          <div class="text-overline">{{ $t('cotizacion.bestToSell') }}</div>
          <div class="d-flex align-center justify-space-between flex-wrap ga-2">
            <span class="text-h6 font-weight-bold">{{ bestBuy.name }}</span>
            <span class="text-h6">{{ formatRate(bestBuy.buy) }}</span>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Loading -->
    <LoadingState
      v-if="pending"
      variant="block"
      min-height="240px"
      :label="$t('cotizacion.loading')"
    />

    <!-- Quotes table -->
    <template v-else>
      <!-- Gold only: price per gram by karat, derived from the per-ounce quote. Goes FIRST: the
           page's searches ask for the gram (18k, 24k), and below the per-casa table it sat under
           four identical rows (GSC 28 d to 12/12/2026: 9,4k impressions, CTR 0,5 %). -->
      <v-row v-if="goldGrams.length" class="mt-4" data-testid="cotizacion-gold-grams">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-gold</v-icon>
              Precio del oro por gramo en Uruguay
            </v-card-title>
            <v-card-text>
              <p class="text-body-2 text-grey mb-4">
                El oro se cotiza por onza troy (31,1 gramos de oro puro). A partir del mejor precio
                de venta disponible, este es el valor aproximado por gramo según la pureza:
              </p>
              <v-table density="comfortable">
                <thead>
                  <tr>
                    <th>Pureza</th>
                    <th class="text-end">Precio por gramo</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="g in goldGrams" :key="g.karat">
                    <td class="font-weight-medium">Oro {{ g.karat }}k</td>
                    <td class="text-end">{{ formatRate(g.pricePerGram) }}</td>
                  </tr>
                </tbody>
              </v-table>
              <p class="text-caption text-grey mt-3 mb-0">
                Valores estimados a partir de la cotización de venta más baja; el precio final puede
                variar según la casa de cambio y la forma del oro.
              </p>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <v-row class="mt-4">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-table</v-icon>
              {{ $t('cotizacion.tableTitle', { currency: currencyName, prep }) }}
            </v-card-title>

            <DataTableTools
              v-if="quotes.length"
              :noun="$i18n.locale === 'en' ? 'exchange houses' : 'casas'"
              :headers="headers"
              :items="quotes"
              density="compact"
              data-testid="cotizacion-quotes"
            >
              <template #item.name="{ item }">
                <div class="d-flex flex-wrap align-center ga-2">
                  <NuxtLink
                    :to="localePath(`/casa/${item.origin}`)"
                    class="cu-link font-weight-medium"
                    data-testid="cotizacion-house-name"
                  >
                    {{ item.name }}
                  </NuxtLink>
                  <v-chip v-if="item.bestBuy" color="primary" size="x-small" variant="flat">
                    {{ $t('cotizacion.tagBestBuy') }}
                  </v-chip>
                  <v-chip v-if="item.bestSell" color="success" size="x-small" variant="flat">
                    {{ $t('cotizacion.tagBestSell') }}
                  </v-chip>
                </div>
              </template>
              <template #item.buy="{ item }">
                <span :class="{ 'font-weight-bold text-primary': item.bestBuy }">
                  {{ formatRate(item.buy) }}
                </span>
              </template>
              <template #item.sell="{ item }">
                <span :class="{ 'font-weight-bold text-success': item.bestSell }">
                  {{ formatRate(item.sell) }}
                </span>
              </template>
              <template #header.actions>
                <span class="d-sr-only">{{ actionsHeaderLabel(locale) }}</span>
              </template>
              <template #item.actions="{ item }">
                <div class="cu-table-actions">
                  <v-btn
                    :to="localePath(`/casa/${item.origin}`)"
                    color="link"
                    variant="text"
                    size="small"
                  >
                    <v-icon start size="small">mdi-bank</v-icon>
                    {{ $t('cotizacion.viewCasa') }}
                  </v-btn>
                  <v-btn
                    :to="localePath(canonicalRoutePath(`/historico/${item.origin}/${code}`))"
                    color="link"
                    variant="text"
                    size="small"
                  >
                    <v-icon start size="small">mdi-chart-line</v-icon>
                    {{ $t('cotizacion.viewHistory') }}
                  </v-btn>
                </div>
              </template>
            </DataTableTools>

            <!-- No quotes -->
            <v-card-text v-else class="text-center pa-8" data-testid="cotizacion-empty">
              <v-icon size="64" color="grey-lighten-1" class="mb-4">mdi-bank-off</v-icon>
              <h2 class="cu-block-title mb-2">{{ $t('cotizacion.emptyTitle') }}</h2>
              <p class="text-body-2 text-grey">
                {{ $t('cotizacion.emptyText', { currency: currencyName, prep }) }}
              </p>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Montos habituales a pesos con la mejor compra y venta de hoy; cada fila lleva a su
           página de /convertir. Sólo dólar, euro, real y peso argentino tienen esas páginas. -->
      <v-row v-if="pesoRows.length" class="mt-4" data-testid="cotizacion-peso-amounts">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-calculator-variant</v-icon>
              Cuántos pesos son hoy
            </v-card-title>
            <v-card-text>
              <p class="text-body-2 mb-4">
                Si vendés, te pagan la mejor compra de hoy ({{ formatRate(bestBuy!.buy) }} en
                {{ bestBuy!.name }}); si comprás, pagás la mejor venta ({{
                  formatRate(bestSell!.sell)
                }}
                en {{ bestSell!.name }}).
              </p>
              <v-table class="cu-mobile-cards">
                <thead>
                  <tr>
                    <th>Monto</th>
                    <th class="text-end">Si los vendés, te dan</th>
                    <th class="text-end">Si los comprás, pagás</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in pesoRows" :key="row.entry.slug">
                    <td data-label="">
                      <NuxtLink :to="localePath(`/convertir/${row.entry.slug}`)">
                        {{ amountLabel(row.entry.amount, row.entry.from) }}
                      </NuxtLink>
                    </td>
                    <td data-label="Si los vendés, te dan" class="text-end">
                      {{ formatPesos(row.youGet) }}
                    </td>
                    <td data-label="Si los comprás, pagás" class="text-end">
                      {{ formatPesos(row.youPay) }}
                    </td>
                  </tr>
                </tbody>
              </v-table>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Termómetro del mercado: dólar, euro, real y peso argentino; las demás no tienen serie. -->
      <v-row v-if="trendRenders(trend)" class="mt-4">
        <v-col cols="12">
          <MarketTrendVerdict :doc="trend" :eyebrow="`${currencyName} · tendencia`" />
        </v-col>
      </v-row>

      <!-- Per-currency context: unique SEO copy so each page is substantive -->
      <v-row v-if="context" class="mt-4">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-information-outline</v-icon>
              {{ $t('cotizacion.aboutTitle', { currency: currencyName, prep }) }}
            </v-card-title>
            <v-card-text>
              <p class="text-body-1 cotizacion-context mb-0">{{ context }}</p>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Live, data-grounded FAQ (majors only) with FAQPage schema -->
      <v-row v-if="currencyFaqs.length" class="mt-4">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-frequently-asked-questions</v-icon>
              {{ $t('cotizacion.faqTitle') }}
            </v-card-title>
            <v-expansion-panels variant="accordion" class="pa-2">
              <v-expansion-panel v-for="faq in currencyFaqs" :key="faq.id">
                <v-expansion-panel-title class="font-weight-medium">
                  {{ faq.question }}
                </v-expansion-panel-title>
                <v-expansion-panel-text class="text-body-2"
                  ><ProseText :text="faq.answer" class="mb-0"
                /></v-expansion-panel-text>
              </v-expansion-panel>
            </v-expansion-panels>
          </v-card>
        </v-col>
      </v-row>

      <!-- SEO copy + CTAs -->
      <v-row class="mt-4">
        <v-col cols="12">
          <v-card class="cu-callout pa-6 text-center" variant="flat">
            <h2 class="cu-block-title mb-2 text-white">
              {{ $t('cotizacion.ctaTitle', { currency: currencyName, prep }) }}
            </h2>
            <p class="text-body-2 text-grey-lighten-1 mb-4">
              {{ $t('cotizacion.ctaText') }}
            </p>
            <div class="d-flex justify-center flex-wrap ga-2 cu-actions">
              <v-btn :to="localePath('/')" color="primary" variant="elevated">
                <v-icon start>mdi-chart-line</v-icon>
                {{ $t('cotizacion.ctaButton') }}
              </v-btn>
              <v-btn :to="localePath('/comparar')" variant="outlined">
                <v-icon start>mdi-compare-horizontal</v-icon>
                {{ $t('cotizacion.ctaCompare') }}
              </v-btn>
            </div>
          </v-card>
        </v-col>
      </v-row>

      <!-- Internal linking: border departments where this currency is traded -->
      <v-row v-if="fronteraLinks.length" class="mt-4">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-bridge</v-icon>
              {{ $t('frontera.currencyLinksTitle', { currency: currencyName }) }}
            </v-card-title>
            <v-card-text class="d-flex flex-wrap ga-2">
              <v-chip
                v-for="fr in fronteraLinks"
                :key="fr.slug"
                :to="localePath(`/frontera/${fr.slug}`)"
                color="teal"
                variant="tonal"
                size="small"
                link
              >
                <v-icon start size="small">mdi-map-marker</v-icon>
                {{ fr.departmentName }}
              </v-chip>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Internal linking: other currencies -->
      <v-row v-if="relatedCurrencies.length" class="mt-4">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-cash-multiple</v-icon>
              {{ $t('cotizacion.otherCurrencies') }}
            </v-card-title>
            <v-card-text class="d-flex flex-wrap ga-2">
              <v-chip
                v-for="cur in relatedCurrencies"
                :key="cur.slug"
                :to="localePath(`/cotizacion/${cur.slug}`)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                {{ cur.name }}
              </v-chip>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { useSeoMeta } from '#imports'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ExchangeRate } from '~/types/api'
import {
  currencyContext,
  currencyDisplayName,
  currencyFromSlug,
  currencyPrep,
  currencySlug,
  goldGramPrices,
  listCurrencySlugs,
  quotesForCurrency,
  rankUsableQuotes,
  type CurrencyCode,
  type CurrencyLang,
  type CurrencyQuote,
} from '~/utils/currencyPages'
import { bestOf, pickDescription, pickTitle, seoRate } from '~/utils/liveRateSeo'
import { amountLabel, pesoAmountRows } from '~/utils/convert'
import { actionsHeaderLabel } from '~/utils/a11yLabels'
import { currencyFaqIds, type FaqItem } from '~/utils/faqAnswers'
import { fronteraRoutesForCode, type FronteraCode } from '~/utils/frontera'
import { MARKET_TREND_FX_CODES, trendRenders } from '~/utils/marketTrends'

// Validate the slug against the supported currency list BEFORE rendering. Running
// in the route guard yields a real 404 status (on SSR and client navigation) and,
// unlike throwing inside setup, never partially renders this component.
definePageMeta({
  validate: async route => {
    const catalogue = await import('~/utils/currencyPages')
    return catalogue.currencyFromSlug(String(route.params.moneda ?? '')) !== null
  },
})

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const { getProcessedExchangeData } = useApiService()

// Resolved currency code for this slug (validated by the guard above; the `??`
// keeps types non-null for the SSR error-path render before the 404 throws).
const code = computed<CurrencyCode>(
  () => currencyFromSlug(String(route.params.moneda ?? '')) ?? 'USD'
)
const lang = computed<CurrencyLang>(() =>
  (['es', 'en', 'pt'] as const).includes(locale.value as CurrencyLang)
    ? (locale.value as CurrencyLang)
    : 'es'
)
const currencyName = computed(() => currencyDisplayName(code.value, lang.value))
const context = computed(() => currencyContext(code.value))
// "de + article" preposition so the shared copy reads "del dólar" / "de la libra".
const prep = computed(() => currencyPrep(code.value, lang.value))

// SSR fetch: today's quotes, reduced to this currency's plain/cash rows with the
// best buy/sell flagged. Keyed by code so each currency page is cached separately.
const { data, pending } = await useAsyncData<CurrencyQuote[] | null>(
  () => `cotizacion-${code.value}`,
  async () => {
    const result = await getProcessedExchangeData('')
    const rows = (result?.exchangeData ?? []) as ExchangeRate[]
    // `rankUsableQuotes` corona igual que la portada, /pizarra y /casas-de-cambio: una pizarra a
    // más del 3 % de la mediana (congelada o mal leída) sigue en la tabla pero no es "la mejor".
    // Sin esto, el 31/10/2026 esta página daba como mejor lugar para comprar dólares una pizarra
    // quieta desde julio (39,55 contra una mediana de 41,45), y el título vivo la habría repetido.
    const localData = (result?.localData ?? {}) as Record<string, { name?: string | null }>
    return rankUsableQuotes(quotesForCurrency(rows, code.value, localData), code.value)
  }
)

// The `validate` hook 404s unknown slugs before this renders; this is a
// belt-and-suspenders fallback that keeps the SSR error-path render empty.
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Moneda no encontrada' })
}

// The trend verdict and the year percentile (`fx|<CODE>`, currency-market-trends). Only the four
// quotes the job follows have a document; for the rest no request is made. The block is written in
// Spanish only, so it shows on the Spanish locale only (not `lang`, which falls back to 'es' for
// the other 35 locales): elsewhere nothing renders and nothing is fetched.
const trendKey = computed(() =>
  locale.value === 'es' && (MARKET_TREND_FX_CODES as readonly string[]).includes(code.value)
    ? `fx|${code.value}`
    : ''
)
const trendOf = await useMarketTrends(() => (trendKey.value ? [trendKey.value] : []))
const trend = computed(() => (trendKey.value ? trendOf(trendKey.value) : null))

const quotes = computed<CurrencyQuote[]>(() => data.value ?? [])
const bestBuy = computed<CurrencyQuote | null>(() => quotes.value.find(q => q.bestBuy) ?? null)
const bestSell = computed<CurrencyQuote | null>(() => quotes.value.find(q => q.bestSell) ?? null)

// Gold-only: derive per-gram prices by karat from the best (lowest) sell quote,
// which is quoted per troy ounce of pure gold. Answers "precio del gramo de oro".
const goldGrams = computed(() =>
  code.value === 'XAU' && bestSell.value?.sell ? goldGramPrices(bestSell.value.sell) : []
)

// "Cuántos pesos son 100 reales": the /convertir amounts of this currency with today's best buy and
// sell. Only when both exist, so a row never pairs a reading with a dash.
const pesoRows = computed(() =>
  bestBuy.value?.buy && bestSell.value?.sell
    ? pesoAmountRows(code.value, bestBuy.value.buy, bestSell.value.sell)
    : []
)
const formatPesos = (value: number | null): string =>
  typeof value === 'number'
    ? value.toLocaleString('es-UY', {
        style: 'currency',
        currency: 'UYU',
        maximumFractionDigits: value >= 100 ? 0 : 2,
      })
    : '-'

// Live, data-grounded FAQ for this currency (only the four majors have grammatical
// FAQ copy in faqAnswers). Reuses the cached /api/faq route, and the transform keeps
// only this currency's items so the page payload stays small; empty for the rest.
const { data: faqData } = await useFetch<{ items: FaqItem[] }>('/api/faq', {
  query: { lang: locale },
  key: () => `cotizacion-faq-${currencySlug(code.value)}-${locale.value}`,
  default: () => ({ items: [] as FaqItem[] }),
  transform: (data: { items: FaqItem[] }) => {
    const ids = new Set(currencyFaqIds(code.value))
    return { items: (data?.items ?? []).filter(i => ids.has(i.id)) }
  },
})
const currencyFaqs = computed<FaqItem[]>(() => faqData.value?.items ?? [])

// Curated border-department pages for this currency (real / peso argentino only).
// Empty for every other currency, so the linking block hides itself.
const fronteraLinks = computed(() =>
  code.value === 'BRL' || code.value === 'ARS'
    ? fronteraRoutesForCode(code.value as FronteraCode)
    : []
)

const relatedCurrencies = computed(() =>
  listCurrencySlugs()
    .filter(slug => slug !== currencySlug(code.value))
    .map(slug => ({
      slug,
      name: currencyDisplayName(currencyFromSlug(slug) as CurrencyCode, lang.value),
    }))
)

const headers = computed(() => [
  { title: t('cotizacion.colHouse'), key: 'name', sortable: false },
  { title: t('cotizacion.colBuy'), key: 'buy', sortable: true, align: 'end' as const },
  { title: t('cotizacion.colSell'), key: 'sell', sortable: true, align: 'end' as const },
  { title: '', key: 'actions', sortable: false, align: 'end' as const },
])

const formatRate = (value: number | null): string => {
  if (typeof value !== 'number' || Number.isNaN(value)) return '-'
  // Low-unit-value currencies (guaraní, peso chileno/colombiano, etc.) need more
  // decimals than the 2 that suit the dólar/euro, otherwise rates like 0.0056
  // collapse to "0,01" and lose all meaning.
  const small = value !== 0 && Math.abs(value) < 1
  return value.toLocaleString('es-UY', {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: 2,
    maximumFractionDigits: small ? 4 : 2,
  })
}

// Canonical per locale (2026-11-30): the /en and /pt pages are whole vue-i18n translations, so
// each one is the canonical of itself, and the route is localized (utils/localizedRoutes.ts).
const canonicalUrl = computed(
  () => `https://cambio-uruguay.com${localePath(`/cotizacion/${currencySlug(code.value)}`)}`
)

// Branded OG image for the currency page.
defineOgImageComponent('Cambio', {
  title: () => t('cotizacion.ogTitle', { currency: currencyName.value, prep: prep.value }),
  subtitle: () => t('cotizacion.ogSubtitle', { currency: currencyName.value, prep: prep.value }),
  tag: 'COTIZACIÓN',
  locale: locale.value as 'es' | 'en' | 'pt',
})

// SEO meta, con la cifra del día (utils/liveRateSeo.ts): "Real hoy en Uruguay: se vende desde
// $8,20" contesta "precio del real hoy" en el propio SERP; el genérico no. Sin lectura, el de
// siempre. La venta y la compra son las de las filas que la tabla marca como mejores (no un
// mínimo propio: así una cotización condicionada que la tabla no premia tampoco llega al título).
const liveRates = computed(() => ({
  sell: bestSell.value?.sell ?? null,
  buy: bestBuy.value?.buy ?? null,
  count: bestOf(quotes.value).count,
}))
const metaTitle = computed(() => {
  const fallback = t('cotizacion.metaTitle', { currency: currencyName.value, prep: prep.value })
  if (code.value === 'XAU') {
    const g18 = goldGrams.value.find(g => g.karat === 18)
    if (!g18) return fallback
    const gram = seoRate(g18.pricePerGram, locale.value, 0)
    return pickTitle(
      [t('cotizacion.metaTitleGold', { gram }), t('cotizacion.metaTitleGoldShort', { gram })],
      fallback
    )
  }
  const sell = liveRates.value.sell
  if (sell === null) return fallback
  const args = { currency: currencyName.value, sell: seoRate(sell, locale.value) }
  return pickTitle(
    [t('cotizacion.metaTitleLive', args), t('cotizacion.metaTitleLiveShort', args)],
    fallback
  )
})
const metaDescription = computed(() => {
  const fallback = t('cotizacion.metaDescription', {
    currency: currencyName.value,
    prep: prep.value,
  })
  const { sell, buy, count } = liveRates.value
  if (code.value === 'XAU') {
    const g18 = goldGrams.value.find(g => g.karat === 18)
    const g24 = goldGrams.value.find(g => g.karat === 24)
    if (!g18 || !g24 || sell === null) return fallback
    return pickDescription(
      t('cotizacion.metaDescriptionGold', {
        gram18: seoRate(g18.pricePerGram, locale.value, 0),
        gram24: seoRate(g24.pricePerGram, locale.value, 0),
        sell: seoRate(sell, locale.value, 0),
      }),
      fallback
    )
  }
  // Con una sola casa, "desde" y "hasta" mienten y "1 casas" se lee mal: el genérico.
  if (sell === null || buy === null || count < 2) return fallback
  return pickDescription(
    t('cotizacion.metaDescriptionLive', {
      currency: currencyName.value,
      sell: seoRate(sell, locale.value),
      buy: seoRate(buy, locale.value),
      count,
    }),
    fallback
  )
})

useSeoMeta({
  title: () => metaTitle.value,
  description: () => metaDescription.value,
  ogTitle: () => metaTitle.value,
  ogDescription: () => metaDescription.value,
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => metaTitle.value,
  twitterDescription: () => metaDescription.value,
})

// The instant the server rendered the rates, reused by the browser from the payload. With
// `new Date()` here the block read one time on the server and another after hydration, unhead
// could not match the server's <script> and appended a second one: two WebPage and two FAQPage
// nodes for one URL in the page Google renders (measured 2026-11-09). The `key` reconciles any
// future difference in place. Tripwire: tests/unit/headHydrationParity.test.ts.
const renderedAt = useState('cotizacion-rendered-at', () => new Date().toISOString())

// ExchangeRateSpecification + BreadcrumbList JSON-LD for rich results.
useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      key: 'cotizacion-jsonld',
      type: 'application/ld+json',
      innerHTML: computed(() =>
        JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              '@id': `${canonicalUrl.value}#webpage`,
              url: canonicalUrl.value,
              name: t('cotizacion.metaTitle', { currency: currencyName.value, prep: prep.value }),
              inLanguage: locale.value,
              dateModified: renderedAt.value,
              isPartOf: { '@id': 'https://cambio-uruguay.com/#website' },
              speakable: {
                '@type': 'SpeakableSpecification',
                cssSelector: ['.cotizacion-intro', '.cotizacion-context'],
              },
            },
            {
              '@type': 'ExchangeRateSpecification',
              currency: code.value,
              currentExchangeRate: {
                '@type': 'UnitPriceSpecification',
                priceCurrency: 'UYU',
                ...(bestSell.value?.sell ? { price: bestSell.value.sell } : {}),
              },
            },
            ...(currencyFaqs.value.length
              ? [
                  {
                    '@type': 'FAQPage',
                    mainEntity: currencyFaqs.value.map(f => ({
                      '@type': 'Question',
                      name: f.question,
                      acceptedAnswer: { '@type': 'Answer', text: f.answer },
                    })),
                  },
                ]
              : []),
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Cambio Uruguay',
                  item: 'https://cambio-uruguay.com',
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: t('cotizacion.h1', { currency: currencyName.value, prep: prep.value }),
                  item: canonicalUrl.value,
                },
              ],
            },
          ],
        })
      ),
    },
  ],
})
</script>

<style scoped>
.bg-gradient-cotizacion {
  background: var(--cu-band-fill);
}

.cotizacion-intro {
  max-width: 760px;
  line-height: 1.6;
}

.cotizacion-context {
  max-width: 820px;
  line-height: 1.7;
}
</style>
