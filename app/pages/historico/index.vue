<template>
  <VContainer fluid>
    <v-row>
      <v-col cols="12">
        <v-card variant="elevated">
          <v-card-title class="d-flex align-center flex-wrap ga-3 py-4">
            <v-icon class="mr-2" color="primary">mdi-chart-line</v-icon>
            <h1 class="cu-section-title historico-title">{{ $t('historical.currentQuotes') }}</h1>
            <v-spacer />
            <ClientOnly>
              <Updated />
            </ClientOnly>
            <ShareButtons compact variant="tonal" color="link" class="cu-trail" />
          </v-card-title>
          <!-- Filtros -->
          <v-card-text>
            <v-row>
              <v-col cols="12" md="3">
                <VAutocomplete
                  v-model="selectedOrigin"
                  :items="originOptions"
                  item-value="value"
                  :label="$t('historical.exchangeHouse')"
                  multiple
                  chips
                  clearable
                  prepend-inner-icon="mdi-bank"
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
              <v-col cols="12" md="3">
                <VAutocomplete
                  v-model="selectedCurrency"
                  :items="currencyOptions"
                  :label="$t('historical.currency')"
                  multiple
                  chips
                  clearable
                  prepend-inner-icon="mdi-currency-usd"
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
              <v-col cols="12" md="3">
                <VAutocomplete
                  v-model="selectedType"
                  :items="typeOptions"
                  :label="$t('historical.type')"
                  multiple
                  chips
                  clearable
                  prepend-inner-icon="mdi-tag"
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
              <v-col cols="12" md="3">
                <v-text-field
                  v-model="search"
                  :label="$t('historical.search')"
                  prepend-inner-icon="mdi-magnify"
                  clearable
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </v-col>
            </v-row>
            <!-- Reset button -->
            <v-row class="mt-2">
              <v-col cols="12" class="text-center">
                <v-btn
                  color="secondary"
                  variant="outlined"
                  prepend-icon="mdi-refresh"
                  @click="resetFilters"
                >
                  {{ $t('historical.resetFilters') }}
                </v-btn>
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
            class="elevation-1"
            :sort-by="[{ key: 'origin', order: 'asc' }]"
            ><!-- Celda de Origen con enlace -->
            <template #item.origin="{ item }">
              <v-btn
                v-if="item.origin"
                :to="`/historico/${item.origin}`"
                variant="text"
                color="primary"
                size="small"
                class="text-lowercase"
              >
                <v-icon start size="small">mdi-bank</v-icon>
                <CurrencyFlag :item="item" />
              </v-btn>
              <span v-else>-</span>
            </template>

            <template #item.code="{ item }">
              <v-btn
                v-if="item.origin && item.code"
                :to="getLink(item)"
                variant="text"
                color="secondary"
                size="small"
              >
                <v-avatar size="20" class="mr-2">
                  <CurrencyFlag :item="item" decorative />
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

            <!-- Celda de Compra -->
            <template #item.buy="{ item }">
              <div class="text-right">
                <span class="font-weight-bold text-success"
                  >$&nbsp;{{ formatNumber(item.buy) }}</span
                >
              </div>
            </template>

            <!-- Celda de Venta -->
            <template #item.sell="{ item }">
              <div class="text-right">
                <span class="font-weight-bold text-error"
                  >$&nbsp;{{ formatNumber(item.sell) }}</span
                >
              </div>
            </template>

            <!-- Celda de Spread -->
            <template #item.spread="{ item }">
              <div class="text-right">
                <v-chip size="small" :color="getSpreadColor(item.spread)" variant="tonal">
                  {{ formatNumber(item.spread) }}%
                </v-chip>
              </div>
            </template>

            <!-- Celda de Nombre -->
            <template #item.name="{ item }">
              <div class="text-truncate" style="max-width: 200px">
                {{ displayName(item) }}
              </div>
            </template>

            <!-- Slot para cuando no hay datos -->
            <template #no-data>
              <div class="text-center pa-4">
                <v-icon size="64" color="grey-lighten-1">mdi-database-remove</v-icon>
                <p class="text-h6 text-grey mt-4">
                  {{ $t('historical.noDataAvailable') }}
                </p>
              </div>
            </template>
          </VDataTable>
        </v-card>
      </v-col>
    </v-row>
    <v-row v-if="singleSelectedCurrency" class="mt-4">
      <v-col cols="12">
        <PricePredictionCard :currency="singleSelectedCurrency" />
      </v-col>
    </v-row>
    <v-row v-else-if="selectedCurrency.length > 1" class="mt-4">
      <v-col cols="12">
        <v-alert type="info" variant="tonal">
          {{ $t('historical.prediction.selectOneCurrency') }}
        </v-alert>
      </v-col>
    </v-row>
  </VContainer>
</template>

<script setup lang="ts">
import { VAutocomplete, VDataTable } from 'vuetify/components'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import CurrencyFlag from '~/components/CurrencyFlag.vue'
import { BCU_ORIGIN } from '~/utils/rateSource'

interface CambioItem {
  origin: string
  code: string
  type: string
  buy: number
  sell: number
  name: string
  spread: number
  localData?: {
    name?: string
    website?: string
    departments: string[]
    location?: string
  } | null
}

interface CurrencyName {
  [key: string]: string
}

interface TypeColor {
  [key: string]: string
}

interface OriginNameMap {
  [key: string]: string
}

const { t, locale } = useI18n()
// Router and route
const route = useRoute()
const router = useRouter()
const { smAndDown } = useDisplay()

// Initialize API service
const apiService = useApiService()

const localePath = useLocalePath()

// The hub restores its filters from the query string (origin, currency, type,
// search) and writes them back on every change, so each filter combination is a
// distinct URL serving the same page. Without a canonical they all compete with
// /historico for the same query instead of consolidating into it.
const canonicalUrl = computed(() => `https://cambio-uruguay.com${localePath('/historico')}`)

// Load data using useAsyncData for SSR.
//
// Va ANTES del bloque de SEO a propósito: la descripción de abajo se arma con la cobertura real del
// archivo, así que necesita la lectura ya resuelta cuando el head se evalúa. No es lazy — el HTML
// que ve el crawler tiene que traer las cifras, no el estado vacío.
const { data: rawData, pending: loading } = await useAsyncData(
  'historico-cambios',
  async () => {
    try {
      const result = await apiService.getProcessedExchangeData('')

      if ((result as any).error) {
        throw createError({
          statusCode: 500,
          statusMessage: 'Error al cargar las cotizaciones',
        })
      }

      return result
    } catch (err) {
      console.error(err)
      throw createError({
        statusCode: 500,
        statusMessage: 'Error al cargar las cotizaciones',
      })
    }
  },
  {
    default: () => {
      return {
        localData: [],
        exchangeData: [],
        error: null,
      }
    },
  }
)

/**
 * Qué cubre el archivo, contado de la propia lectura.
 *
 * Este hub es la puerta de la familia que más tracción tiene del sitio (174.947 impresiones a 1,44%
 * de CTR) y era de las últimas que seguía describiéndose con una frase sin un solo dato:
 * "Consulta el historial completo … Datos actualizados en tiempo real" sirve igual para cualquier
 * sitio de cotizaciones, y acá está medido que una descripción con cifras corre a ~1,4% y una
 * genérica a 0,03–0,2% desde la misma posición.
 *
 * Las cantidades salen de las filas que la página ya muestra, así que la descripción no puede
 * prometer una cobertura distinta de la que la tabla de abajo entrega. No se cita ningún PRECIO:
 * el "dólar hoy" es la intención de la home y de `/historico/[origin]/[currency]`, y repetirla acá
 * pondría tres URLs propias a disputarse la misma consulta — que es exactamente lo que el resto de
 * esta familia ya tuvo que deshacer.
 */
const archiveCoverage = computed(() => {
  const rows: CambioItem[] = (rawData.value as any)?.exchangeData ?? []
  const origins = new Set<string>()
  const codes = new Set<string>()
  for (const row of rows) {
    // El BCU se cuenta aparte y NO entra en el número que publica la descripción: la tabla lo
    // lista —su referencia oficial es parte del archivo— pero no es una casa de cambio ni un
    // banco comercial, y la frase dice "casas de cambio y bancos". Contar los orígenes a secas es
    // justo el error contra el que advierte el AGENTS.md de la raíz: son 46 orígenes y 45 casas.
    if (row?.origin && row.origin !== BCU_ORIGIN) origins.add(row.origin)
    if (row?.code) codes.add(row.code)
  }
  return { origins: origins.size, codes: codes.size }
})

// Vuelve al texto traducido cuando la lectura no llegó: un "0 casas de cambio" es peor que la frase
// genérica que este cambio vino a reemplazar.
//
// Corta cerca de los 155 caracteres que muestra el SERP: lo que Google recorta no lo lee nadie, y
// las dos cifras —que son el motivo del cambio— van al principio por eso mismo.
const seoDescription = computed(() => {
  const { origins, codes } = archiveCoverage.value
  if (!origins || !codes) return t('seo.historicalDescription')
  return (
    `Histórico de cotizaciones de ${origins} casas de cambio y bancos de Uruguay en ${codes} ` +
    `monedas: compra, venta y spread de cada pizarra, con su serie y su gráfico.`
  )
})

// SEO/Head
useSeoMeta({
  title: () => t('seo.historicalTitle'),
  description: () => seoDescription.value,
  keywords: () => t('seo.historicalKeywords'),
  ogTitle: () => t('seo.historicalTitle'),
  ogDescription: () => seoDescription.value,
  ogType: 'website',
  ogUrl: 'https://cambio-uruguay.com/historico',
  twitterCard: 'summary_large_image',
  twitterTitle: () => t('seo.historicalTitle'),
  twitterDescription: () => seoDescription.value,
  ogImageAlt: () => t('seo.historicalTitle'),
  twitterImageAlt: () => t('seo.historicalTitle'),
})

// Branded, copyright-free OG image generated server-side (page had no image).
defineOgImageComponent('Cambio', {
  title: () => t('seo.historicalTitle'),
  tag: () => t('historico'),
  locale: locale.value as 'es' | 'en' | 'pt',
})

// BreadcrumbList for Search (Inicio > Histórico).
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
        ],
      }),
    },
  ],
}))

// Reactive state
const search = ref('')
const selectedOrigin = ref<string[]>([])
const selectedCurrency = ref<string[]>([])
const selectedType = ref<string[]>([])

const getLink = (item: CambioItem): string => {
  if (!item.origin || !item.code) return ''
  // En minúscula al CONSTRUIR, no después. El sitemap declara la minúscula y el servidor 301ea
  // la mayúscula, así que emitir el href en mayúscula hacía que el propio sitio disparara su
  // redirección: 638 enlaces desde 104 páginas, medidos el 2026-09-03.
  let url = canonicalRoutePath(`/historico/${item.origin}/${item.code}`)
  if (item.type) {
    url = canonicalRoutePath(`/historico/${item.origin}/${item.code}/${item.type}`)
  }
  return localePath(url)
}

// Process the data and calculate spreads
const items = computed<CambioItem[]>(() => {
  if (!rawData.value || (rawData.value as any)?.error) return []

  const dataArray: any[] = rawData.value?.exchangeData

  return dataArray
    .map((item: any) => ({
      ...item,
      spread: calculateSpread(item.buy, item.sell),
    }))
    .filter((item: any) => item.origin) // Filter items without origin
})

// Computed properties
const headers = computed(() => [
  {
    title: t('historical.exchangeHouse'),
    key: 'localData.name',
    cellProps: { class: 'cu-cell-title' },
    sortable: true,
    width: '180px',
  },
  {
    title: t('historical.currency'),
    key: 'code',
    sortable: true,
    width: '120px',
  },
  {
    title: t('historical.type'),
    key: 'type',
    sortable: true,
    width: '100px',
  },
  {
    title: t('historical.buy'),
    key: 'buy',
    sortable: true,
    align: 'end' as const,
    width: '120px',
  },
  {
    title: t('historical.sell'),
    key: 'sell',
    sortable: true,
    align: 'end' as const,
    width: '120px',
  },
  {
    title: t('historical.spread'),
    key: 'spread',
    sortable: true,
    align: 'end' as const,
    width: '100px',
  },
  {
    title: t('historical.name'),
    key: 'name',
    sortable: true,
    width: '200px',
  },
])

const originOptions = computed(() => {
  const origins = [...new Set(items.value.map(item => item.origin).filter(Boolean))]
  return origins.sort().map(origin => {
    const item = items.value.find(i => i.origin === origin)
    return {
      title: item?.localData?.name || formatOriginName(origin),
      value: origin,
    }
  })
})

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

const singleSelectedCurrency = computed(() =>
  selectedCurrency.value.length === 1 ? selectedCurrency.value[0] : null
)

const filteredItems = computed(() => {
  let filtered = items.value

  if (selectedOrigin.value.length > 0) {
    filtered = filtered.filter(item => selectedOrigin.value.includes(item.origin))
  }

  if (selectedCurrency.value.length > 0) {
    filtered = filtered.filter(item => selectedCurrency.value.includes(item.code))
  }

  if (selectedType.value.length > 0) {
    filtered = filtered.filter(item => selectedType.value.includes(item.type))
  }

  return filtered
})

// Functions
const resetFilters = () => {
  selectedOrigin.value = []
  selectedCurrency.value = []
  selectedType.value = []
  search.value = ''
}

// Methods
const calculateSpread = (buy: number, sell: number): number => {
  if (!buy || !sell || buy === 0) return 0
  return Number.parseFloat((((sell - buy) / buy) * 100).toFixed(2))
}

const formatOriginName = (origin: string, item?: CambioItem): string => {
  if (!origin) return 'N/A'

  // Primero intentar usar el nombre de localData si está disponible
  if (item?.localData?.name) {
    return item.localData.name
  }

  // Mapeo de nombres más amigables como fallback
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

// Algunas casas publican la ruta de la bandera en vez del nombre («img/dolar.png»).
const displayName = (item: { code?: string; name?: string }): string => {
  if (/\.(?:png|jpe?g|gif|svg|webp)$/i.test(item.name || ''))
    return getCurrencyName(item.code || '')
  return item.name || '-'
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

const formatNumber = (value: number): string => {
  if (!value || value === 0) return '0,00'
  return new Intl.NumberFormat('es-UY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value)
}

const restoreFiltersFromQuery = () => {
  const query = route.query

  // Restaurar filtros desde query parameters
  if (query.origin && typeof query.origin === 'string') {
    selectedOrigin.value = query.origin.split(',')
  }
  if (query.currency && typeof query.currency === 'string') {
    selectedCurrency.value = query.currency.split(',')
  }
  if (query.type && typeof query.type === 'string') {
    selectedType.value = query.type.split(',')
  }
  if (query.search && typeof query.search === 'string') {
    search.value = query.search
  }
}

const getQueryValue = (array: string[]): string | undefined => {
  return array.length > 0 ? array.join(',') : undefined
}

const updateQueryParams = () => {
  // Evitar loops infinitos durante la inicialización
  if (loading.value) return

  const query: Record<string, string | undefined> = {}

  // Solo agregar parámetros que tengan valor
  if (selectedOrigin.value) {
    query.origin = getQueryValue(selectedOrigin.value)
  }
  if (selectedCurrency.value) {
    query.currency = getQueryValue(selectedCurrency.value)
  }
  if (selectedType.value) {
    query.type = getQueryValue(selectedType.value)
  }
  if (search.value) {
    query.search = search.value
  }

  // Actualizar la URL sin causar navegación
  router
    .replace({
      path: route.path,
      query,
    })
    .catch(() => {
      // Ignorar errores de navegación redundante
    })
}

// Watchers
watch(selectedOrigin, updateQueryParams)
watch(selectedCurrency, updateQueryParams)
watch(selectedType, updateQueryParams)
watch(search, updateQueryParams)

// Lifecycle - restore filters from query parameters on mount
onMounted(() => {
  restoreFiltersFromQuery()
})
</script>

<style scoped>
/* El h1 vive dentro de un `v-card-title` que es flex: el `margin-block: 1em` que
   Vuetify 4 NO resetea no colapsa ahí, así que empujaría el título 16px debajo
   del icono. Se declara acá en vez de confiar en el navegador. */
.historico-title {
  margin: 0;
}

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

@media (max-width: 960px) {
  .v-data-table :deep(.v-table__wrapper) {
    overflow-x: auto;
  }
}
</style>
