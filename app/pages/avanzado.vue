<template>
  <div class="mt-md-4">
    <!-- SEO Optimized Header Structure -->
    <div class="px-3">
      <header>
        <ShareButtons corner />
        <h1 class="cu-page-title mb-3">
          {{ t('welcome') }}
        </h1>
        <h2 class="cu-block-title mb-3 text-medium-emphasis">
          {{ t('subtitle') }}
        </h2>
      </header>

      <!-- La ayuda (2026-12-18): un recorrido sobre los controles y, para quien prefiere leer,
           la misma lista en un plegable. Los dos salen de `advancedGuide.*`, así que no se
           desincronizan. El bloque de palabras clave escondido a -9999px que vivía acá se sacó:
           texto oculto para buscadores es spam según las pautas de Google. -->
      <div class="d-flex flex-wrap align-center ga-2 mb-3">
        <VBtn
          variant="tonal"
          color="primary"
          size="small"
          rounded="pill"
          class="text-none font-weight-bold"
          prepend-icon="mdi-gesture-tap"
          data-testid="advanced-tour-start"
          @click="startAdvancedTour"
        >
          {{ t('advancedGuide.start') }}
        </VBtn>
      </div>
      <CollapsibleSection
        :title="t('advancedGuide.title')"
        icon="mdi-help-circle-outline"
        class="mb-4"
      >
        <p class="text-body-2 text-medium-emphasis mb-3">{{ t('advancedGuide.intro') }}</p>
        <ul class="advanced-guide">
          <li v-for="key in GUIDE_KEYS" :key="key">
            <strong>{{ t(`advancedGuide.${key}.title`) }}.</strong>
            {{ t(`advancedGuide.${key}.desc`) }}
          </li>
        </ul>
      </CollapsibleSection>
    </div>

    <ClientOnly>
      <MultiCurrencyPanel class="mb-4" data-tour="adv-panel" />
    </ClientOnly>

    <div class="my-4">
      <ExchangeDataTable
        :items="items"
        :headers="getHeaders()"
        :location="searchLocation"
        :latitude="latitude"
        :longitude="longitude"
        :code-with="codeWith"
        :amount="amount"
        :last-pos="lastPos"
        :no-distance="noDistance"
      >
        <template #table-top>
          <div>
            <div class="px-3 pt-0 pt-3">
              <DonationSection :day="day" />
              <VAlert
                v-if="activePreferentialRate"
                class="mb-4"
                type="info"
                variant="tonal"
                density="comfortable"
                icon="mdi-layers-triple"
              >
                <div class="font-weight-bold">{{ t('preferentialRates.activeTitle') }}</div>
                <div class="text-body-2 mt-1">
                  {{
                    t('preferentialRates.activeText', {
                      provider: activePreferentialRate.displayName,
                      amount: formatPlainNumber(amount),
                      currency: code,
                      range: activePreferentialRange,
                    })
                  }}
                </div>
              </VAlert>
              <div>
                <ExchangeFilters
                  :selected-exchange-house="selectedExchangeHouse"
                  :exchange-house-options="exchangeHouseOptions"
                  :date-picker-menu="datePickerMenu"
                  :selected-date="selectedDate"
                  :want-to="wantTo"
                  :amount="amount"
                  :code="code"
                  :code-with="codeWith"
                  :departments="departments"
                  :latitude="latitude"
                  :longitude="longitude"
                  :not-inter-bank="notInterBank"
                  :not-conditional="notConditional"
                  :only-inter-bank="onlyInterBank"
                  :items="items"
                  :savings="savings()"
                  :money-options="moneyOptions"
                  :formatted-locations="formattedLocations"
                  @update:selected-exchange-house="updateSelectedExchangeHouse"
                  @clear-exchange-house-filter="clearExchangeHouseFilter"
                  @update:date-picker-menu="datePickerMenu = $event"
                  @date-change="onDateChange"
                  @reset-date="resetDate"
                  @update:want-to="
                    (value: any) => {
                      wantTo = value
                      setPrice()
                    }
                  "
                  @update:amount="
                    value => {
                      amount = parseFloat(value)
                      updateTable()
                    }
                  "
                  @update:code="
                    value => {
                      code = value
                      updateTable()
                    }
                  "
                  @update:code-with="
                    value => {
                      codeWith = value
                      updateTable()
                    }
                  "
                  @update:departments="
                    value => {
                      departments = value
                      updateTable()
                    }
                  "
                  @geo-location-success="geoLocationSuccess"
                  @undo-distances="undoDistances"
                  @reset-all-filters="resetAllFilters"
                  @update:not-inter-bank="
                    value => {
                      notInterBank = value
                      updateTable()
                    }
                  "
                  @update:not-conditional="
                    value => {
                      notConditional = value
                      updateTable()
                    }
                  "
                />
              </div>
            </div>
            <div v-show="hasScroll" id="wrapper2" ref="wrapper2" class="scroll-style-1">
              <div id="div2" :style="{ width: scrollWidth }" class="width-scroll" />
            </div>
          </div>
        </template>
      </ExchangeDataTable>
    </div>

    <VCard
      tag="section"
      variant="outlined"
      class="preferential-methodology pa-4 pa-md-5 mb-5"
      aria-labelledby="preferential-methodology-title"
    >
      <div class="d-flex align-start ga-3">
        <VIcon color="info" size="28">mdi-scale-balance</VIcon>
        <div>
          <h2 id="preferential-methodology-title" class="cu-block-title mb-2">
            {{ t('preferentialRates.methodologyTitle') }}
          </h2>
          <p class="text-body-2 text-medium-emphasis mb-3">
            {{ t('preferentialRates.methodologyText') }}
          </p>
          <div class="d-flex flex-wrap ga-2">
            <VChip size="small" color="info" variant="tonal" prepend-icon="mdi-sort">
              {{ t('preferentialRates.methodologyRanking') }}
            </VChip>
            <VChip size="small" color="info" variant="tonal" prepend-icon="mdi-history">
              {{ t('preferentialRates.methodologyHistory') }}
            </VChip>
            <VChip size="small" color="info" variant="tonal" prepend-icon="mdi-shield-lock">
              {{ t('preferentialRates.methodologyPrivacy') }}
            </VChip>
          </div>
          <NuxtLink
            :to="localePath('/desarrolladores')"
            class="d-inline-flex align-center ga-1 cu-link mt-3"
          >
            {{ t('preferentialRates.apiLink') }}
            <VIcon size="16">mdi-arrow-right</VIcon>
          </NuxtLink>
        </div>
      </div>
    </VCard>

    <div class="d-flex flex-wrap ga-3">
      <v-btn
        link
        variant="tonal"
        class="text-none"
        prepend-icon="mdi-bank-outline"
        target="_blank"
        rel="noopener noreferrer"
        href="https://finanzas.com.uy/los-mejores-prestamos-de-bancos/"
      >
        {{ t('infoPrestamos') }}
      </v-btn>
      <v-btn
        variant="tonal"
        icon="mdi-file-document"
        target="_blank"
        rel="noopener noreferrer"
        link
        href="https://docs.google.com/document/d/1BBDrsiT778SEIn5hqYltl-7dxQq9dSeG/edit"
        :aria-label="t('verDocumentoReferencia')"
        :title="t('verDocumentoReferencia')"
      />
      <v-btn
        aria-label="GitHub"
        title="GitHub"
        link
        variant="tonal"
        icon="mdi-github"
        target="_blank"
        rel="noopener noreferrer"
        href="https://github.com/eduair94/cambio-uruguay"
      />
      <v-btn
        variant="tonal"
        class="text-none"
        prepend-icon="mdi-heart-pulse"
        target="_blank"
        rel="noopener noreferrer"
        link
        href="https://status.cambio-uruguay.com"
      >
        {{ t('appStatus') }}
      </v-btn>
    </div>
    <div class="mt-3">
      {{ t('consulta') }}
      <a class="cu-link" href="mailto:admin@cambio-uruguay.com">admin@cambio-uruguay.com</a>
    </div>

    <!-- API Usage Alert -->
    <VAlert
      v-model="showApiAlert"
      variant="tonal"
      class="mt-3 mb-0 mb-md-3"
      type="info"
      density="compact"
      icon="mdi-api"
      closable
    >
      {{ t('apiUsageMessage') }}
      <a class="cu-link font-weight-bold" href="mailto:admin@cambio-uruguay.com">
        admin@cambio-uruguay.com
      </a>
    </VAlert>

    <VSnackbar v-model="snackbar" :color="snackColor">
      <p class="text-white mb-0">{{ snackBarText }}</p>
      <template #actions>
        <VBtn variant="text" @click="snackbar = false"> {{ t('close') }} </VBtn>
      </template>
    </VSnackbar>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { PreferentialRatesCatalog } from '~/types/api'
import { departmentsInclude } from '~/utils/departments'
import { ORGANIZATION_SAME_AS } from '~/utils/organizationProfiles'
import { applyPreferentialRates, type AppliedPreferentialRate } from '~/utils/preferentialRates'

// Initialize API service
const apiService = useApiService()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const { start, finish } = useLoadingIndicator()

// Define interfaces for type safety
interface ExchangeItem {
  origin: string
  code: string
  buy: number
  sell: number
  amount: number
  pos: number
  type?: string
  isInterBank: boolean
  condition: string
  diff: string
  localData: {
    name?: string
    website?: string
    departments: string[]
    location?: string
  } | null
  distance?: number
  preferentialRate?: AppliedPreferentialRate
}

interface ExchangeHouseOption {
  text: string
  value: string
  website?: string
}

interface MoneyOption {
  text: string
  value: string
}

interface LocationOption {
  text: string
  value: string
}

const df = {
  amount: 100,
  wantTo: 'buy' as 'buy' | 'sell',
  notInterBank: true,
  code: 'USD',
  codeWith: 'UYU',
  selectedDate: new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Montevideo',
  }),
}

const routeAmount = Number(
  Array.isArray(route.query.amount) ? route.query.amount[0] : route.query.amount
)
const initialAmount = Number.isFinite(routeAmount) && routeAmount >= 0 ? routeAmount : df.amount

// Reactive data
const snackColor = ref<string>('green-darken-4')
const routeHasQuery = ref<boolean>(false)
const pageMounted = ref<boolean>(false)
const hasScroll = ref<boolean>(false)
const allItems = ref<ExchangeItem[]>([])
const preferentialCatalog = ref<PreferentialRatesCatalog | null>(null)
const snackbar = ref<boolean>(false)
const snackBarText = ref<string>('')
const showApiAlert = ref<boolean>(true)
const onlyInterBank = ref<string[]>(['UR', 'UP'])
/** Departamentos marcados; vacío = todo el país. En la URL, `?location=MONTEVIDEO,CANELONES`. */
const departments = ref<string[]>([])
const selectedExchangeHouse = ref<ExchangeHouseOption[]>([])
const exchangeHouseOptions = ref<ExchangeHouseOption[]>([])
const locations = ref<string[]>(['TODOS', 'MONTEVIDEO'])
const money = ref<string[]>(['USD', 'ARS', 'BRL', 'EUR', 'GBP', 'UYU'])
const amount = ref<number>(initialAmount)
const wantTo = ref<'buy' | 'sell'>(df.wantTo)
const notConditional = ref<boolean>(false)
const selectedDate = ref<string>(df.selectedDate)
const datePickerMenu = ref<boolean>(false)
const isDateManuallySelected = ref<boolean>(false)
const code = ref<string>(df.code)
const codeWith = ref<string>(df.codeWith)
const notInterBank = ref<boolean>(df.notInterBank)
const items = ref<ExchangeItem[]>([])
const enableDistance = ref<boolean>(false)
const latitude = ref<number>(0)
const longitude = ref<number>(0)
const noDistance = ref<number>(9999999)
const lastPos = ref<number>(0)
const scrollWidth = ref<number>(0)

// Refs for template elements
const wrapper2 = ref<HTMLElement | null>(null)

// Computed properties
/** El día de las cotizaciones que se ven, para el encabezado de la tabla («del día 18/12/2026»). */
const day = computed(() => {
  const [y, m, d] = selectedDate.value.split('-')
  return y && m && d ? `${d}/${m}/${y}` : ''
})

/** Sucursales de UN departamento si hay uno solo marcado; con varios o ninguno, todas. */
const searchLocation = computed(() =>
  departments.value.length === 1 ? (departments.value[0] as string) : 'TODOS'
)

const GUIDE_KEYS = [
  'panel',
  'operation',
  'amount',
  'currencies',
  'departments',
  'distances',
  'houses',
  'date',
  'hide',
  'table',
  'share',
] as const

/** Dónde se para cada paso del recorrido; sin selector = cartel centrado. */
const GUIDE_TARGETS: Record<(typeof GUIDE_KEYS)[number], string | undefined> = {
  panel: '[data-tour="adv-panel"]',
  operation: '[data-tour="adv-operation"]',
  amount: '[data-tour="adv-amount"]',
  currencies: '[data-tour="adv-currencies"]',
  departments: '[data-tour="adv-departments"]',
  distances: '[data-tour="adv-distances"]',
  houses: '[data-tour="adv-houses"]',
  date: '[data-tour="adv-date"]',
  hide: '[data-tour="adv-hide"]',
  table: '.money_table tbody tr:first-child',
  share: undefined,
}

const { startTour } = useGuidedTour()
const startAdvancedTour = () =>
  startTour('avanzado', [
    { title: t('advancedGuide.welcome.title'), description: t('advancedGuide.welcome.desc') },
    ...GUIDE_KEYS.map(key => ({
      element: GUIDE_TARGETS[key],
      title: t(`advancedGuide.${key}.title`),
      description: t(`advancedGuide.${key}.desc`),
    })),
  ])
const activePreferentialRate = computed(
  () => items.value.find(item => item.preferentialRate)?.preferentialRate ?? null
)

const formatPlainNumber = (value: number) =>
  value.toLocaleString(dateLocale(locale.value), { maximumFractionDigits: 2 })

const activePreferentialRange = computed(() => {
  const rate = activePreferentialRate.value
  if (!rate) return ''
  if (rate.maxAmount === null) {
    return t('preferentialRates.rangeOpen', {
      min: formatPlainNumber(rate.minAmount),
      currency: rate.currency,
    })
  }
  return t('preferentialRates.range', {
    min: formatPlainNumber(rate.minAmount),
    max: formatPlainNumber(rate.maxAmount),
    currency: rate.currency,
  })
})

const moneyOptions = computed<MoneyOption[]>(() => {
  return money.value.map((code: string) => ({
    text: t('codes.' + code),
    value: code,
  }))
})

const titleCase = (name: string) =>
  name.toLowerCase().replace(/(^|\s)\p{L}/gu, letter => letter.toUpperCase())

const formattedLocations = computed<LocationOption[]>(() =>
  locations.value
    .filter(location => location !== 'TODOS')
    .map(location => ({ text: titleCase(location), value: location }))
)

/**
 * `?location=` admite uno o varios departamentos separados por coma; `TODOS` (las URLs de antes)
 * y los nombres que no están en la lista se descartan.
 */
const parseDepartments = (value: unknown): string[] | null => {
  if (typeof value !== 'string' || !value.trim()) return null
  const known = new Set(locations.value)
  return [
    ...new Set(
      value
        .split(',')
        .map(name => name.trim().toUpperCase())
        .filter(name => name && name !== 'TODOS' && known.has(name))
    ),
  ]
}

const savings = (): string => {
  if (!items.value.length) return ''
  const i = items.value
  const key = wantTo.value === 'buy' ? 'sell' : 'buy'
  const firstItem = i[0]
  const lastItem = i[i.length - 1]
  if (!firstItem || !lastItem) return ''

  const maxValue = firstItem[key]
  const minValue = lastItem[key]
  if (typeof maxValue !== 'number' || typeof minValue !== 'number') return ''

  let savePercent = 0
  if (key === 'buy') {
    savePercent = ((maxValue - minValue) / minValue) * 100
  } else {
    savePercent = ((minValue - maxValue) / maxValue) * 100
  }
  const numberFormat = { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  const saveAmount =
    Math.abs((maxValue - minValue) * amount.value).toLocaleString(
      dateLocale(locale.value),
      numberFormat
    ) +
    ' ' +
    codeWith.value
  const s = savePercent.toLocaleString(dateLocale(locale.value), numberFormat)
  const loc = {
    es: `Eligiendo la mejor casa ahorrás hasta un ${s} % (${saveAmount}) frente a la más cara.`,
    en: `Picking the best house saves you up to ${s}% (${saveAmount}) versus the most expensive one.`,
    pt: `Escolhendo a melhor casa, você economiza até ${s}% (${saveAmount}) em relação à mais cara.`,
  }
  return loc[locale.value as keyof typeof loc] ?? loc.es
}

const getHeaders = () => {
  const toReturn = [
    {
      title: 'Rank',
      key: 'pos',
      width: 'auto',
    },
    {
      title: wantTo.value === 'buy' ? t('pagas') : t('recibes'),
      key: 'amount',
      width: 'auto',
    },
    {
      title: t('moneda'),
      align: 'start',
      width: '180px',
      key: 'code',
    },
    {
      title: t('casaDeCambio'),
      key: 'localData.name',
      cellProps: { class: 'cu-cell-title' },
    },
    { title: t('compra') + ` (${codeWith.value})`, key: 'buy' },
    { title: t('venta') + ` (${codeWith.value})`, key: 'sell' },
    { title: 'Dif (%)', key: 'diff' },
    {
      title: t('sitioWeb'),
      key: 'localData.website',
      sortable: false,
      width: 'auto',
    },
    {
      title: t('buscarSucursal'),
      key: 'localData.location',
      sortable: false,
    },
    { title: t('condicional'), key: 'condition', width: '250px' },
    { title: 'BCU', key: 'localData.bcu', width: '50px' },
    {
      title: t('historical.viewHistorical'),
      key: 'historical',
      sortable: false,
      width: '140px',
    },
  ]
  if (enableDistance.value) {
    toReturn.push({
      title: t('distancia'),
      key: 'distance',
      width: 'auto',
    })
  }
  return toReturn
}

const clearExchangeHouseFilter = () => {
  selectedExchangeHouse.value = []
  updateTable()
}

const updateSelectedExchangeHouse = (value: any[]) => {
  selectedExchangeHouse.value = value
  updateTable()
}

const onDateChange = (newDate: string) => {
  selectedDate.value = newDate
  isDateManuallySelected.value = true
  datePickerMenu.value = false
  fetchDataForDate()
}

const resetDate = () => {
  selectedDate.value = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Montevideo',
  })
  isDateManuallySelected.value = false
  fetchDataForDate()
}

const geoLocationSuccess = (opt: {
  distances: any
  lat: number
  lng: number
  distanceData: any
  radius: number
}) => {
  const { distances, lat, lng, distanceData, radius } = opt
  latitude.value = lat
  longitude.value = lng
  let items = allItems.value.map((item: any) => {
    item.distance = distances[item.origin] ? distances[item.origin] : noDistance.value
    if (item.distance !== noDistance.value) {
      item.distanceData = distanceData[item.distance]
    }
    return item
  })
  if (radius) {
    items = items.filter((item: any) => item.distance <= radius)
  }
  allItems.value = items
  updateTable()
  enableDistance.value = true
  openSnack('Distancias cargadas correctamente')
}

const undoDistances = () => {
  enableDistance.value = false
  latitude.value = 0
  longitude.value = 0
  updateTable()
}

const resetAllFilters = () => {
  selectedExchangeHouse.value = []
  departments.value = []
  notInterBank.value = true
  notConditional.value = false
  amount.value = 100
  code.value = 'USD'
  codeWith.value = 'UYU'
  wantTo.value = 'buy'

  updateTable()

  openSnack(t('filtersReset') || 'Filtros restablecidos')
}

/** La API contesta en inglés («No results found»): el aviso va en el idioma de la página. */
const rateErrorText = (message: string): string =>
  /no results/i.test(message) ? t('noDataAvailable') : t('errorCargarCotizaciones')

const openSnack = (text: string, timeout = 2000, color = 'green-darken-4') => {
  snackbar.value = true
  snackBarText.value = text
  snackColor.value = color
  setTimeout(() => {
    snackbar.value = false
  }, timeout)
}

const buildExchangeHouseOptions = () => {
  const uniqueOrigins = [...new Set(allItems.value.map((item: ExchangeItem) => item.origin))]
  exchangeHouseOptions.value = uniqueOrigins
    .map((origin: string) => {
      const item = allItems.value.find((i: ExchangeItem) => i.origin === origin)
      return {
        text: item?.localData?.name || origin,
        value: origin,
        website: item?.localData?.website,
      }
    })
    .sort((a, b) => a.text.localeCompare(b.text))
}

const fetchDataForDate = async () => {
  start()
  const date = selectedDate.value
  try {
    const [data, preferentialRates] = await Promise.all([
      apiService.getProcessedExchangeData(date),
      apiService.getPreferentialRates(),
    ])
    preferentialCatalog.value = preferentialRates
    if (data.error) {
      // Handle the new detailed error structure
      let errorMessage = 'Error fetching data'
      const error = data.error as any

      if (typeof error === 'string') {
        errorMessage = error
      } else if (error && typeof error === 'object') {
        // Handle combined error structure
        if ('combined' in error && error.combined) {
          errorMessage = error.combined
        } else if ('message' in error && error.message) {
          errorMessage = error.message
        } else if ('exchange' in error && error.exchange?.message) {
          errorMessage = error.exchange.message
        }
      }

      // Log detailed error information for debugging
      console.error('Detailed API Error:', data.error)
      allItems.value = []
      getData()
      openSnack(rateErrorText(errorMessage), 10000, 'red-darken-3')
    } else {
      allItems.value = data.exchangeData
      buildExchangeHouseOptions()
      getData()
    }
  } catch (error) {
    console.error('API Error for date', date, ':', error)
    // Extract error details using the utility function
    const errorDetails = apiService.extractErrorDetails(error)
    console.error('Extracted error details:', errorDetails)
    openSnack(rateErrorText(errorDetails.message), 10000, 'red-darken-3')
  } finally {
    finish()
  }
}

const updateTable = () => {
  const sourceItems = applyPreferentialRates(
    allItems.value,
    preferentialCatalog.value,
    selectedDate.value,
    code.value,
    amount.value,
    codeWith.value
  )

  // Department membership is matched on the slug, never on the raw string: the
  // houses spell PAYSANDU/PAYSANDÚ (and 3 more) both ways, and an exact match
  // drops every house that chose the other spelling.
  const inSelectedDepartment = (el: ExchangeItem) =>
    !departments.value.length ||
    !el?.localData?.departments.length ||
    departments.value.some(name => departmentsInclude(el.localData!.departments, name))

  if (code.value === 'UYU') {
    items.value = sourceItems.filter(
      el =>
        (!code.value || el.code === codeWith.value) &&
        (!notInterBank.value || !el.isInterBank || onlyInterBank.value.includes(code.value)) &&
        (!notConditional.value || !el.condition) &&
        inSelectedDepartment(el)
    )
  } else {
    items.value = sourceItems.filter(
      el =>
        (!code.value || el.code === code.value) &&
        (!notInterBank.value || !el.isInterBank || onlyInterBank.value.includes(code.value)) &&
        (!notConditional.value || !el.condition) &&
        inSelectedDepartment(el)
    )
  }

  // Apply exchange house filter if one is selected
  if (selectedExchangeHouse.value && selectedExchangeHouse.value.length > 0) {
    const selectedOrigins = selectedExchangeHouse.value.map(item =>
      typeof item === 'object' ? item.value : item
    )
    items.value = items.value.filter(el => selectedOrigins.includes(el.origin))
  }

  if (codeWith.value && codeWith.value !== 'UYU') {
    const codeOrigins: any = {}
    items.value = items.value
      .filter(el => {
        if (code.value === 'UYU') return true
        const f = sourceItems.find(
          e => e.origin === el.origin && e.code === codeWith.value && e.type === el.type
        )
        codeOrigins[el.origin + (el.type ? el.type : '')] = f
        return f !== undefined
      })
      .map(e => {
        const el = { ...e }
        if (code.value === 'UYU') {
          el.sell = 1 / e.buy
          el.buy = 1 / e.sell
        } else {
          const f = codeOrigins[el.origin + (el.type ? el.type : '')]
          el.sell = e.sell / f.buy
          el.buy = e.buy / f.sell
        }
        return el
      })
  }
  setPrice()
}

const getValueQuery = (value: string | number, key: any) => {
  return value === (df as any)[key] ? undefined : value
}

const setPrice = () => {
  if (amount.value < 0) {
    amount.value = 0
  }

  const query = {
    currency: getValueQuery(code.value, 'code'),
    amount: getValueQuery(amount.value, 'amount'),
    wantTo: getValueQuery(wantTo.value, 'wantTo'),
    location: departments.value.length ? departments.value.join(',') : undefined,
    currency_with: getValueQuery(codeWith.value, 'codeWith'),
    date: getValueQuery(selectedDate.value, 'selectedDate'),
    notInterBank: notInterBank.value ? undefined : 0,
    notConditional: notConditional.value ? 1 : undefined,
    exchangeHouses:
      selectedExchangeHouse.value && selectedExchangeHouse.value.length > 0
        ? selectedExchangeHouse.value.join(',')
        : undefined,
  }

  // Change route
  if (routeHasQuery.value && pageMounted.value) {
    try {
      router.push({ query })
    } catch {
      // Ignore parsing errors for invalid query parameters
    }
  } else {
    routeHasQuery.value = true
  }

  const amountValue = amount.value
  const wantToSell = wantTo.value === 'sell'

  items.value.sort((a, b) => {
    if (wantToSell) {
      if (b.buy === a.buy) return 0
      return b.buy <= a.buy ? -1 : 1
    }
    if (b.sell === a.sell) return 0
    return b.sell <= a.sell ? 1 : -1
  })

  let pos = 1
  items.value = items.value.map((el, index, arr) => {
    if (index !== 0) {
      const prevItem = arr[index - 1]
      if (prevItem) {
        if (wantToSell) {
          if (el.buy !== prevItem.buy) {
            pos++
          }
        } else if (el.sell !== prevItem.sell) {
          pos++
        }
      }
    }
    el.pos = pos
    const sell = amountValue * el.buy
    const buy = amountValue * el.sell
    el.amount = wantToSell ? sell : buy
    el.diff = (((buy - sell) / sell) * 100).toFixed(2)
    return el
  })
  lastPos.value = pos
}

const getData = () => {
  allItems.value.forEach(({ code }) => {
    if (!money.value.includes(code)) {
      money.value.push(code)
    }
  })
  updateTable()
}

/**
 * Extract date from query parameters for server-side use
 * This function works on both server and client side
 */
const getDateFromQuery = () => {
  const query = route.query

  if (query.date && typeof query.date === 'string') {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (dateRegex.test(query.date)) {
      const parsedDate = new Date(query.date)
      if (!Number.isNaN(parsedDate.getTime())) {
        return query.date
      }
    }
  }

  // Return current date if no valid date in query
  return ''
}

// Server-side data fetching for better SEO and initial page load
const { data: initialData } = await useAsyncData(
  'exchange-data',
  async () => {
    // Get date from query parameters for server-side compatibility
    const currentDate = getDateFromQuery()

    try {
      const [result, preferentialRates] = await Promise.all([
        apiService.getProcessedExchangeData(currentDate),
        apiService.getPreferentialRates(),
      ])

      // Also return the query parameters for client-side state initialization
      return {
        ...result,
        preferentialRates,
        queryParams: route.query,
        fetchedDate: currentDate,
      }
    } catch (error) {
      console.error('Server-side data fetching error:', error)
      return {
        localData: [],
        locations: [],
        exchangeData: [],
        preferentialRates: null,
        error: error,
        queryParams: route.query,
        fetchedDate: currentDate,
      }
    }
  },
  {
    server: true,
    default: () => {
      return {
        localData: [],
        locations: [],
        exchangeData: [],
        preferentialRates: null,
        error: null,
        queryParams: {},
        fetchedDate: new Date().toLocaleDateString('en-CA', {
          timeZone: 'America/Montevideo',
        }),
      }
    },
  }
)

// Initialize data from server-side fetch
if (initialData.value && initialData.value.exchangeData) {
  if (initialData.value.error) {
    let errorMessage = 'Error loading initial data'
    const error = initialData.value.error as any

    if (typeof error === 'string') {
      errorMessage = error
    } else if (error && typeof error === 'object') {
      if ('combined' in error && error.combined) {
        errorMessage = error.combined
      } else if ('message' in error && error.message) {
        errorMessage = error.message
      }
    }

    openSnack(rateErrorText(errorMessage), 10000, 'red-darken-3')
  }

  // Set the data
  allItems.value = initialData.value.exchangeData
  preferentialCatalog.value = initialData.value.preferentialRates
  locations.value = initialData.value.locations || ['TODOS', 'MONTEVIDEO']

  // Set the date if it was fetched from query params
  if (initialData.value.fetchedDate) {
    selectedDate.value = initialData.value.fetchedDate

    // Mark as manually selected if different from today
    const today = new Date().toLocaleDateString('en-CA', {
      timeZone: 'America/Montevideo',
    })
    if (initialData.value.fetchedDate !== today) {
      isDateManuallySelected.value = true
    }
  }

  // Apply filters before the first render on both server and client. Waiting
  // until onMounted would render the default USD 100 table during SSR and then
  // replace it with the URL amount, causing a hydration mismatch.
  applyServerSideQueryParams(initialData.value.queryParams)

  buildExchangeHouseOptions()
  getData()
}

/**
 * Validate and sanitize query parameter values
 * @param value - The query parameter value to validate
 * @param type - The expected type of the parameter
 * @param allowedValues - Array of allowed values for enum-like parameters
 * @returns The sanitized value or null if invalid
 */
function validateQueryParam(
  value: any,
  type: 'string' | 'number' | 'boolean' | 'date',
  allowedValues?: string[]
): any {
  if (value === undefined || value === null) return null

  try {
    switch (type) {
      case 'string':
        if (typeof value === 'string') {
          const sanitized = value.trim().toUpperCase()
          if (allowedValues && !allowedValues.includes(sanitized)) {
            return null
          }
          return sanitized
        }
        break

      case 'number':
        const numValue = typeof value === 'string' ? Number.parseFloat(value) : value
        if (!Number.isNaN(numValue) && numValue >= 0) {
          return numValue
        }
        break

      case 'boolean':
        if (value === '1' || value === 'true' || value === true) return true
        if (value === '0' || value === 'false' || value === false) return false
        break

      case 'date':
        if (typeof value === 'string') {
          const dateRegex = /^\d{4}-\d{2}-\d{2}$/
          if (dateRegex.test(value)) {
            const parsedDate = new Date(value)
            if (!Number.isNaN(parsedDate.getTime())) {
              return value
            }
          }
        }
        break
    }
  } catch (error) {
    console.error('Error validating query parameter:', error)
  }

  return null
}

/**
 * Apply query parameters from server-side data
 * This function applies query parameters that were passed from server-side
 */
function applyServerSideQueryParams(queryParams: any) {
  if (!queryParams || typeof queryParams !== 'object') return

  try {
    // Apply non-date parameters (date is already handled in server fetch)

    // Currency settings
    const currencyCode = validateQueryParam(queryParams.currency, 'string', money.value)
    if (currencyCode) {
      code.value = currencyCode
    }

    const currencyWithCode = validateQueryParam(queryParams.currency_with, 'string', money.value)
    if (currencyWithCode) {
      codeWith.value = currencyWithCode
    }

    // Amount setting
    const amountValue = validateQueryParam(queryParams.amount, 'number')
    if (amountValue !== null) {
      amount.value = amountValue
    }

    // Want to buy/sell setting
    const wantToValue = validateQueryParam(queryParams.wantTo, 'string', ['BUY', 'SELL'])
    if (wantToValue) {
      wantTo.value = wantToValue.toLowerCase() as 'buy' | 'sell'
    }

    // Location setting
    const departmentValues = parseDepartments(queryParams.location)
    if (departmentValues) {
      departments.value = departmentValues
    }

    // Filter settings
    const notInterBankValue = validateQueryParam(queryParams.notInterBank, 'boolean')
    if (notInterBankValue !== null) {
      notInterBank.value = notInterBankValue
    }

    const notConditionalValue = validateQueryParam(queryParams.notConditional, 'boolean')
    if (notConditionalValue !== null) {
      notConditional.value = notConditionalValue
    }

    // Geolocation coordinates (if provided)
    const latValue = validateQueryParam(queryParams.lat, 'number')
    const lngValue = validateQueryParam(queryParams.lng, 'number')
    if (latValue !== null && lngValue !== null) {
      latitude.value = latValue
      longitude.value = lngValue
      enableDistance.value = true
    }

    // Mark that route has query parameters
    if (Object.keys(queryParams).length > 0) {
      routeHasQuery.value = true
    }
  } catch (error) {
    console.error('Error applying server-side query parameters:', error)
  }
}

/**
 * Load and apply data from route query parameters (client-side)
 * This function reads URL query parameters and sets component state accordingly
 */
const loadDataFromQueryParams = () => {
  const query = route.query

  try {
    // Currency settings
    const currencyCode = validateQueryParam(query.currency, 'string', money.value)
    if (currencyCode) {
      code.value = currencyCode
    }

    const currencyWithCode = validateQueryParam(query.currency_with, 'string', money.value)
    if (currencyWithCode) {
      codeWith.value = currencyWithCode
    }

    // Amount setting
    const amountValue = validateQueryParam(query.amount, 'number')
    if (amountValue !== null) {
      amount.value = amountValue
    }

    // Want to buy/sell setting
    const wantToValue = validateQueryParam(query.wantTo, 'string', ['BUY', 'SELL'])
    if (wantToValue) {
      wantTo.value = wantToValue.toLowerCase() as 'buy' | 'sell'
    }

    // Location setting
    const departmentValues = parseDepartments(query.location)
    if (departmentValues) {
      departments.value = departmentValues
    }

    // Date setting (for client-side navigation)
    const dateValue = validateQueryParam(query.date, 'date')
    if (dateValue && dateValue !== selectedDate.value) {
      selectedDate.value = dateValue
      isDateManuallySelected.value = true
    }

    // Filter settings
    const notInterBankValue = validateQueryParam(query.notInterBank, 'boolean')
    if (notInterBankValue !== null) {
      notInterBank.value = notInterBankValue
    }

    const notConditionalValue = validateQueryParam(query.notConditional, 'boolean')
    if (notConditionalValue !== null) {
      notConditional.value = notConditionalValue
    }

    // Exchange houses filter
    if (query.exchangeHouses && typeof query.exchangeHouses === 'string') {
      const exchangeHousesArray = query.exchangeHouses.split(',').filter(Boolean)
      if (exchangeHousesArray.length > 0) {
        // Set selected exchange houses (will be validated after data loads)
        nextTick(() => {
          const validExchangeHouses = exchangeHousesArray
            .map(origin => {
              const option = exchangeHouseOptions.value.find(opt => opt.value === origin)
              return option ? option : null
            })
            .filter(Boolean) as ExchangeHouseOption[]

          if (validExchangeHouses.length > 0) {
            selectedExchangeHouse.value = validExchangeHouses
          }
        })
      }
    }

    // Geolocation coordinates (if provided)
    const latValue = validateQueryParam(query.lat, 'number')
    const lngValue = validateQueryParam(query.lng, 'number')
    if (latValue !== null && lngValue !== null) {
      latitude.value = latValue
      longitude.value = lngValue
      enableDistance.value = true
    }

    // Mark that route has query parameters
    if (Object.keys(query).length > 0) {
      routeHasQuery.value = true
    }

    // Update table if data is already loaded
    if (allItems.value.length > 0) {
      updateTable()
    }
  } catch (error) {
    console.error('Error loading data from query parameters:', error)
    openSnack('Error al cargar parámetros de la URL', 5000, 'deep-orange-darken-4')
  }
}

// Lifecycle hooks
onMounted(() => {
  // Initialize date values on client side to prevent hydration mismatch
  const currentDate = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Montevideo',
  })
  // Only set default date if not already set from server-side data
  if (!selectedDate.value) {
    selectedDate.value = currentDate
  }

  // Apply server-side query parameters first
  if (initialData.value?.queryParams) {
    applyServerSideQueryParams(initialData.value.queryParams)
  }

  // Then load any additional client-side query parameters
  loadDataFromQueryParams()

  pageMounted.value = true
})

// Structured Data for SEO. A @graph so the WebApplication ships alongside a
// BreadcrumbList that places /avanzado in the crawl trail (it previously had
// neither a breadcrumb nor a self-canonical, so Google could fold it into "/").
const advancedCanonical = 'https://cambio-uruguay.com/avanzado'
const structuredData = computed(() => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: t('seo.advancedTitle'),
      description: t('seo.advancedDescription'),
      url: advancedCanonical,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'All',
      offers: {
        '@type': 'Offer',
        description: t('seo.advancedDescription'),
        price: '0',
        priceCurrency: 'USD',
      },
      author: {
        '@type': 'Person',
        name: 'Eduardo Airaudo',
        url: 'https://www.linkedin.com/in/eairaudo/',
        sameAs: ['https://www.linkedin.com/in/eairaudo/', 'https://github.com/eduair94'],
      },
      publisher: {
        '@type': 'Organization',
        name: 'Cambio Uruguay',
        url: 'https://cambio-uruguay.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://cambio-uruguay.com/img/logo.png',
        },
        sameAs: [...ORGANIZATION_SAME_AS],
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Montevideo',
          addressLocality: 'Montevideo',
          addressRegion: 'Montevideo',
          postalCode: '11000',
          addressCountry: 'UY',
        },
      },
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
        { '@type': 'ListItem', position: 2, name: t('avanzado'), item: advancedCanonical },
      ],
    },
  ],
}))

useHead({
  link: [{ rel: 'canonical', href: advancedCanonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify(structuredData.value),
    },
  ],
})

// SEO Configuration with multilingual support. Own title/description (NOT the
// homepage's seo.home* keys) so /avanzado doesn't duplicate "/" in the SERP —
// they share the same query intent but must be distinct pages. og:url is this
// page's own canonical, not the homepage (filter query params don't fork it).
useSeoMeta({
  title: () => t('seo.advancedTitle'),
  description: () => t('seo.advancedDescription'),
  keywords: () => t('seo.homeKeywords'),
  ogTitle: () => t('seo.advancedTitle'),
  ogDescription: () => t('seo.advancedDescription'),
  ogType: 'website',
  ogUrl: 'https://cambio-uruguay.com/avanzado',
  twitterCard: 'summary_large_image',
  twitterTitle: () => t('seo.advancedTitle'),
  twitterDescription: () => t('seo.advancedDescription'),
  ogImageAlt: () => t('seo.advancedTitle'),
  twitterImageAlt: () => t('seo.advancedTitle'),
})

// Branded, copyright-free OG image generated server-side (page had no image).
defineOgImageComponent('Cambio', {
  title: () => t('avanzado'),
  subtitle: () => t('seo.advancedDescription'),
  tag: () => t('avanzado'),
  locale: locale.value as 'es' | 'en' | 'pt',
})
</script>

<style scoped>
.advanced-guide {
  display: grid;
  gap: 8px;
  padding-left: 20px;
  margin: 0;
}

.preferential-methodology {
  border-color: rgba(77, 182, 172, 0.35);
  background:
    linear-gradient(135deg, rgba(0, 105, 92, 0.12), transparent 56%), rgb(var(--v-theme-surface));
}
</style>
