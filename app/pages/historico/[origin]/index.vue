<template>
  <VContainer fluid>
    <v-row>
      <v-col cols="12">
        <!-- Breadcrumb navigation -->
        <v-breadcrumbs class="pa-0 mb-4">
          <v-breadcrumbs-item>
            <NuxtLink :to="localePath('/historico')" class="text-decoration-none">
              <v-icon size="small" class="mr-1">mdi-chart-line</v-icon>
              Histórico
            </NuxtLink>
          </v-breadcrumbs-item>
          <v-breadcrumbs-divider>
            <v-icon>mdi-chevron-right</v-icon>
          </v-breadcrumbs-divider>
          <v-breadcrumbs-item class="font-weight-bold">
            {{ formatOriginName(route.params.origin as string) }}
          </v-breadcrumbs-item>
        </v-breadcrumbs>

        <v-card variant="elevated">
          <v-card-title class="d-flex align-center flex-wrap ga-3 py-4">
            <v-icon class="mr-2" color="primary">mdi-bank</v-icon>
            <!-- Encabezado real, no un span: esta plantilla servía 72.951 impresiones sin
                 ningún encabezado de nivel 1 en el HTML (medido 2026-09-02 sobre
                 /historico/itau y /historico/prex). La variante de tres segmentos
                 (/historico/brou/usd) sí lo tenía; ésta se había quedado atrás. `ma-0` mantiene
                 el layout exacto: el margen por defecto rompería el flex del v-card-title. -->
            <!-- Ésta es la página de MARCA de la casa (utils/casaBrandPage.ts): la que Google ya
                 elige para «cambio principal» o «cotización brou». El encabezado lo dice igual
                 que el título, y en el idioma de la página: antes era un literal en castellano
                 también en /en y /pt. -->
            <!-- `text-wrap` siempre, no sólo en el BCU: v-card-title es `nowrap` + `ellipsis`
                 y en 390 px el nombre de cualquier casa larga se cortaba a mitad de palabra. -->
            <h1 class="cu-page-title ma-0 text-wrap">
              {{
                isBcu ? bcuText.hubHeading : $t('historical.originHeading', { origin: originName })
              }}
            </h1>
            <v-spacer class="d-none d-sm-block" />
            <ClientOnly v-if="!isBcu">
              <Updated />
            </ClientOnly>
            <ShareButtons compact variant="tonal" color="link" />
          </v-card-title>

          <v-card-text v-if="isBcu" class="pt-0 pb-2">
            <p class="mb-3">{{ bcuText.hubIntro }}</p>
            <div class="d-flex flex-wrap ga-3">
              <NuxtLink :to="localePath('/historico/bcu/usd')">{{ bcuText.archiveLink }}</NuxtLink>
              <NuxtLink :to="localePath('/cotizacion-del-bcu')">{{
                bcuText.methodologyLink
              }}</NuxtLink>
              <a :href="BCU_HISTORY_SOURCE" target="_blank" rel="noopener noreferrer">{{
                bcuText.source
              }}</a>
            </div>
            <p class="text-body-2 text-medium-emphasis mt-3 mb-0">{{ bcuText.tableNote }}</p>
            <p
              v-if="items.some(item => item.origin === 'bcu' && !hasSingleBcuReference([item]))"
              class="text-body-2 mt-2 mb-0"
            >
              {{ bcuText.dualNote }}
            </p>
          </v-card-text>
          <!-- Antes, un único «Ver todo sobre X: cotización de hoy, sucursales y opiniones» hacia
               /casa/<casa>: la página de marca le cedía la marca a otra URL con la misma tabla.
               Ahora cada enlace nombra su intención — las sucursales y la ficha de la casa — y la
               marca se queda acá. -->
          <v-card-text v-else class="pt-0 pb-2">
            <nav
              class="brand-page-links d-flex flex-wrap"
              :aria-label="$t('historical.originHeading', { origin: originName })"
              data-testid="brand-page-links"
            >
              <NuxtLink
                :to="localePath(`/sucursales/${route.params.origin}`)"
                class="casa-hub-link cu-link d-inline-flex align-center ga-1"
              >
                <v-icon size="small">mdi-map-marker-multiple</v-icon>
                {{ $t('historical.branchesLink', { origin: originName }) }}
              </NuxtLink>
              <NuxtLink
                :to="localePath(`/casa/${route.params.origin}`)"
                class="casa-hub-link cu-link d-inline-flex align-center ga-1"
              >
                <v-icon size="small">mdi-bank-outline</v-icon>
                {{ $t('historical.fichaLink', { origin: originName }) }}
              </NuxtLink>
            </nav>
          </v-card-text>
        </v-card>

        <!-- Cómo se cambia en esta casa, ANTES de la tabla: qué clase de entidad es, a qué precio
             opera hoy el dólar, cómo se toma ese precio y qué cuesta alrededor. Quien llega con el
             nombre de la casa pregunta eso antes que el resto de las monedas. El BCU no es una casa
             donde se cambie y el componente no se dibuja ahí. -->
        <CasaHowItWorks
          v-if="!isBcu"
          class="mt-4"
          :origin="String(route.params.origin)"
          :casa="originName"
          :rows="items"
          history-anchor="cotizaciones"
          :history-label="$t('historical.currentQuotes')"
        />

        <!-- La tabla de todas las monedas: cada una enlaza a su histórico. Es el destino del
             salto del bloque de arriba. -->
        <v-card id="cotizaciones" variant="elevated" class="brand-quotes mt-4">
          <v-card-title v-if="!isBcu" class="py-4">
            <h2 class="cu-block-title brand-quotes__title text-wrap">
              {{ $t('historical.currentQuotes') }}
            </h2>
          </v-card-title>
          <!-- Filtros -->
          <v-card-text>
            <v-row>
              <v-col cols="12" md="4">
                <v-select
                  v-model="selectedCurrency"
                  :items="currencyOptions"
                  :label="$t('monedaLabel')"
                  clearable
                  prepend-inner-icon="mdi-currency-usd"
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
              <v-col cols="12" md="4">
                <v-select
                  v-model="selectedType"
                  :items="typeOptions"
                  :label="$t('tipoLabel')"
                  clearable
                  prepend-inner-icon="mdi-tag"
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
              <v-col cols="12" md="4">
                <v-text-field
                  v-model="search"
                  :label="$t('buscarLabel')"
                  prepend-inner-icon="mdi-magnify"
                  clearable
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
            </v-row>
          </v-card-text>
          <!-- Tabla de datos -->
          <VDataTable
            density="default"
            :headers="headers"
            :items="filteredItems"
            :search="search"
            :mobile="smAndDown"
            :loading="loading"
            :items-per-page="20"
            :items-per-page-options="[
              { value: 10, title: '10' },
              { value: 20, title: '20' },
              { value: 50, title: '50' },
              { value: 100, title: '100' },
              { value: -1, title: '$vuetify.dataFooter.itemsPerPageAll' },
            ]"
            class="elevation-1 brand-quotes__table"
            hover
            :sort-by="[{ key: 'code', order: 'asc' }]"
            :custom-key-sort="{ code: compareBrandTableCodes }"
            @click:row="openQuote"
          >
            <!-- Celda de Moneda con enlace -->
            <template #item.code="{ item }">
              <v-btn
                v-if="item.origin && item.code"
                :to="getLink(item)"
                variant="text"
                color="link"
                size="small"
              >
                <v-icon v-if="item.code === 'XAU'" size="20" class="mr-2">mdi-gold</v-icon>
                <v-avatar v-else size="20" class="mr-2">
                  <img :src="getCurrencyFlag(item.code)" alt="" width="20" height="20" />
                </v-avatar>
                {{ item.code }}
              </v-btn>
              <span v-else class="text-grey">N/A</span>
            </template>

            <!-- Celda de Tipo -->
            <template #item.type="{ item }">
              <v-chip
                v-if="item.type"
                size="small"
                :color="getTypeColor(item.type)"
                variant="tonal"
              >
                {{ item.type }}
              </v-chip>
              <span v-else class="text-grey">-</span>
            </template>

            <template #item.reference="{ item }">
              <span>{{ formatBcuReference(item, locale) }}</span>
            </template>
            <template #item.date="{ item }">
              <time v-if="item.date" :datetime="item.date">{{
                String(item.date).slice(0, 10)
              }}</time>
              <span v-else>—</span>
            </template>

            <!-- Celda de Compra -->
            <template #item.buy="{ item }">
              <div class="text-right">
                <span v-if="item.buy" class="font-weight-bold text-success">
                  $&nbsp;{{ formatNumber(item.buy) }}
                </span>
                <span v-else class="text-medium-emphasis">—</span>
              </div>
            </template>

            <!-- Celda de Venta -->
            <template #item.sell="{ item }">
              <div class="text-right">
                <span v-if="item.sell" class="font-weight-bold text-error">
                  $&nbsp;{{ formatNumber(item.sell) }}
                </span>
                <span v-else class="text-medium-emphasis">—</span>
              </div>
            </template>

            <!-- Celda de Spread -->
            <template #item.spread="{ item }">
              <div class="text-right">
                <v-chip
                  v-if="item.buy && item.sell"
                  size="small"
                  :color="getSpreadColor(item.spread)"
                  variant="tonal"
                >
                  {{ formatNumber(item.spread) }}&nbsp;%
                </v-chip>
                <span v-else class="text-medium-emphasis">—</span>
              </div>
            </template>

            <!-- Celda de Nombre -->
            <template #item.name="{ item }">
              <div class="text-truncate" style="max-width: 200px">
                {{ item.name || '-' }}
              </div>
            </template>

            <!-- Slot para cuando no hay datos -->
            <template #no-data>
              <div class="text-center pa-4">
                <v-icon size="64" color="grey-lighten-1">mdi-database-remove</v-icon>
                <p class="text-h6 text-grey mt-4">
                  No hay datos disponibles para
                  {{ formatOriginName(route.params.origin as string) }}
                </p>
              </div>
            </template>
          </VDataTable>
        </v-card>
      </v-col>
    </v-row>

    <CasaOwnerCta :casa="originName" :origin="String(route.params.origin ?? '')" />
  </VContainer>
</template>

<script setup lang="ts">
import { VDataTable } from 'vuetify/components'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { originHeadlineRates, pickOriginRate } from '@/utils/rateSource'
import { compareBrandTableCodes } from '@/utils/casaBrandPage'
import {
  BCU_HISTORY_SOURCE,
  bcuHistoryCopy,
  formatBcuReference,
  hasSingleBcuReference,
} from '@/utils/bcuHistory'

interface CambioItem {
  origin: string
  code: string
  type: string
  buy: number
  sell: number
  name: string
  spread: number
  date?: string
}

interface CurrencyName {
  [key: string]: string
}

interface CurrencyFlag {
  [key: string]: string
}

interface TypeColor {
  [key: string]: string
}

interface OriginNameMap {
  [key: string]: string
}

// Router and route
const router = useRouter()
const route = useRoute()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const { t, locale } = useI18n()
const isBcu = computed(() => String(route.params.origin).toLowerCase() === 'bcu')
const bcuText = computed(() => bcuHistoryCopy(locale.value))

// Initialize API service
const apiService = useApiService()

// Reactive state for filters
const search = ref('')
const selectedCurrency = ref<string | null>(null)
const selectedType = ref<string | null>(null)

// Load data using useAsyncData for SSR
const {
  data: rawData,
  pending: loading,
  error: _error,
  refresh: _refresh,
} = await useAsyncData(
  `historico-origin-${route.params.origin}`,
  async () => {
    try {
      const today = new Date().toLocaleDateString('en-CA', {
        timeZone: 'America/Montevideo',
      })
      const result = await apiService.getExchangeData(today)

      if (result.error) {
        throw createError({
          statusCode: 500,
          statusMessage: 'Error al cargar las cotizaciones',
        })
      }

      return result
    } catch {
      throw createError({
        statusCode: 500,
        statusMessage: 'Error al cargar las cotizaciones',
      })
    }
  },
  {
    default: () => [],
  }
)

// Process the data and calculate spreads
const items = computed<CambioItem[]>(() => {
  if (!rawData.value || rawData.value.error) return []

  const dataArray = Array.isArray(rawData.value) ? rawData.value : [rawData.value]

  return dataArray
    .map((item: any) => ({
      ...item,
      spread: calculateSpread(item.buy, item.sell),
    }))
    .filter((item: any) => item.origin) // Filter items without origin
})

// Last update timestamp
const _lastUpdate = computed(() => {
  return new Date().toLocaleString('es-UY', {
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
})

// SEO Configuration with dynamic origin name
const originName = computed(() => formatOriginName(route.params.origin as string))

// Headers definition
const retailHeaders = [
  {
    title: 'Moneda',
    key: 'code',
    cellProps: { class: 'cu-cell-title' },
    sortable: true,
    width: '120px',
  },
  {
    title: 'Tipo',
    key: 'type',
    sortable: true,
    width: '100px',
  },
  {
    title: 'Compra',
    key: 'buy',
    sortable: true,
    align: 'end' as const,
    width: '120px',
  },
  {
    title: 'Venta',
    key: 'sell',
    sortable: true,
    align: 'end' as const,
    width: '120px',
  },
  {
    title: 'Spread',
    key: 'spread',
    sortable: true,
    align: 'end' as const,
    width: '100px',
  },
  {
    title: 'Nombre',
    key: 'name',
    sortable: true,
    width: '200px',
  },
]
// Hay casas que no publican ni el tipo ni el nombre: una columna sólo de guiones no se dibuja.
const blankColumns = computed(() => {
  const rows = items.value.filter(item => item.origin === route.params.origin)
  return (['type', 'name'] as const).filter(key => !rows.some(row => row[key]))
})
const headers = computed(() =>
  isBcu.value
    ? [
        {
          title: t('monedaLabel'),
          key: 'code',
          sortable: true,
          cellProps: { class: 'cu-cell-title' },
        },
        { title: t('tipoLabel'), key: 'type', sortable: true },
        { title: bcuText.value.value, key: 'reference', sortable: false },
        { title: bcuText.value.recordDate, key: 'date', sortable: true },
        { title: t('nombre'), key: 'name', sortable: true },
      ]
    : retailHeaders.filter(({ key }) => !blankColumns.value.includes(key))
)

// Computed properties
const currencyOptions = computed(() => {
  const currencies = [...new Set(items.value.map(item => item.code).filter(Boolean))]
  return currencies.sort().map(currency => ({
    title: `${currency} - ${getCurrencyName(currency)}`,
    value: currency,
  }))
})

const typeOptions = computed(() => {
  const types = [...new Set(items.value.map(item => item.type).filter(Boolean))]
  return types.sort().map(type => ({
    title: type,
    value: type,
  }))
})

const filteredItems = computed(() => {
  let filtered = items.value.filter(item => item.origin === route.params.origin)

  if (selectedCurrency.value) {
    filtered = filtered.filter(item => item.code === selectedCurrency.value)
  }

  if (selectedType.value) {
    filtered = filtered.filter(item => item.type === selectedType.value)
  }

  return filtered
})

// Methods
const getLink = (item: CambioItem): string => {
  // Ver la nota en historico/index.vue: la minúscula va al construir el href.
  let link = canonicalRoutePath(`/historico/${item.origin}/${item.code}`)
  if (item.type) {
    link = canonicalRoutePath(`/historico/${item.origin}/${item.code}/${item.type}`)
  }
  // Con el idioma de la página: sin esto /en/historico/<casa> mandaba al histórico en español.
  return localePath(link)
}

/**
 * Toda la fila abre el histórico de su moneda, no sólo el código. En el teléfono cada moneda es una
 * tarjeta, y la gente toca la tarjeta o el precio (grabación del 25/12/2026): no pasaba nada. El
 * enlace del código sigue siendo el camino del teclado y del lector de pantalla.
 */
const openQuote = (event: Event, { item }: { item: CambioItem }) => {
  if (!item.origin || !item.code) return
  if ((event.target as Element | null)?.closest('a, button')) return
  if (window.getSelection()?.toString()) return
  void navigateTo(getLink(item))
}

const calculateSpread = (buy: number, sell: number): number => {
  if (!buy || !sell || buy === 0) return 0
  return Number.parseFloat((((sell - buy) / buy) * 100).toFixed(2))
}

const formatOriginName = (origin: string): string => {
  if (!origin) return 'N/A'

  const nameMap: OriginNameMap = {
    brou: 'BROU',
    bcu: 'BCU',
    itau: 'Itaú',
    prex: 'Prex',
    cambio_argentino: 'Cambio Argentino',
    cambio_federal: 'Cambio Federal',
    cambio_romantico: 'Cambio Romántico',
    cambio_maiorano: 'Cambio Maiorano',
    cambio_aguerrebere: 'Cambio Aguerrebere',
    mas_cambio: 'Más Cambio',
    cambio_pampex: 'Cambio Pampex',
    baluma_cambio: 'Baluma Cambio',
    cambio_regul: 'Cambio Regul',
    cambio_vexel: 'Cambio Vexel',
    cambio_pando: 'Cambio Pando',
    cambio_minas: 'Cambio Minas',
    aeromar: 'Aeromar',
    cambilex: 'Cambilex',
    indumex: 'Indumex',
    cambio_oriental: 'Cambio Oriental',
    cambio_openn: 'Cambio Openn',
    gales: 'Gales',
    cambio_sicurezza: 'Cambio Sicurezza',
    suizo: 'Suizo',
    cambio_ingles: 'Cambio Inglés',
    matriz: 'Matriz',
    cambio_rynder: 'Cambio Rynder',
    cambio_young: 'Cambio Young',
    cambio_misiones: 'Cambio Misiones',
    alter_cambio: 'Alter Cambio',
    cambio_3: 'Cambio 3',
    cambial: 'Cambial',
    cambio_principal: 'Cambio Principal',
    cambio_fenix: 'Cambio Fénix',
    aspen: 'Aspen',
    cambio_pernas: 'Cambio Pernas',
    varlix: 'Varlix',
    cambio_sir: 'Cambio Sir',
    cambio_obelisco: 'Cambio Obelisco',
  }

  return nameMap[origin] || origin.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}

const getCurrencyName = (code: string): string => {
  const currencyNames: CurrencyName = {
    USD: 'Dólar Estadounidense',
    EUR: 'Euro',
    BRL: 'Real Brasileño',
    ARS: 'Peso Argentino',
    XAU: 'Oro',
    CHF: 'Franco Suizo',
    GBP: 'Libra Esterlina',
    PYG: 'Guaraní',
    UR: 'Unidad Reajustable',
    UP: 'Unidad Previsional',
    UI: 'Unidad Indexada',
  }
  return currencyNames[code] || code
}

const getCurrencyFlag = (code: string): string => {
  const flags: CurrencyFlag = {
    USD: 'https://flagcdn.com/w20/us.png',
    EUR: 'https://flagcdn.com/w20/eu.png',
    BRL: 'https://flagcdn.com/w20/br.png',
    ARS: 'https://flagcdn.com/w20/ar.png',
    CHF: 'https://flagcdn.com/w20/ch.png',
    GBP: 'https://flagcdn.com/w20/gb.png',
    PYG: 'https://flagcdn.com/w20/py.png',
    AUD: 'https://flagcdn.com/w20/au.png',
    CAD: 'https://flagcdn.com/w20/ca.png',
    CLP: 'https://flagcdn.com/w20/cl.png',
    COP: 'https://flagcdn.com/w20/co.png',
    JPY: 'https://flagcdn.com/w20/jp.png',
    PEN: 'https://flagcdn.com/w20/pe.png',
    UR: 'https://flagcdn.com/w20/uy.png',
    UP: 'https://flagcdn.com/w20/uy.png',
    UI: 'https://flagcdn.com/w20/uy.png',
  }
  return flags[code] || 'https://flagcdn.com/w20/uy.png'
}

const getTypeColor = (type: string): string => {
  const colors: TypeColor = {
    BILLETE: 'green',
    CABLE: 'blue',
    'PROMED.FONDO': 'purple',
    EBROU: 'orange',
    '': 'grey',
  }
  return colors[type] || 'grey'
}

const getSpreadColor = (spread: number | string): string => {
  const spreadNum = typeof spread === 'number' ? spread : Number.parseFloat(String(spread))
  if (spreadNum <= 2) return 'green'
  if (spreadNum <= 5) return 'orange'
  return 'red'
}

// Locale del lector, no `es-UY` fijo: la misma cifra que va en la descripción de
// /en/historico/<casa> tiene que leerse en inglés («40.00»), igual que hace la
// página de la moneda con `formatRate(value, localeTag)`. `dateLocale` es un
// auto-import de utils/format.ts (es → es-UY, en → en-US, pt → pt-BR).
const numberLocale = computed(() => dateLocale(locale.value))
const formatNumber = (value: number): string => {
  if (!value || value === 0) return '0.00'
  return new Intl.NumberFormat(numberLocale.value, {
    minimumFractionDigits: 2,
    // Cuatro decimales sirven para la UI o el peso argentino; en el oro («157.186,758») son ruido.
    maximumFractionDigits: value >= 100 ? 2 : 4,
  }).format(value)
}

const restoreFiltersFromQuery = () => {
  const query = route.query

  if (query.currency && typeof query.currency === 'string') {
    selectedCurrency.value = query.currency
  }
  if (query.type && typeof query.type === 'string') {
    selectedType.value = query.type
  }
  if (query.search && typeof query.search === 'string') {
    search.value = query.search
  }
}

const updateQueryParams = () => {
  if (loading.value) return

  const query: Record<string, string> = {}

  if (selectedCurrency.value) {
    query.currency = selectedCurrency.value
  }
  if (selectedType.value) {
    query.type = selectedType.value
  }
  if (search.value) {
    query.search = search.value
  }

  router
    .replace({
      path: route.path,
      query,
    })
    .catch(() => {})
}

// Watchers
watch(selectedCurrency, updateQueryParams)
watch(selectedType, updateQueryParams)
watch(search, updateQueryParams)
watch(
  () => route.params.origin,
  () => {
    // Refresh data when origin changes
    _refresh()
  }
)

// Lifecycle - restore filters from query parameters on mount
onMounted(() => {
  restoreFiltersFromQuery()
})

// Reject before registering reactive metadata. Throwing inside `items` during
// SSR leaves that computed undefined when Unhead reads it again, replacing the
// intended 404 with a TypeError in pickOriginRate. An empty/unavailable board
// does not prove the origin is unknown. Nuxt remounts this page for each origin.
//
// Neither does a casa missing from TODAY's board: a scraper that failed this morning (Scotiabank
// behind its firewall, a casa whose page changed) used to turn /historico/<casa> into a 404 for
// the day, and Google visitors landed on it (GA4 «Página no encontrada», /historico/scotiabank and
// /historico/bbva, 2026-12-08/09). Only a casa the API does not list at all is unknown — the same
// test /casa/<origin> already uses (`/localData`). An unreachable list proves nothing either.
async function originIsKnownCasa(origin: string): Promise<boolean> {
  const localData = await apiService.getLocalData()
  if (!localData || typeof localData !== 'object' || 'error' in localData) return true
  return origin in localData
}
if (
  items.value.length > 0 &&
  !items.value.some(item => item.origin === route.params.origin) &&
  !(await originIsKnownCasa(String(route.params.origin)))
) {
  throw createError({
    statusCode: 404,
    statusMessage: `Casa de cambio "${formatOriginName(route.params.origin as string)}" no encontrada`,
  })
}

// Today's USD cash quote for this casa (SSR — items come from useAsyncData), so
// the SERP snippet leads with the actual number ("BROU hoy: dólar $X compra, $Y
// venta…") instead of a generic sentence. La frase arranca por la MARCA y no por
// «Dólar en BROU hoy»: ésa es la de /historico/<casa>/usd, y que las dos páginas
// abrieran igual era una de las señales que repartían la consulta de marca entre
// ellas (ver utils/casaBrandPage.ts). Bank/casa cotización queries carry
// huge impressions but near-zero CTR precisely because the snippet showed no price.
// `items` holds every casa's rows, so the origin filter is load-bearing: without
// it every casa page quotes the first USD row in the market. Origins that publish
// no USD quote (BCU) get the generic description rather than someone else's rate.
const usdToday = computed(() => {
  const r = pickOriginRate(items.value, route.params.origin as string)
  return r ? { buy: r.buy, sell: r.sell } : null
})
// Origins with no dollar are described with what they DO publish rather than
// with prose. BCU quotes UI/UR/UP and no USD, and it is the biggest page of this
// kind on the site (15.496 impressions, 0,08% CTR) precisely because its snippet
// carried no number while every sibling's did — and "precio ur hoy" / "valor de
// la ur hoy" are themselves live queries this page already ranks for.
const headlineRates = computed(() =>
  originHeadlineRates(items.value ?? [], route.params.origin as string, 2)
)
// La primera frase —la que Google muestra— sale de claves i18n y no de un literal.
// Medido en producción el 2026-09-22: /en/historico/itau describía «Dólar en Itaú
// hoy: compra $38,77, venta $41,37. Check all current and historical…», un
// espejo en castellano de la página en español que Google servía para consultas
// en español. El literal era la única parte de la meta que no pasaba por `t()`.
const seoDescription = computed(() => {
  if (isBcu.value) return bcuText.value.hubDescription
  const base = t('seo.historicalOriginDescription', { origin: originName.value })
  const u = usdToday.value
  if (u) {
    const lead = t('seo.historicalOriginLead', {
      origin: originName.value,
      buy: formatNumber(u.buy),
      sell: formatNumber(u.sell),
    })
    return `${lead} ${base}`
  }
  const others = headlineRates.value
  if (others.length) {
    // A unit like UI/UR has a single published value (buy === sell), so quoting
    // "compra/venta" on it would invent a spread that does not exist.
    const parts = others.map(r =>
      r.buy === r.sell
        ? t('seo.historicalOriginUnitPart', { code: r.code, value: formatNumber(r.sell) })
        : t('seo.historicalOriginPairPart', {
            code: r.code,
            buy: formatNumber(r.buy),
            sell: formatNumber(r.sell),
          })
    )
    const lead = t('seo.historicalOriginLeadOther', {
      origin: originName.value,
      parts: parts.join(' · '),
    })
    return `${lead} ${base}`
  }
  return base
})

// El título es el de la página de marca: «Cambio Principal: cotizaciones de hoy». Ya no dice
// «histórico», que esta página no tiene (la serie vive en /historico/<casa>/<moneda>, cuyo título
// sí lo lleva), ni «todas las monedas, cotización y…», que lo empujaba por encima de los 60
// caracteres en las casas de nombre largo.
useSeoMeta({
  title: () =>
    isBcu.value
      ? bcuText.value.hubTitle
      : t('seo.historicalOriginTitle', { origin: originName.value }),
  description: () => seoDescription.value,
  keywords: () => t('seo.historicalOriginKeywords'),
  ogTitle: () =>
    isBcu.value
      ? bcuText.value.hubTitle
      : t('seo.historicalOriginTitle', { origin: originName.value }),
  ogDescription: () => seoDescription.value,
  ogType: 'website',
  ogUrl: () => `https://cambio-uruguay.com/historico/${route.params.origin}`,
  twitterCard: 'summary_large_image',
  twitterTitle: () =>
    isBcu.value
      ? bcuText.value.hubTitle
      : t('seo.historicalOriginTitle', { origin: originName.value }),
  twitterDescription: () => seoDescription.value,
  ogImageAlt: () =>
    isBcu.value
      ? bcuText.value.hubTitle
      : t('seo.historicalOriginTitle', { origin: originName.value }),
  twitterImageAlt: () =>
    isBcu.value
      ? bcuText.value.hubTitle
      : t('seo.historicalOriginTitle', { origin: originName.value }),
})

// Branded, copyright-free OG image generated server-side (page had no image).
defineOgImageComponent('Cambio', {
  title: () =>
    isBcu.value
      ? bcuText.value.hubTitle
      : t('seo.historicalOriginTitle', { origin: originName.value }),
  tag: () => t('historico'),
  locale: locale.value as 'es' | 'en' | 'pt',
})

// This family had no canonical: the page restores its currency/type/search
// filters from the query string and writes them back, so one casa is reachable
// under a dozen URLs that all render the same table. They now consolidate.
const canonicalUrl = computed(
  () => `https://cambio-uruguay.com${localePath(`/historico/${route.params.origin}`)}`
)

// BreadcrumbList: Inicio > Histórico > casa.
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
            name: t('inicio'),
            item: 'https://cambio-uruguay.com/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t('historico'),
            item: 'https://cambio-uruguay.com/historico',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: originName.value,
            item: `https://cambio-uruguay.com/historico/${route.params.origin}`,
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.v-data-table {
  border-radius: 8px;
}

.v-data-table :deep(.v-table__wrapper) {
  border-radius: 8px;
}

.text-truncate {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.v-chip {
  font-weight: 500;
}

.v-btn[variant='text'] {
  text-transform: none;
}

.v-avatar img {
  border-radius: 4px;
}

.v-breadcrumbs {
  padding: 0;
}

.brand-page-links {
  column-gap: 1.5rem;
}

/* La tabla es el destino del salto del bloque «Cómo cambiar»: el margen de scroll la deja debajo
   de la barra fija. El título es de tarjeta (Title, 1.25rem / 500). */
.brand-quotes {
  scroll-margin-top: 80px;
}
.brand-quotes__title {
  margin: 0;
}
.brand-quotes__table :deep(tbody tr:not(.v-data-table-rows-no-data)) {
  cursor: pointer;
}
.casa-hub-link {
  min-height: 44px;
  line-height: 1.4;
}
.casa-hub-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}

@media (max-width: 960px) {
  .v-data-table :deep(.v-table__wrapper) {
    overflow-x: auto;
  }
}
</style>
