<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Autos usados' },
      ]"
      class="px-0 mb-2"
    />
    <header class="mb-6">
      <h1 class="cu-page-title mb-2">Autos usados en venta en Uruguay</h1>
      <DirectoryLead>
        Los avisos de autos usados de Mercado Libre, Facebook Marketplace, Clasiautos y las webs de
        automotoras en un solo buscador, con el precio en dólares, los kilómetros y la comparación
        contra autos iguales.
        <template v-if="data">
          Hoy hay {{ data.coverage.listings.toLocaleString('es-UY') }} avisos vigentes; última
          lectura el {{ formatCarDate(data.coverage.lastReadAt) }}. {{ marketLead }}
        </template>
        <template #links>
          <!-- De dónde salen los avisos y cuántos aporta cada fuente, en un popup: la sección «Cómo
           leer estos datos» queda debajo de una lista que crece al bajar. -->
          <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
        </template>
      </DirectoryLead>
      <!-- Las oportunidades y "¿el auto tiene deudas?" están en la barra "En esta sección". -->
      <div class="cars-header-actions">
        <CarsCompareLink />
        <!-- Los autos guardados desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
        <DirectorySavedButton
          :count="review.savedCount.value"
          class="cars-saved-link"
          @click="review.savedOpen.value = true"
        />
      </div>
    </header>

    <!--
      En mobile los filtros son un cajón que se teletransporta al body, así que vive FUERA
      de la grilla: adentro de la celda del layout, el vnode del diálogo se parcheaba contra
      una celda que en mobile no se renderiza y Vue moría en `shouldUpdateComponent`
      ("Cannot read properties of null (reading 'emitsOptions')"), con el botón sin abrir nada.
      Nunca hay dos: o está el cajón, o está la columna.
    -->
    <CarsFilters
      v-if="smAndDown"
      v-model:open="filtersOpen"
      :query="query"
      :facets="data?.facets ?? emptyFacets"
      mobile
      :total="data?.total ?? null"
      @apply="update"
    />

    <CarsSidebarLayout>
      <template #filters>
        <CarsFilters
          v-if="!smAndDown"
          :query="query"
          :facets="data?.facets ?? emptyFacets"
          :total="data?.total ?? null"
          @apply="update"
        />
      </template>
      <template #default>
        <DirectoryToolbar
          v-if="smAndDown"
          :sort="query.sort"
          :items="sortItems"
          :active-count="filterChips.length"
          :open="filtersOpen"
          assistant="autos"
          :assistant-filters="filterChips.map(chip => chip.label)"
          @open="filtersOpen = true"
          @update:sort="value => update({ ...query, sort: value as CarSort, page: 1 })"
        />
        <DirectoryFilterChips
          :chips="filterChips"
          @remove="chip => update(carsQueryWithout(query, chip.keys))"
          @clear="update(normalizeCarsQuery({ sort: query.sort }))"
        />
        <!-- Sin filtros puestos: volver a una búsqueda reciente con un toque. Arriba del contador,
             como en el comp aprobado: es lo primero que alguien que vuelve quiere tocar. -->
        <DirectoryRecentSearches
          v-if="!filterChips.length"
          :searches="recent"
          noun="aviso"
          noun-plural="avisos"
          @select="params => update(normalizeCarsQuery(params))"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
          <h2 id="cars-results" class="text-h6 mb-0 cars-anchor" aria-live="polite">
            {{
              searching
                ? 'Buscando avisos…'
                : data
                  ? `${data.total.toLocaleString('es-UY')} avisos`
                  : 'Avisos'
            }}
          </h2>
          <div class="d-flex align-center ga-3">
            <RentalAlertButton
              kind="car-search"
              :filters="carsQueryParams(query)"
              :compact="smAndDown"
              notify
            />
            <VSelect
              v-if="!smAndDown"
              :model-value="query.sort"
              :items="sortItems"
              label="Ordenar"
              density="compact"
              variant="outlined"
              hide-details
              class="cars-sort"
              @update:model-value="value => update({ ...query, sort: value, page: 1 })"
            />
          </div>
        </div>

        <VAlert v-if="error" type="warning" variant="outlined" class="mb-4">
          El directorio se está actualizando. Probá de nuevo en unos minutos.
        </VAlert>
        <!--
          Mientras llega la respuesta de los filtros nuevos, lo que hay en pantalla es de la búsqueda
          ANTERIOR: se atenúa y no se afirma nada de ella. Sin esto, cambiar de filtro mostraba un
          segundo los autos (o el «No hay avisos») de la búsqueda de antes bajo los chips nuevos.
        -->
        <!-- Lo que se dice del seguro de los híbridos, medido (docs/app/AUTOS.md, «Costo de tenerlo»). -->
        <VAlert v-if="hybridInsurance" type="info" class="mb-4" data-testid="cars-hybrid-insurance">
          <strong>¿El seguro de un híbrido es más caro?</strong> {{ hybridInsurance }} Son pocos
          casos: cotizalo antes de señar.
        </VAlert>
        <div v-if="searching && !data?.items.length" class="cars-grid mb-4">
          <DirectoryListingSkeleton shape="listing" label="Buscando autos…" />
        </div>
        <EmptyResults
          v-else-if="noResults"
          art="autos"
          :title="
            filterChips.length ? 'Ningún aviso con estos filtros' : 'No hay avisos publicados ahora'
          "
          :suggestions="relaxSuggestions"
          :clearable="filterChips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          class="mb-4"
          @remove="key => removeChip(key)"
          @clear="update(normalizeCarsQuery({ sort: query.sort }))"
        >
          <template v-if="filterChips.length">
            Sacá un filtro y mirá cuántos aparecen: el año, el precio y los kilómetros son los que
            más recortan.
          </template>
        </EmptyResults>
        <AssistantCta
          v-if="noResults"
          topic="autos"
          :filters="filterChips.map(chip => chip.label)"
          class="mb-4"
        />

        <DirectoryUnavailableNotice :review="review" />
        <DirectoryHiddenNotice
          v-if="data?.items.length"
          :items="review.hidden.items.value"
          @restore="review.hidden.remove"
          @restore-all="review.hidden.clear"
        />
        <DirectoryResultsLoading
          v-if="data?.items.length"
          :busy="searching"
          label="Buscando autos…"
        >
          <div ref="resultsList" class="cars-grid">
            <AssistantCta
              topic="autos"
              :filters="filterChips.map(chip => chip.label)"
              class="cu-feed-aside"
            />
            <FeedEdge :feed="feed" edge="top" />
            <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
            <template v-for="(car, index) in feed.items" :key="car.key">
              <FeedAd :index="index" :feed="feed" />
              <div v-if="review.hidden.has(car.key)" class="d-none" aria-hidden="true" />
              <CarsListingCard
                v-else
                :class="{ 'cu-feed-lead': index === 0 && feed.atStart }"
                :car="car"
                :costs="costs"
                quick-view
                adjust-costs
                @quick-view="review.open(car.key)"
                @use-costs="applyCosts"
              />
            </template>
            <FeedEdge :feed="feed" edge="bottom" />
          </div>
        </DirectoryResultsLoading>

        <FeedControls v-if="data" :feed="feed">
          <template #pagination>
            <VPagination
              v-if="data.total > data.perPage"
              :model-value="query.page"
              :length="pageCount"
              :total-visible="smAndDown ? 1 : 3"
              class="mt-6"
              @update:model-value="page => changePage(page)"
            />
          </template>
        </FeedControls>
        <!-- Para quien compra autos, vende seguros o financia: la mesa de contactos de autos. -->
        <LeadsCta
          vertical="autos"
          :filters="{ brand: query.brand, department: query.department, sellerType: query.seller }"
          :context="leadsContext"
          placement="autos-usados"
          class="mt-6"
        />
      </template>
    </CarsSidebarLayout>

    <!-- Se descarga recién la primera vez que alguien toca una foto. -->
    <LazyCarsQuickView
      v-if="review.used.value"
      :review="review"
      :offset="feed.offset"
      :costs="costs"
      @use-costs="applyCosts"
    />
    <DirectorySavedPanel
      v-if="review.marks"
      v-model:open="review.savedOpen.value"
      :marks="review.marks"
      :item-to="carPath"
      icon="mdi-car-outline"
      :compare="carCompare"
      :states="review.availability?.states.value"
    />

    <CarsDirectoryMarket
      v-if="market || browseFacets"
      :summary="market"
      :facets="browseFacets"
      :total="data?.coverage.listings ?? null"
      @apply="applyShortcut"
    />

    <section v-if="data?.coverage.models.length" class="cu-gap-above">
      <h2 class="text-h5 mb-3">Precios por modelo</h2>
      <p class="text-body-2 mb-3">
        Cuánto se pide por cada modelo según el año y la versión, con el rango central de los
        avisos.
      </p>
      <div class="d-flex flex-wrap ga-2">
        <VBtn
          v-for="model in data.coverage.models.slice(0, 40)"
          :key="model.slug"
          size="small"
          variant="outlined"
          :to="localePath(carMarketPath(model.slug))"
        >
          {{ model.brand }} {{ model.model }} ({{ model.listings }})
        </VBtn>
      </div>
    </section>

    <section id="como-leer" class="cu-gap-above">
      <h2 class="text-h5 mb-3">Cómo leer estos datos</h2>
      <ul class="text-body-1 pl-5">
        <li>Son precios <strong>pedidos</strong> en avisos, no precios de venta cerrados.</li>
        <li>
          Las fuentes son Mercado Libre, que concentra la gran mayoría de los avisos del país,
          Facebook Marketplace, los clasificados Clasiautos y Dueño Directo, y las webs de Car One,
          Carper, Julio Automóviles, Shopping de Autos, Usados Fidocar y Motorlider. El conteo es de
          avisos vistos, no de autos en venta en Uruguay.
        </li>
        <li>
          Cómo está el mercado hoy —precios, qué modelo pierde más valor por año, qué se compra con
          cada presupuesto— está en el
          <NuxtLink :to="localePath(CAR_REPORT_PATH)">informe del mercado</NuxtLink>. Si no sabés
          qué modelo te conviene, el
          <NuxtLink :to="localePath(CAR_ADVISOR_PATH)">asesor de compra</NuxtLink> te dice qué año
          te alcanza, cuánto sale tenerlo y cuánto cuestan sus repuestos, y las
          <NuxtLink :to="localePath(CAR_QUESTIONS_PATH)">preguntas de quien compra</NuxtLink> ya
          están contestadas con los avisos de hoy. Si vas a vender, el
          <NuxtLink :to="localePath(CAR_VALUATION_PATH)">tasador</NuxtLink> te dice cuánto se pide
          hoy por el tuyo y la
          <NuxtLink :to="localePath(CAR_SELL_PATH)">guía para vender</NuxtLink>, qué suma y qué
          resta en el precio.
        </li>
        <li>
          Los avisos cuyo vendedor declara deuda, choque, recupero de seguro o papeles pendientes
          tienen su propia lista:
          <NuxtLink :to="localePath(CAR_RISKS_PATH)">autos con deuda o chocados</NuxtLink>, con la
          cita del aviso y cuánto menos piden que el mismo auto sin declarar nada.
        </li>
        <li v-if="sourceLine">Avisos vigentes por fuente: {{ sourceLine }}. {{ duplicateNote }}</li>
        <li>{{ FACEBOOK_CURRENCY_NOTE }}</li>
        <li>"Visto por primera vez" es la fecha en que leímos el aviso, no la de publicación.</li>
        <li>
          Los kilómetros son los que declara quien vende. Los valores de relleno (1, 111.111…) se
          muestran como "km no informado".
        </li>
        <li>
          Los avisos en pesos se muestran en pesos; el filtro en dólares usa la cotización del día.
        </li>
      </ul>
    </section>
    <!-- :ad="false": el directorio ya lleva su unidad en la grilla (tests/unit/feedAd.test.ts). -->
    <FaqSection
      v-if="faq.length"
      :items="faq"
      heading="Preguntas frecuentes"
      :expanded="true"
      :ad="false"
    />
    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Son precios pedidos en avisos, no precios de venta cerrados. El conteo es de avisos vistos, no de autos en venta en Uruguay."
      :total="data ? data.coverage.listings.toLocaleString('es-UY') : ''"
      total-label="Avisos vigentes"
      :total-note="
        data?.coverage.lastReadAt
          ? `Última lectura el ${formatCarDate(data.coverage.lastReadAt)}`
          : undefined
      "
      unavailable="El directorio se está actualizando. Probá de nuevo en unos minutos."
      :sources="coverageRows"
      :notes="coverageNotes"
    />
    <RentalAlertDialogHost />
  </VContainer>
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { CAR_RISKS_PATH } from '~/utils/carsRisk'
import { directoryPageCount } from '~/utils/pageWithinResults'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { CAR_ADVISOR_PATH } from '~/utils/carAdvisorFigures'
import { CAR_QUESTIONS_PATH } from '~/utils/carQuestions'
import { CAR_REPORT_PATH, type CarReportResponse } from '~/utils/carsReport'
import {
  carsDirectoryFaq,
  carsDirectoryFresh,
  carsDirectoryLead,
  carsDirectorySummary,
} from '~/utils/carsDirectorySummary'
import { CAR_COMPARISON_LIMIT, carComparisonLocation } from '~/utils/carComparison'
import { CAR_SELL_PATH, CAR_VALUATION_PATH } from '~/utils/carsValuation'
import {
  CARS_PATH,
  carCostsShapeList,
  carMarketPath,
  carPath,
  carsCostPreference,
  carsFiltered,
  carsFilterChips,
  carsListKey,
  carsQueryParams,
  carsQueryWithout,
  formatCarDate,
  formatCarKm,
  formatCarPrice,
  normalizeCarsQuery,
  type CarSort,
  type CarsQuery,
  type CarsResponse,
  CAR_SORTS,
  CAR_TRACKED_VALUES,
} from '~/utils/cars'
import { carInsuranceFuelClaim, type CarCostPreference } from '~/utils/carOwnership'
import type { PublicCarListing } from '~/utils/carsPublic'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco (layouts/default.vue, `.container_custom--wide`).
definePageMeta({ wide: true })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
// El cajón es sólo de mobile: si la ventana crece con él abierto, los filtros ya están
// a la vista en la columna y un diálogo encima no tendría a qué volver.
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
const emptyFacets = {
  brands: [],
  models: [],
  departments: [],
  sources: [],
  bodies: [],
  sizes: [],
  saleSpeeds: [],
  partsEases: [],
  partsCosts: [],
}
// `short` es lo que dice el boton de la barra en mobile; `title`, lo que dice el menu.
const sortItems: Array<{ title: string; value: CarSort; short: string }> = [
  { title: 'Vistos más recientemente', value: 'recent', short: 'Más recientes' },
  { title: 'Menor precio', value: 'price_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'price_desc', short: 'Mayor precio' },
  { title: 'Menos kilómetros', value: 'km_asc', short: 'Menos km' },
  { title: 'Más nuevos', value: 'year_desc', short: 'Más nuevos' },
  { title: 'Menor consumo', value: 'consumption_asc', short: 'Menor consumo' },
  { title: 'Menor costo de tenerlo', value: 'cost_asc', short: 'Menor costo' },
  { title: 'Menor patente', value: 'patente_asc', short: 'Menor patente' },
  {
    title: 'Más cerca de lo que pagaría una automotora',
    value: 'dealer_gap',
    short: 'Vs. automotora',
  },
  { title: 'Se venden más rápido', value: 'sale_fast', short: 'Venta rápida' },
  {
    title: 'Repuestos más fáciles de conseguir',
    value: 'parts_easy',
    short: 'Repuestos fáciles',
  },
  { title: 'Repuestos más baratos', value: 'parts_cheap', short: 'Repuestos baratos' },
]

const query = computed(() => normalizeCarsQuery(route.query as Record<string, unknown>))
const costs = computed(() => carsCostPreference(query.value))
const costPreference = useCarCostPreference()
onMounted(() => {
  watch(
    costs,
    next => {
      // La zona es de la persona, no de la lista: los filtros no la borran.
      const zone = costPreference.value?.zone
      costPreference.value = { ...next, ...(zone && { zone }) }
    },
    { immediate: true }
  )
})
// La invitación del final (experimento A/B `seguimiento`) ofrece la alerta de ESTA búsqueda.
declareFollowUpAlert(() => ({
  kind: 'car-search',
  filters: carsQueryParams(query.value),
  hasHost: true,
}))
// El mercado en números sale del MISMO informe que /mercado-de-autos-usados-uruguay, en paralelo
// con el catálogo y con un tope corto: si tarda o falla, el bloque no se dibuja y la lista sí.
// `transform` deja en el payload sólo el resumen (unos 3 KB), no el informe entero.
/** La consulta como texto: la misma búsqueda da la misma clave, la página incluida. */
const queryKey = (value: CarsQuery) => JSON.stringify(carsQueryParams(value))
const [{ data, error }, { data: marketSummary }] = await Promise.all([
  useAsyncData(
    'cars-directory',
    () => {
      // La clave se toma al PEDIR, no al recibir: es la de la búsqueda que trae esta respuesta.
      const requested = queryKey(query.value)
      return $fetch<CarsResponse>('/api/cars', { query: carsQueryParams(query.value) }).then(
        response => ({ ...response, requested })
      )
    },
    { watch: [query] }
  ),
  useAsyncData(
    'cars-directory-market',
    () =>
      $fetch<CarReportResponse>('/api/car-report', { timeout: 2500, retry: 0 }).catch(() => null),
    { transform: carsDirectorySummary }
  ),
])

/** Lo que está en pantalla es de otra búsqueda: la de ahora todavía no llegó. */
const searching = computed(
  () => !!data.value && !error.value && data.value.requested !== queryKey(query.value)
)

/** Sólo junto a un catálogo de la misma época: las dos fechas vienen del payload. */
const market = computed(() =>
  carsDirectoryFresh(marketSummary.value, data.value?.generatedAt)
    ? (marketSummary.value ?? null)
    : null
)
const marketLead = computed(() => (market.value ? carsDirectoryLead(market.value) : ''))
const faq = computed(() => carsDirectoryFaq(market.value, data.value?.coverage ?? null))
/** Los conteos por departamento y carrocería son del catálogo entero sólo sin filtros puestos. */
const browseFacets = computed(() =>
  data.value && !carsFiltered(query.value)
    ? { departments: data.value.facets.departments, bodies: data.value.facets.bodies }
    : null
)

const pageCount = computed(() =>
  data.value ? directoryPageCount(data.value.total, data.value.perPage) : 1
)
usePageWithinResults({
  page: () => query.value.page,
  // Sólo el total de la búsqueda de AHORA (ni el de la anterior mientras llega, ni el de un error).
  total: () => (data.value?.requested === queryKey(query.value) ? data.value.total : null),
  perPage: () => data.value?.perPage ?? 24,
})
// "Cargar más al bajar" (composables/useInfiniteFeed.ts): la grilla recorre `feed.items`.
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<PublicCarListing>({
  id: 'autos',
  itemKey: car => car.key,
  list: resultsList,
  items: () => data.value?.items ?? [],
  page: () => query.value.page,
  pageCount: () => pageCount.value,
  perPage: () => data.value?.perPage ?? 24,
  resetKey: () => carsListKey(query.value),
  fetchPage: (page, signal) =>
    $fetch<CarsResponse>('/api/cars', {
      query: carsQueryParams({ ...query.value, page }),
      signal,
    }).then(response => response.items),
  enabled: () => !error.value,
  goToPage: changePage,
  anchorId: 'cars-results',
})

/** Los filtros puestos, uno por chip, para poder sacarlos de a uno sin abrir el cajón. */
const { unit: economyUnit } = useCarEconomyUnit()
const filterChips = computed(() =>
  carsFilterChips(query.value, data.value?.facets, economyUnit.value)
)
/** La búsqueda de ahora no trajo nada (ni es la anterior que se está reemplazando). */
const noResults = computed(
  () => !!data.value && !data.value.items.length && !searching.value && !error.value
)
/** Sin resultados: cuántos avisos vuelven sacando cada filtro (sólo se cuenta en ese caso). */
const relaxSuggestions = useRelaxCounts({
  active: () => noResults.value,
  chips: () => filterChips.value,
  count: (keys, signal) =>
    $fetch<CarsResponse>('/api/cars', {
      query: carsQueryParams(carsQueryWithout(query.value, keys)),
      signal,
    }).then(response => response.total),
})
function removeChip(key: string) {
  const chip = filterChips.value.find(item => item.key === key)
  if (chip) update(carsQueryWithout(query.value, chip.keys))
}

/*
 * Búsquedas recientes (utils/recentSearches.ts): cada búsqueda con filtros que llega se recuerda,
 * con su etiqueta de chips y cuántos avisos había, para volver sin rearmarla.
 */
const recent = useRecentSearches('autos')
watch(
  () => [data.value?.requested, filterChips.value] as const,
  () => {
    if (!data.value || searching.value || error.value || !filterChips.value.length) return
    recent.remember({
      params: carsQueryParams({ ...query.value, page: 1 }),
      label: filterChips.value.map(chip => chip.label).join(' · '),
      total: data.value.total,
    })
  },
  { immediate: true }
)

/*
 * Vista rápida: el aviso abierto se sigue por su CLAVE, como en alquileres. Con el modo repaso
 * (docs/app/MODO_REPASO.md) ocultar un aviso achica la lista, y la misma posición pasaría a ser
 * otro aviso sin avisar.
 */
const review = useDirectoryReview<PublicCarListing>({
  feed: 'autos',
  all: () => feed.items,
  total: () => data.value?.total,
  keyOf: car => car.key,
  snapshot: car => ({
    key: car.key,
    title: car.title,
    price: formatCarPrice(car),
    picture: car.picture || null,
    meta: [String(car.year), formatCarKm(car.km)].filter(Boolean).join(' · '),
  }),
  cardAttribute: 'data-car-key',
  // Otra búsqueda es otra lista.
  resetOn: query,
  offset: () => feed.offset,
})
/** Los guardados se comparan en /autos-usados-uruguay/comparar, de a tres. */
const carCompare = { limit: CAR_COMPARISON_LIMIT, location: carComparisonLocation }

const sourceLine = computed(() =>
  (data.value?.coverage.sources ?? [])
    .filter(source => source.listings > 0)
    .map(source => `${source.name} ${source.listings.toLocaleString('es-UY')}`)
    .join(' · ')
)
const duplicateCount = computed(() =>
  (data.value?.coverage.sources ?? []).reduce((sum, source) => sum + source.duplicates, 0)
)
/** Lo mismo en «Cómo leer estos datos» y en el popup de fuentes: se escribe una vez. */
const duplicateNote = computed(() =>
  duplicateCount.value
    ? `${duplicateCount.value.toLocaleString('es-UY')} avisos repetidos entre fuentes (el mismo auto publicado por la automotora en su web y en Mercado Libre) se muestran una sola vez.`
    : ''
)
const FACEBOOK_CURRENCY_NOTE =
  'En Facebook Marketplace la moneda a veces no está escrita: la deducimos comparando con autos iguales y lo marcamos como "moneda estimada".'

// «Fuentes y cobertura» (components/directory/CoverageDialog.vue): una fila por fuente, con lo que
// la corrida publicó de cada una.
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (data.value?.coverage.sources ?? []).map(source => ({ ...source, id: source.source })),
    { number: value => value.toLocaleString('es-UY'), date: formatCarDate }
  )
)
const coverageNotes = computed(() => [duplicateNote.value, FACEBOOK_CURRENCY_NOTE].filter(Boolean))

/** Cambiar de página además sube al comienzo de la lista; ver utils/paginationScroll.ts. */
function changePage(page: number) {
  update({ ...query.value, page })
  scrollToPageTop('cars-results')
}

const track = useTrack()
function update(next: CarsQuery) {
  filtersOpen.value = false
  const params = carsQueryParams(next)
  // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
  // una lista fija; y el orden, si cambió (utils/directoryFilterTracking.ts). La carga de la página
  // no pasa, así que no cuenta.
  trackFilterChanges(track, 'autos', carsQueryParams(query.value), params, {
    values: CAR_TRACKED_VALUES,
  })
  trackSortChange(track, 'autos', query.value.sort, next.sort, CAR_SORTS)
  return router.replace({ query: params })
}

/** La respuesta sale de los avisos y se mueve con ellos; sin muestra no hay nada que decir. */
const hybridInsurance = computed(() => {
  const own = query.value.fuel.includes('hibrido') ? data.value?.insuranceFuel : undefined
  if (!own?.hibrido) return ''
  const electric = own.electrico ? ` ${carInsuranceFuelClaim(own.electrico, 'electrico')}.` : ''
  return `${carInsuranceFuelClaim(own.hibrido, 'hibrido')} por todo riesgo que uno a nafta de su precio.${electric}`
})

/** «Usar en la lista», del desglose de una tarjeta: toda la lista con ese seguro y esos kilómetros. */
function applyCosts({ cover, km }: CarCostPreference) {
  const next = { ...query.value, cover, costKm: km }
  // Los mismos avisos en el mismo orden, con otra cifra: la persona sigue donde estaba. Si el costo
  // filtra u ordena es otra lista, y el feed sube a su comienzo (composables/useScrollToResults.ts).
  update(carCostsShapeList(next) ? { ...next, page: 1 } : next)
}

/** Un atajo del bloque de mercado reemplaza los filtros, conserva el orden y sube a la lista. */
function applyShortcut(params: Record<string, string>) {
  update(normalizeCarsQuery({ ...params, sort: query.value.sort }))
  scrollToPageTop('cars-results')
}

const canonical = `https://cambio-uruguay.com${CARS_PATH}`
const title = 'Autos usados en venta en Uruguay'
const description =
  'Avisos de Mercado Libre, Facebook Marketplace, Clasiautos y automotoras en un buscador: precio en dólares, kilómetros, versión y comparación con iguales.'

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  // Each filter combination is a thin copy of this page: only the base URL is indexed.
  robots: () => (carsFiltered(query.value) ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

useHead({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', name: title, description, url: canonical },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              directoriosHubListItem(2),
              { '@type': 'ListItem', position: 3, name: 'Autos usados', item: canonical },
            ],
          },
        ],
      }),
    },
  ],
})

// «Toyota en Montevideo»: el contexto con el que la mesa de contactos cuenta sus teléfonos.
const leadsContext = computed(() =>
  [
    query.value.brand
      ? query.value.brand.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
      : '',
    query.value.department ? `en ${query.value.department}` : '',
  ]
    .filter(Boolean)
    .join(' ')
)
</script>

<style scoped>
/* «Comparar autos» y, cuando hay, «Guardados»: uno al lado del otro, con el aire del primero. */
.cars-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0 8px;
}
.cars-saved-link {
  margin-top: 8px;
}
.cars-grid {
  display: grid;
  /* En mobile la ficha es una fila a todo el ancho; el minmax recien parte en columnas
     cuando la tarjeta con foto vuelve a tener sentido (ver components/cars/ListingCard.vue). */
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
@media (min-width: 600px) {
  .cars-grid {
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: 16px;
  }
}
.cars-sort {
  max-width: 240px;
}
.cars-anchor {
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista
     queda tapado justo despues de paginar. */
  scroll-margin-top: 84px;
}
</style>
