<template>
  <!-- `data` is null only for an unknown origin, where setup throws a 404. Gating
       the whole page on it keeps that error-path SSR render empty (and crash-free)
       so the thrown 404 status is what the response carries. -->
  <VContainer v-if="data" class="pb-8">
    <!-- Header -->
    <v-row>
      <v-col cols="12">
        <v-card variant="elevated" class="overflow-hidden" elevation="8">
          <div class="bg-gradient-casa pa-6 on-dark">
            <div class="d-flex align-center ga-4">
              <v-avatar size="56" class="d-none d-md-flex flex-shrink-0 bg-white">
                <v-icon size="32" color="primary">mdi-bank</v-icon>
              </v-avatar>
              <div class="flex-grow-1">
                <ShareButtons corner :text="headingCasa" />
                <h1 class="cu-page-title text-white mb-2">
                  {{ headingCasa }}
                </h1>
                <p class="text-body-1 text-grey-lighten-2 mb-0 casa-intro">
                  {{ introCasa }}
                </p>
              </div>
            </div>

            <div class="d-flex align-center flex-wrap ga-2 mt-4">
              <v-chip
                v-if="bcu"
                :href="bcu"
                target="_blank"
                rel="noopener noreferrer"
                color="white"
                variant="elevated"
                size="small"
                link
                data-testid="casa-bcu"
              >
                <v-icon start size="small">mdi-shield-check</v-icon>
                {{ $t('casaPage.bcuBadge') }}
              </v-chip>
              <v-chip
                v-if="website"
                :href="website"
                target="_blank"
                rel="noopener noreferrer"
                color="white"
                variant="outlined"
                size="small"
                link
              >
                <v-icon start size="small">mdi-web</v-icon>
                {{ $t('casaPage.website') }}
              </v-chip>
            </div>
          </div>

          <v-card-text v-if="rates.length" class="d-flex align-center flex-wrap ga-2 py-4">
            <v-chip color="primary" variant="tonal" size="small">
              <v-icon start size="small">mdi-cash-multiple</v-icon>
              {{ $t('casaPage.currencyCount', { count: rates.length }) }}
            </v-chip>
            <v-chip color="success" variant="tonal" size="small">
              <v-icon start size="small">mdi-autorenew</v-icon>
              {{ $t('casaPage.updatedAuto') }}
            </v-chip>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <nav
      v-if="data.navigationIntents.length"
      class="casa-details-nav"
      :aria-label="hubT('navigationLabel', { casa: casaName })"
      data-testid="casa-details-navigation"
    >
      <div class="d-flex flex-wrap ga-4">
        <NuxtLink
          v-for="intent in data.navigationIntents"
          :key="intent"
          :to="`/casa/${origin}/${intent}`"
          hreflang="es"
          class="casa-details-link"
          :aria-describedby="locale === 'es' ? undefined : 'casa-details-language'"
        >
          {{ hubT(intent) }}
        </NuxtLink>
      </div>
      <p
        v-if="locale !== 'es'"
        id="casa-details-language"
        class="text-body-2 text-medium-emphasis mt-1 mb-0"
      >
        {{ hubT('spanishNote') }}
      </p>
    </nav>

    <!-- Loading -->
    <LoadingState
      v-if="pending"
      variant="block"
      min-height="240px"
      :label="$t('casaPage.loading')"
    />

    <template v-else>
      <!-- Cómo se cambia en esta casa, ANTES de la tabla: el mismo bloque que la página de marca
           y la de cada moneda (utils/casaHowItWorks.ts). -->
      <v-row class="mt-2">
        <v-col cols="12">
          <CasaHowItWorks
            :origin="origin"
            :casa="casaName"
            :rows="data.howRows"
            history-anchor="cotizaciones"
            :history-label="$t('casaPage.tableTitle', { casa: casaName })"
          />
        </v-col>
      </v-row>

      <!-- Rates table -->
      <v-row id="cotizaciones" class="mt-2 casa-rates-row">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-table</v-icon>
              {{ $t('casaPage.tableTitle', { casa: casaName }) }}
            </v-card-title>

            <!-- Su pizarra no se mueve hace días: sin otra casa al lado, nadie lo notaría. -->
            <v-card-text v-if="rates.length && casaFrozen" class="pt-0 pb-3">
              <StaleRateNotice :entry="casaFrozen" />
            </v-card-text>

            <DataTableTools
              v-if="rates.length"
              :tools="false"
              :headers="headers"
              :items="rates"
              density="compact"
              data-testid="casa-rates"
            >
              <template #item.code="{ item }">
                <span class="font-weight-medium" data-testid="casa-rate-code">
                  {{ item.code }}
                </span>
                <span class="text-grey ms-2">{{ item.name }}</span>
                <StaleRateChip :entry="rowFrozen(item.code)" dense class="ms-2" />
              </template>
              <template #item.buy="{ item }">
                {{ formatRate(item.buy) }}
              </template>
              <template #item.sell="{ item }">
                {{ formatRate(item.sell) }}
              </template>
              <template #header.actions>
                <span class="d-sr-only">{{ actionsHeaderLabel(locale) }}</span>
              </template>
              <template #item.actions="{ item }">
                <div class="cu-table-actions">
                  <v-btn
                    :to="localePath(canonicalRoutePath(`/historico/${origin}/${item.code}`))"
                    color="link"
                    variant="text"
                    size="small"
                  >
                    <v-icon start size="small">mdi-chart-line</v-icon>
                    {{ $t('casaPage.viewHistory') }}
                  </v-btn>
                </div>
              </template>
            </DataTableTools>

            <!-- La página de marca de la casa, con su nombre en el ancla: es la canónica de esta
                 ficha (utils/casaBrandPage.ts). -->
            <v-card-text v-if="rates.length" class="pt-3 pb-1">
              <NuxtLink
                :to="localePath(brandPath)"
                class="casa-details-link"
                data-testid="casa-brand-link"
              >
                {{ $t('historical.brandLink', { origin: casaName }) }}
              </NuxtLink>
            </v-card-text>

            <!-- No rates -->
            <v-card-text v-else class="text-center pa-8" data-testid="casa-empty">
              <v-icon size="64" color="grey-lighten-1" class="mb-4">mdi-cash-remove</v-icon>
              <h2 class="cu-block-title mb-2">{{ $t('casaPage.emptyTitle') }}</h2>
              <p class="text-body-2 text-grey">
                {{ $t('casaPage.emptyText', { casa: casaName }) }}
              </p>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Departments where the casa operates -->
      <v-row v-if="departments.length" class="mt-2">
        <v-col cols="12">
          <v-card variant="elevated">
            <v-card-title class="d-flex align-center py-3 text-wrap">
              <v-icon start>mdi-map-marker-multiple</v-icon>
              {{ $t('casaPage.departmentsTitle', { casa: casaName }) }}
            </v-card-title>
            <v-card-text>
              <v-btn
                :to="localePath(`/sucursales/${origin}`)"
                color="primary"
                variant="tonal"
                size="small"
                class="mb-3"
              >
                <v-icon start size="small">mdi-map-marker</v-icon>
                {{ $t('casaPage.viewBranches') }}
              </v-btn>
              <div class="d-flex flex-wrap ga-2">
                <v-chip
                  v-for="dept in departments"
                  :key="dept.slug"
                  :to="localePath(`/dolar/${dept.slug}`)"
                  color="secondary"
                  variant="tonal"
                  size="small"
                  link
                >
                  <v-icon start size="small">mdi-map-marker</v-icon>
                  {{ dept.title }}
                </v-chip>
              </div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <!-- Récords del dólar de esta casa: hechos que ningún competidor de una sola cotización
           publica, y contenido distinto en cada URL. -->
      <v-row v-if="records" class="mt-2">
        <v-col cols="12">
          <v-card variant="flat" class="cu-panel pa-5 pa-md-6">
            <h2 class="cu-block-title mb-1">
              {{ $t('casaPage.recordsTitle', { casa: casaName }) }}
            </h2>
            <p class="text-body-2 text-medium-emphasis mb-4">
              {{ $t('casaPage.recordsSubtitle') }}
            </p>
            <dl class="cu-records mb-0">
              <div class="cu-record">
                <dt>{{ $t('records.max') }}</dt>
                <dd>
                  {{ formatRate(records.max.value) }}
                  <span class="text-medium-emphasis">· {{ formatDay(records.max.date) }}</span>
                </dd>
              </div>
              <div class="cu-record">
                <dt>{{ $t('records.min') }}</dt>
                <dd>
                  {{ formatRate(records.min.value) }}
                  <span class="text-medium-emphasis">· {{ formatDay(records.min.date) }}</span>
                </dd>
              </div>
              <div v-if="records.biggest" class="cu-record">
                <dt>{{ $t('records.biggestMove') }}</dt>
                <dd>
                  {{ records.biggest.pct.toFixed(2) }} %
                  <span class="text-medium-emphasis">· {{ formatDay(records.biggest.date) }}</span>
                </dd>
              </div>
              <div v-if="records.daysSinceHigh !== null" class="cu-record">
                <dt>{{ $t('records.daysSinceHigh') }}</dt>
                <dd>{{ $t('records.days', { days: records.daysSinceHigh }) }}</dd>
              </div>
            </dl>
            <p v-if="streakSentence" class="text-body-2 text-medium-emphasis mt-3 mb-0">
              {{ streakSentence }}
            </p>
          </v-card>
        </v-col>
      </v-row>

      <!-- Espejo de otra pizarra. El hecho va en la ficha y no sólo en el leaf de moneda: alguien
           que compara y ve cuatro casas con el mismo precio no está viendo un empate de mercado,
           está viendo una pizarra repetida. -->
      <v-row v-if="mirror" class="mt-2">
        <v-col cols="12">
          <VAlert type="info" variant="tonal" density="comfortable">
            <div class="font-weight-medium mb-1">
              {{ $t('mirror.title', { source: mirror.sourceName }) }}
            </div>
            <p class="mb-2 text-body-2">
              {{ $t('mirror.body', { casa: casaName, source: mirror.sourceName }) }}
            </p>
            <VBtn
              :to="localePath(mirrorSourcePath(mirror))"
              size="small"
              variant="tonal"
              density="comfortable"
            >
              {{ $t('mirror.cta', { source: mirror.sourceName }) }}
            </VBtn>
          </VAlert>
        </v-col>
      </v-row>

      <!-- SEO copy + comparator CTA -->
      <v-row class="mt-2">
        <v-col cols="12">
          <v-card class="cu-callout pa-6 text-center" variant="flat">
            <h2 class="cu-block-title mb-2 text-white">
              {{ $t('casaPage.ctaTitle', { casa: casaName }) }}
            </h2>
            <p class="text-body-2 text-grey-lighten-1 mb-4">
              {{ $t('casaPage.ctaText') }}
            </p>
            <div class="d-flex justify-center flex-wrap ga-2 cu-actions">
              <v-btn :to="localePath('/comparar')" color="primary" variant="elevated">
                <v-icon start>mdi-compare-horizontal</v-icon>
                {{ $t('casaPage.ctaButton') }}
              </v-btn>
              <v-btn :to="localePath('/cotizacion/dolar')" color="secondary" variant="tonal">
                <v-icon start>mdi-cash-multiple</v-icon>
                {{ $t('casaPage.ctaDolar') }}
              </v-btn>
              <v-btn :to="localePath('/casas-de-cambio')" color="secondary" variant="tonal">
                <v-icon start>mdi-bank</v-icon>
                {{ $t('casaPage.ctaDirectorio') }}
              </v-btn>
            </div>
          </v-card>
        </v-col>
      </v-row>

      <CasaOwnerCta :casa="casaName" :origin="origin" />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { useSeoMeta } from '#imports'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ExchangeRate } from '~/types/api'
import { slugifyDepartment, type LocalDataMap } from '~/utils/departments'
import { rentalPlaceTitleCase } from '~/utils/rentalDisplayPlace'
import { ratesForOrigin, type CasaRate } from '~/utils/currencyPages'
import { pickOriginRate } from '~/utils/rateSource'
import { mirrorOf, mirrorSourcePath } from '~/utils/rateMirrors'
import { casaHubPath } from '~/utils/casaBrandPage'
import { casaFrozenNotice, frozenForCode } from '~/utils/frozenQuotes'
import type { HowItWorksRow } from '~/utils/casaHowItWorks'
import { hreflangLinksFor } from '~/utils/historyCanonical'
import { computePageRecords } from '~/utils/rateStats'
import type { BranchPage } from '~/utils/branches'
import { intentsFor } from '~/utils/casaIntents'
import { actionsHeaderLabel } from '~/utils/a11yLabels'
import { casaHubMessages } from '~/utils/casaHubMessages'
// `formatBareRate` va aliaseado: esta página ya tiene un `formatRate` local que arma la moneda
// entera ("$ 39,00"), y la meta description quiere el número pelado porque el "$" es parte de
// la oración.
import { formatRate as formatBareRate, selectTypeRows } from '~/utils/rateAnswer'

const MAX_DEPARTMENTS = 8

// Validate the origin against the live localData keys BEFORE rendering. Running in
// the route guard yields a real 404 status (on SSR and client navigation) and,
// unlike throwing inside setup, never partially renders this component. The
// callback is self-contained (definePageMeta is a compiler macro), so it fetches
// localData directly rather than via the composable.
definePageMeta({
  validate: async route => {
    const config = useRuntimeConfig()
    const baseURL = import.meta.server ? config.apiBaseServer : config.public.apiBase
    try {
      const localData = await $fetch<LocalDataMap>('/localData', {
        baseURL,
        timeout: 2500,
        retry: 0,
      })
      if (
        !localData ||
        typeof localData !== 'object' ||
        Array.isArray(localData) ||
        'error' in localData ||
        Object.keys(localData).length === 0
      )
        return true
      return String(route.params.origin ?? '') in localData
    } catch {
      // API unreachable: can't safely 404, so let the page render and degrade.
      return true
    }
  },
})

const { t, locale } = useI18n()
const { t: hubT } = useI18n({ useScope: 'local', messages: casaHubMessages })
const localePath = useLocalePath()
const route = useRoute()
const { getProcessedExchangeData } = useApiService()

const origin = computed(() => String(route.params.origin ?? ''))

/** Las casas que replican la pizarra de otra: ver `utils/rateMirrors.ts`. */
const mirror = computed(() => mirrorOf(origin.value))

// A department where this casa has branches, with slug + display title.
interface CasaDepartment {
  slug: string
  title: string
}

type CasaNavigationIntent = 'horarios' | 'telefono' | 'opiniones'

interface CasaNavigationDirectory {
  branches: BranchPage[]
  casas: Record<string, { bcu?: string }>
  quotesUsd?: string[]
}

// Shape resolved by the SSR fetch. `null` marks an unknown origin (the `validate`
// hook normally rejects those first; this is the fallback signal).
interface CasaPageData {
  name: string
  website: string
  bcu: string
  rates: CasaRate[]
  departments: CasaDepartment[]
  /** This casa's own USD quote, or null when it publishes none (e.g. BCU). */
  usdToday: { buy: number; sell: number } | null
  /** Only available destination slugs cross into the hydration payload. */
  navigationIntents: CasaNavigationIntent[]
  /**
   * The casa's own dollar rows WITH their rate type, for the "Cómo cambiar" block. `rates` keeps
   * one row per currency and drops the type, and the type is what says how a price is taken
   * (counter, eBROU, transfer). Four scalars per row, a handful of rows.
   */
  howRows: HowItWorksRow[]
  /** Faltó una de las dos lecturas: la página sirve igual, pero no se guarda en el borde. */
  incomplete: boolean
}

// SSR fetch: localData (for the casa's name/website/bcu/departments) + today's
// quotes (for this casa's currency rates). Keyed by origin so each casa page is
// cached independently.
const {
  data,
  pending,
  error: readError,
} = await useAsyncData<CasaPageData | null>(
  () => `casa-${origin.value}`,
  async () => {
    const casaOrigin = origin.value
    const [result, directory] = await Promise.all([
      getProcessedExchangeData(''),
      $fetch<CasaNavigationDirectory>('/api/branches', { timeout: 3000, retry: 0 }).catch(
        () => null
      ),
    ])
    const localData = (result?.localData ?? {}) as LocalDataMap
    const rows = (result?.exchangeData ?? []) as ExchangeRate[]

    const entry = localData[casaOrigin]
    if (!entry) {
      if (!result?.error) return null
      throw createError({ statusCode: 503, statusMessage: 'Servicio no disponible' })
    }

    const ownBranches = (directory?.branches ?? []).filter(branch => branch.origin === casaOrigin)
    // Match the destination's directory requirement. Missing enrichment must
    // remove these links without taking the casa's exchange rates down with it.
    const navigationIntents =
      casaOrigin !== 'bcu' && directory?.casas?.[casaOrigin]
        ? intentsFor({
            branches: ownBranches,
            quotesUsd: (directory.quotesUsd ?? []).includes(casaOrigin),
            hasBcu: Boolean(directory.casas[casaOrigin]?.bcu),
            hasRating: false,
          }).filter(
            (intent): intent is CasaNavigationIntent =>
              intent === 'horarios' || intent === 'telefono' || intent === 'opiniones'
          )
        : []

    const departments: CasaDepartment[] = (entry.departments ?? [])
      .filter(dep => dep && dep.trim())
      .slice(0, MAX_DEPARTMENTS)
      .map(dep => ({ slug: slugifyDepartment(dep), title: rentalPlaceTitleCase(dep) }))

    // This casa's own USD quote, resolved server-side so the SERP snippet leads
    // with the number the "cambio {casa}" query is really asking for. Only the
    // two scalars cross into the hydration payload, not the market array.
    const usd = pickOriginRate(rows, casaOrigin)

    return {
      name: entry.name && entry.name.trim() ? entry.name : casaOrigin,
      website: entry.website ?? '',
      bcu: entry.bcu ?? '',
      rates: ratesForOrigin(rows, casaOrigin),
      departments,
      usdToday: usd ? { buy: usd.buy, sell: usd.sell } : null,
      navigationIntents,
      howRows: rows
        .filter(row => row.origin === casaOrigin && row.code === 'USD')
        .map(row => ({ code: row.code, type: row.type, buy: row.buy, sell: row.sell })),
      incomplete: Boolean(result?.error) || !directory,
    }
  }
)

// Una lectura que falló es un 503: un 404 le dice a Google que saque la página.
if (readError.value) {
  usePageUnavailable(true)
  throw createError({ statusCode: 503, statusMessage: 'Servicio no disponible', fatal: true })
}

usePageUnavailable(Boolean(data.value?.incomplete), { keepStatus: true })

// The `validate` hook 404s unknown origins before this renders; belt-and-suspenders
// fallback that keeps the SSR error-path render empty.
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Casa de cambio no encontrada' })
}

// Récords del dólar de ESTA casa, sobre 12 meses. Es el bloque que el plan de crecimiento
// orgánico llama «el patrón del moat»: hechos que ningún competidor de una sola cotización puede
// publicar, y texto distinto en cada URL, que es lo que les faltaba a las plantillas casi
// idénticas que Google dejó sin indexar.
//
// Tres decisiones deliberadas:
//   - `lazy: true`: el hub ya renderiza nombre, sucursales y tabla de cotizaciones con su propio
//     fetch bloqueante. Los récords son enriquecimiento: no valen retrasar el TTFB de la página.
//   - Se salta en los espejos de BROU: sus récords SON los de BROU y publicarlos duplica cuatro
//     URLs. Ver `utils/rateMirrors.ts`.
//   - Si el endpoint falla, `records` queda en null y el bloque no se renderiza. Una casa sin
//     serie es un caso normal (recién agregada, scraper caído), no un error de la página.
const { getEvolutionData } = useApiService()

// La reducción va en el `transform`, no en un computed aparte, y es la diferencia entre serializar
// cuatro escalares o un año entero de serie. `transform` corre ANTES de que Nuxt escriba el
// payload, así que lo que viaja en __NUXT_DATA__ es lo que devuelve.
//
// Medido el 2026-09-03 en /casa/brou: la página pesa 332.818 b y su bloque __NUXT_DATA__ 73.740,
// de los cuales 65.981 —el 89 %— eran las 732 filas de `evolution`, cada una con date, buy, sell,
// origin, code, type y name. La página no dibuja ningún gráfico: toda esa serie se reducía a
// máximo, mínimo, mayor salto y días desde el máximo. Son 110 URLs con datos en Search Console.
const { data: records } = await useAsyncData(
  () => `casa-records-${origin.value}`,
  async () => {
    if (mirror.value) return null
    const res = await getEvolutionData(origin.value, 'USD', undefined, 12)
    return res.error ? null : res.data
  },
  {
    lazy: true,
    watch: [origin],
    transform: (raw: unknown) => {
      const rows = (raw as { evolution?: { date: string; sell: number; type?: string }[] } | null)
        ?.evolution
      if (!rows?.length) return null
      // Sin filtrar por tipo, la serie mezcla billete, cable e interbancario del mismo día y el
      // "máximo" sale de comparar cosas distintas. `selectTypeRows` se queda con un solo tipo.
      const typed = selectTypeRows(rows, undefined)
      return computePageRecords(
        typed
          .map(r => ({ date: r.date, value: r.sell }))
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      )
    },
  }
)

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('es-UY', {
    timeZone: 'America/Montevideo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

const streakSentence = computed(() => {
  const r = records.value
  if (!r || r.streak.direction === 'flat' || r.streak.days < 1) return ''
  return t(r.streak.direction === 'up' ? 'records.streakUp' : 'records.streakDown', {
    days: r.streak.days,
  })
})

const casaName = computed(() => data.value?.name ?? '')
const website = computed(() => data.value?.website ?? '')
const bcu = computed(() => data.value?.bcu ?? '')
const rates = computed<CasaRate[]>(() => data.value?.rates ?? [])
const headingCasa = computed(() =>
  rates.value.length ? t('casaPage.h1', { casa: casaName.value }) : casaName.value
)
const titleCasa = computed(() =>
  rates.value.length ? t('casaPage.metaTitle', { casa: casaName.value }) : casaName.value
)
const introCasa = computed(() =>
  t(rates.value.length ? 'casaPage.intro' : 'casaPage.emptyText', { casa: casaName.value })
)

// Pizarras que llevan días con el mismo precio (`/api/frozen-quotes`): aviso arriba y marca por moneda.
const { frozenEntries } = useFrozenQuotes()
const casaFrozen = computed(() => casaFrozenNotice(frozenEntries.value, origin.value))
const rowFrozen = (code: string) => frozenForCode(frozenEntries.value, origin.value, code)
const departments = computed<CasaDepartment[]>(() => data.value?.departments ?? [])

const headers = computed(() => [
  { title: t('casaPage.colCurrency'), key: 'code', sortable: false },
  { title: t('casaPage.colBuy'), key: 'buy', sortable: true, align: 'end' as const },
  { title: t('casaPage.colSell'), key: 'sell', sortable: true, align: 'end' as const },
  { title: '', key: 'actions', sortable: false, align: 'end' as const },
])

const formatRate = (value: number | null): string => {
  if (typeof value !== 'number' || Number.isNaN(value)) return '-'
  return value.toLocaleString('es-UY', {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

// La canónica de la ficha es la página de MARCA de la casa (utils/casaBrandPage.ts). Las dos
// muestran la misma pizarra de hoy, moneda por moneda, y Google ya había elegido la otra para la
// consulta del nombre: 90 días al 17/10/2026, consultas de marca sola, /historico/<casa> 28.090
// impresiones y 184 clics en posición 6,8 contra 8.723 y 33 en posición 8,5 de esta ficha. Repartir
// la marca entre dos URLs con la misma tabla es lo que la dejaba en la quinta posición. La ficha
// sigue sirviendo a quien llega desde la portada o la comparativa; sólo cede la señal.
//
// Sin cotizaciones hoy se queda canónica de sí misma: la página de marca responde 404 cuando el
// tablero no trae ninguna fila de la casa. Cada idioma apunta a su propio espejo (`localePath`), que
// es lo que ya hacen /historico y /sucursales; antes la canónica era SIEMPRE la versión en español.
const brandPath = computed(() => casaHubPath(origin.value, rates.value.length > 0))
const yieldsToBrandPage = computed(() => brandPath.value !== `/casa/${origin.value}`)
const canonicalUrl = computed(() => `https://cambio-uruguay.com${localePath(brandPath.value)}`)

// Una canónica hacia otra URL no alcanza: el layout emite los siete `hreflang` para la URL
// VISITADA, y Google ignora el hreflang de una página no canónica — la contradicción le resta al
// grupo entero. Mismo arreglo que las variantes plegadas de /historico/<casa>/<moneda>/<tipo>
// (`foldedAlternates`): los mismos `id` del layout, re-apuntados al grupo de la página de marca.
const brandAlternates = computed(() =>
  yieldsToBrandPage.value
    ? hreflangLinksFor(code => `https://cambio-uruguay.com${localePath(brandPath.value, code)}`)
    : []
)

// Branded OG image for the casa page.
defineOgImageComponent('Cambio', {
  title: () => casaName.value,
  subtitle: () => t(rates.value.length ? 'casaPage.ogSubtitle' : 'casaPage.emptyTitle'),
  locale: locale.value as 'es' | 'en' | 'pt',
  tag: 'CASA',
})

// The snippet leads with the casa's own dollar rate (the ficha yields the brand query to the brand
// page through its canonical, but keeps a useful description for the reader). Falls back to the generic
// sentence for the origins that publish no USD quote (BCU quotes UI/UR/UP only)
// rather than borrowing another casa's number.
const seoDescription = computed(() => {
  if (!rates.value.length) return t('casaPage.emptyText', { casa: casaName.value })
  const usd = data.value?.usdToday
  if (!usd) return t('casaPage.metaDescription', { casa: casaName.value })
  return t('casaPage.metaDescriptionLive', {
    casa: casaName.value,
    buy: formatBareRate(usd.buy),
    sell: formatBareRate(usd.sell),
  })
})

// SEO meta.
useSeoMeta({
  title: () => titleCasa.value,
  description: () => seoDescription.value,
  ogTitle: () => titleCasa.value,
  ogDescription: () => seoDescription.value,
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => titleCasa.value,
  twitterDescription: () => seoDescription.value,
})

// La canónica y, cuando la ficha cede a la página de marca, los `hreflang` re-apuntados.
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }, ...brandAlternates.value],
}))

// FinancialService + BreadcrumbList JSON-LD for rich results. La entidad vive en la canónica
// (`canonicalUrl`), o sea en la página de marca cuando la ficha le cede la señal.
useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() =>
        JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'FinancialService',
              // `url` es la CANÓNICA de esta página y el sitio de la casa va en `sameAs`. Antes
              // `url` apuntaba al dominio de la casa (gales.com.uy, aeromar.com.uy...), que le dice
              // al consumidor que la entidad descrita acá vive en otro lado — justo lo contrario de
              // lo que una página que compara casas quiere afirmar. `sameAs` es el campo que existe
              // para decir "esta entidad también está allá" sin ceder la referencia.
              '@id': `${canonicalUrl.value}#casa`,
              name: casaName.value,
              url: canonicalUrl.value,
              ...(website.value ? { sameAs: [website.value] } : {}),
              areaServed: { '@type': 'Country', name: 'Uruguay' },
              ...(departments.value.length
                ? {
                    address: departments.value.map(dep => ({
                      '@type': 'PostalAddress',
                      addressRegion: dep.title,
                      addressCountry: 'UY',
                    })),
                  }
                : {}),
            },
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
                  name: headingCasa.value,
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
.bg-gradient-casa {
  background: linear-gradient(135deg, #2f81f7 0%, #6a3df7 100%);
}

.casa-intro {
  line-height: 1.6;
}

.casa-details-nav {
  margin-block: 0.5rem 1rem;
}

/* Destino del salto del bloque «Cómo cambiar»: queda debajo de la barra fija. */
.casa-rates-row {
  scroll-margin-top: 80px;
}

.casa-details-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  max-width: 100%;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: var(--cu-link-line);
  border-radius: 4px;
}

.casa-details-link:hover {
  text-decoration-thickness: 2px;
}

.cu-records {
  display: grid;
  gap: 0.75rem 1.5rem;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  margin: 0;
}
.cu-record dt {
  font-size: 0.75rem;
  letter-spacing: 0.02em;
  opacity: 0.75;
  text-transform: uppercase;
}
.cu-record dd {
  font-size: var(--cu-font-lead);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  margin: 0;
}
</style>
