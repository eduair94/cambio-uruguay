<!--
  La lista del buscador de autos. La montan /autos-usados-uruguay, /autos-0km-uruguay y la página de los
  que ya no se ofrecen (composables/useClosedMode.ts); el estado llega de `useCarsDirectory` y toda
  búsqueda sale por `update`.
-->
<template>
  <!-- Varias raíces a propósito: cada bloque queda como hijo directo del <VContainer> de la página,
       que es donde el layout decide el ancho (DESIGN.md, «The Directory Frame Rule»). -->
  <header v-if="!closed" class="mb-6">
    <slot name="header" />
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
      <!-- Usados, 0 km o los dos juntos. Sólo si hay 0 km para sumar. -->
      <VBtnToggle
        v-if="!closed && (onlyNew || data?.newCars)"
        :model-value="query.estado || USED"
        mandatory
        color="primary"
        class="cars-states cu-btn-grid mb-4"
        aria-label="Qué autos mostrar"
        data-testid="cars-states"
        @update:model-value="changeState"
      >
        <VBtn :value="USED">Usados</VBtn>
        <VBtn value="0km" data-testid="cars-state-0km">0 km</VBtn>
        <VBtn value="todos" data-testid="cars-state-todos">Los dos</VBtn>
      </VBtnToggle>
      <DirectoryToolbar
        v-if="smAndDown"
        :sort="sort.value.value"
        :items="sort.items.value"
        :active-count="filterChips.length"
        :open="filtersOpen"
        :assistant="onlyNew ? undefined : 'autos'"
        :assistant-filters="filterChips.map(chip => chip.label)"
        @open="filtersOpen = true"
        @update:sort="sort.pick"
      />
      <DirectoryFilterChips
        :chips="filterChips"
        @remove="chip => update(carsQueryWithout(query, chip.keys))"
        @clear="clear"
      />
      <!-- Sin filtros puestos: volver a una búsqueda reciente con un toque. Arriba del contador,
           como en el comp aprobado: es lo primero que alguien que vuelve quiere tocar. -->
      <DirectoryRecentSearches
        v-if="!closed && !filterChips.length"
        :searches="recent"
        noun="aviso"
        noun-plural="avisos"
        @select="params => update(normalizeCarsQuery(params))"
      />
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
        <h2 id="cars-results" class="cu-block-title mb-0 cars-anchor" aria-live="polite">
          {{
            searching
              ? 'Buscando avisos…'
              : data
                ? `${data.total.toLocaleString('es-UY')} avisos`
                : 'Avisos'
          }}
        </h2>
        <div class="d-flex align-center ga-3">
          <DirectorySavedButton
            v-if="closed"
            :count="review.savedCount.value"
            @click="review.savedOpen.value = true"
          />
          <!-- Las alertas leen el catálogo de usados: en los 0 km no hay qué avisar. -->
          <RentalAlertButton
            v-if="!onlyNew && !closed"
            kind="car-search"
            :filters="alertFilters"
            :compact="smAndDown"
            notify
          />
          <VSelect
            v-if="!smAndDown"
            :model-value="sort.value.value"
            :items="[...sort.items.value]"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            class="cars-sort"
            @update:model-value="sort.pick"
          />
        </div>
      </div>

      <VAlert v-if="failed" type="warning" variant="outlined" class="mb-4">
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
      <div v-if="searching && !data?.items.length" class="cu-listing-grid mb-4">
        <DirectoryListingSkeleton shape="listing" label="Buscando autos…" />
      </div>
      <EmptyResults
        v-else-if="noResults"
        art="autos"
        :title="filterCount ? 'Ningún aviso con estos filtros' : 'No hay avisos publicados ahora'"
        :suggestions="relaxSuggestions"
        :clearable="filterCount > 1"
        noun="aviso"
        noun-plural="avisos"
        class="mb-4"
        @remove="key => removeChip(key)"
        @clear="clear"
      >
        <template v-if="filterChips.length">
          Sacá un filtro y mirá cuántos aparecen{{
            onlyNew ? '.' : ': el año, el precio y los kilómetros son los que más recortan.'
          }}
        </template>
        <template v-if="!onlyNew && !closed" #actions>
          <DirectorySearchAlert kind="car-search" :filters="alertFilters" when-found />
        </template>
      </EmptyResults>
      <AssistantCta
        v-if="noResults && !onlyNew"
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
      <DirectoryResultsLoading v-if="data?.items.length" :busy="searching" label="Buscando autos…">
        <div ref="resultsList" class="cu-listing-grid">
          <AssistantCta
            v-if="!onlyNew"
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
              :eager="index === 0 && feed.atStart"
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
        v-if="!onlyNew"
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

  <slot />

  <RentalAlertDialogHost />
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { directoryPageCount } from '~/utils/pageWithinResults'
import { CAR_COMPARISON_LIMIT, carComparisonLocation } from '~/utils/carComparison'
import {
  CAR_NEW_SORTS,
  carCostsShapeList,
  carPath,
  carsCostPreference,
  carsFilterChips,
  carsQueryCleared,
  carsQueryParams,
  carsQueryWithout,
  formatCarKm,
  formatCarPrice,
  normalizeCarsQuery,
  type CarSort,
  type CarListing,
  type CarsQuery,
  type CarsResponse,
  carYearText,
} from '~/utils/cars'
import { carInsuranceFuelClaim, type CarCostPreference } from '~/utils/carOwnership'

const props = defineProps<{
  query: CarsQuery
  data: CarsResponse | null | undefined
  /** La última lectura falló. */
  failed: boolean
  /** Lo que está en pantalla es de otra búsqueda. */
  searching: boolean
}>()
const emit = defineEmits<{ update: [query: CarsQuery] }>()

const { smAndDown } = useDisplay()
/** Los que ya no se ofrecen: el mismo buscador, sin lo que sirve para comprar (alertas, comparador). */
const closed = useClosed()
const load = carsLoader(closed)
const filtersOpen = ref(false)
// El cajón es sólo de mobile: si la ventana crece con él abierto, los filtros ya están
// a la vista en la columna y un diálogo encima no tendría a qué volver.
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function update(next: CarsQuery) {
  filtersOpen.value = false
  emit('update', next)
}

/** La página de los 0 km: sin lo que sólo significa algo en un usado. */
const onlyNew = computed(() => props.query.estado === '0km')
/** El valor del selector para «usados», que en la consulta es la ausencia de `estado`. */
const USED = 'usados'
/** Los filtros que valen de los dos lados se conservan; el orden de una lista no sirve en la otra. */
function changeState(value: string) {
  const { sort: _sort, page: _page, ...filters } = carsQueryParams(props.query)
  update(normalizeCarsQuery({ ...filters, estado: value === USED ? '' : value }))
}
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
  ratings: [],
}
// `short` es lo que dice el boton de la barra en mobile; `title`, lo que dice el menu.
const SORT_ITEMS: Array<{ title: string; value: CarSort; short: string }> = [
  { title: 'Mejor oportunidad', value: 'opportunity', short: 'Oportunidad' },
  { title: 'Vistos más recientemente', value: 'recent', short: 'Más recientes' },
  { title: 'Menor precio', value: 'price_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'price_desc', short: 'Mayor precio' },
  { title: 'Menos kilómetros', value: 'km_asc', short: 'Menos km' },
  { title: 'Más nuevos', value: 'year_desc', short: 'Más nuevos' },
  { title: 'Menor consumo', value: 'consumption_asc', short: 'Menor consumo' },
  { title: 'Eléctricos con más autonomía', value: 'range_desc', short: 'Más autonomía' },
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
  { title: 'Mejor puntuados por sus dueños', value: 'rating', short: 'Mejor puntuados' },
]
const sortItems = computed(() =>
  onlyNew.value ? SORT_ITEMS.filter(item => CAR_NEW_SORTS.includes(item.value)) : SORT_ITEMS
)

const sort = useClosedSort({
  items: () => sortItems.value,
  value: () => props.query.sort,
  pick: value => update({ ...props.query, sort: value as CarSort, page: 1 }),
})

const costs = computed(() => carsCostPreference(props.query))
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

/** La alerta mira sólo usados: `estado` no es uno de sus filtros. */
const alertFilters = computed(() => {
  const { estado: _estado, ...filters } = carsQueryParams(props.query)
  return filters
})
// La invitación del final (experimento A/B `seguimiento`) ofrece la alerta de ESTA búsqueda.
declareFollowUpAlert(() =>
  onlyNew.value || closed
    ? null
    : { kind: 'car-search', filters: alertFilters.value, hasHost: true }
)

/** Cada página recuerda lo suyo: por dónde iba la lista, las búsquedas recientes y lo guardado. */
const feedId = onlyNew.value ? 'autos-0km' : 'autos'
const pageCount = computed(() =>
  props.data ? directoryPageCount(props.data.total, props.data.perPage) : 1
)
usePageWithinResults({
  page: () => props.query.page,
  // Sólo el total de la búsqueda de AHORA (ni el de la anterior mientras llega, ni el de un error).
  total: () => (props.failed || props.searching ? null : (props.data?.total ?? null)),
  perPage: () => props.data?.perPage ?? 24,
})
// "Cargar más al bajar" (composables/useInfiniteFeed.ts): la grilla recorre `feed.items`.
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<CarListing>({
  id: closed ? 'autos-cerrados' : feedId,
  itemKey: car => car.key,
  list: resultsList,
  items: () => props.data?.items ?? [],
  page: () => props.query.page,
  pageCount: () => pageCount.value,
  perPage: () => props.data?.perPage ?? 24,
  resetKey: () => load.list(props.query),
  fetchPage: (page, signal) =>
    load({ ...props.query, page }, signal).then(response => response.items),
  enabled: () => !props.failed,
  goToPage: changePage,
  anchorId: 'cars-results',
})

/** Los filtros puestos, uno por chip, para poder sacarlos de a uno sin abrir el cajón. */
const { unit: economyUnit } = useCarEconomyUnit()
const filterChips = computed(() =>
  carsFilterChips(props.query, props.data?.facets, economyUnit.value)
)
const filterCount = computed(() => filterChips.value.length + (closed?.chips.value.length ?? 0))
function clear() {
  closed?.clear()
  update(carsQueryCleared(props.query))
}
/** La búsqueda de ahora no trajo nada (ni es la anterior que se está reemplazando). */
const noResults = computed(
  () => !!props.data && !props.data.items.length && !props.searching && !props.failed
)
/** Sin resultados: cuántos avisos vuelven sacando cada filtro (sólo se cuenta en ese caso). */
const relaxSuggestions = useRelaxCounts({
  active: () => noResults.value,
  chips: () => filterChips.value,
  count: (keys, signal) =>
    load(carsQueryWithout(props.query, keys), signal).then(response => response.total),
})
function removeChip(key: string) {
  const chip = filterChips.value.find(item => item.key === key)
  if (chip) update(carsQueryWithout(props.query, chip.keys))
}

/*
 * Búsquedas recientes (utils/recentSearches.ts): cada búsqueda con filtros que llega se recuerda,
 * con su etiqueta de chips y cuántos avisos había, para volver sin rearmarla.
 */
const recent = useRecentSearches(feedId)
watch(
  () => [props.data, props.searching, filterChips.value] as const,
  () => {
    if (closed || !props.data || props.searching || props.failed || !filterChips.value.length)
      return
    recent.remember({
      params: carsQueryParams({ ...props.query, page: 1 }),
      label: filterChips.value.map(chip => chip.label).join(' · '),
      total: props.data.total,
    })
  },
  { immediate: true }
)

/*
 * Vista rápida: el aviso abierto se sigue por su CLAVE, como en alquileres. Con el modo repaso
 * (docs/app/MODO_REPASO.md) ocultar un aviso achica la lista, y la misma posición pasaría a ser
 * otro aviso sin avisar.
 */
const review = useDirectoryReview<CarListing>({
  feed: feedId,
  all: () => feed.items,
  total: () => props.data?.total,
  keyOf: car => car.key,
  snapshot: car => ({
    key: car.key,
    title: car.title,
    price: formatCarPrice(car),
    picture: car.picture || null,
    meta: [carYearText(car), formatCarKm(car.km)].filter(Boolean).join(' · '),
  }),
  cardAttribute: 'data-car-key',
  // Otra búsqueda es otra lista.
  resetOn: () => load.key(props.query),
  offset: () => feed.offset,
})
/** Los guardados se comparan en /autos-usados-uruguay/comparar, de a tres. */
const carCompare = closed
  ? undefined
  : { limit: CAR_COMPARISON_LIMIT, location: carComparisonLocation }

/** Cambiar de página además sube al comienzo de la lista; ver utils/paginationScroll.ts. */
function changePage(page: number) {
  update({ ...props.query, page })
  scrollToPageTop('cars-results')
}

/** La respuesta sale de los avisos y se mueve con ellos; sin muestra no hay nada que decir. */
const hybridInsurance = computed(() => {
  const own = props.query.fuel.includes('hibrido') ? props.data?.insuranceFuel : undefined
  if (!own?.hibrido) return ''
  const electric = own.electrico ? ` ${carInsuranceFuelClaim(own.electrico, 'electrico')}.` : ''
  return `${carInsuranceFuelClaim(own.hibrido, 'hibrido')} por todo riesgo que uno a nafta de su precio.${electric}`
})

/** «Usar en la lista», del desglose de una tarjeta: toda la lista con ese seguro y esos kilómetros. */
function applyCosts({ cover, km }: CarCostPreference) {
  const next = { ...props.query, cover, costKm: km }
  // Los mismos avisos en el mismo orden, con otra cifra: la persona sigue donde estaba. Si el costo
  // filtra u ordena es otra lista, y el feed sube a su comienzo (composables/useScrollToResults.ts).
  update(carCostsShapeList(next) ? { ...next, page: 1 } : next)
}

// «Toyota en Montevideo»: el contexto con el que la mesa de contactos cuenta sus teléfonos.
const leadsContext = computed(() =>
  [
    props.query.brand
      ? props.query.brand.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
      : '',
    props.query.department ? `en ${props.query.department}` : '',
  ]
    .filter(Boolean)
    .join(' ')
)
</script>

<style scoped>
/* Tres opciones cortas: entran en una fila también en el teléfono. */
.cars-states {
  --cu-btn-grid-min: 5.25rem;
}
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
.cars-sort {
  max-width: 240px;
}
.cars-anchor {
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista
     queda tapado justo despues de paginar. */
  scroll-margin-top: 84px;
}
</style>
