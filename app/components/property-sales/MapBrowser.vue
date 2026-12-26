<!--
  El mapa de viviendas en venta (rehecho el 7/12/2026).

  Antes dibujaba 400 puntos mudos, sin filtros a mano, y el aviso elegido se abría debajo del
  mapa. Ahora:
   - cada punto lleva su precio («US$ 173k») y los grupos van en un solo tono;
   - a pantalla completa hay una barra con los filtros de la página (se abren encima del mapa),
     cuántos avisos se ven, los filtros puestos y el paso a la lista;
   - «Buscar en esta zona» pide los avisos de lo que hay en pantalla: una búsqueda con más avisos
     ubicados que puntos (3.000) igual muestra todos los de un barrio;
   - el aviso elegido se abre DENTRO del marco (panel al costado, hoja en el teléfono), así sigue
     ahí a pantalla completa;
   - a pantalla completa en escritorio, una lista al costado sigue lo que se ve en el mapa, y pasar
     el cursor por una tarjeta resalta su punto (y al revés).

  El mapa no se desmonta al cambiar un filtro: los puntos nuevos reemplazan a los viejos y la
  cámara se queda donde estaba, salvo que cambie DÓNDE se busca.
-->
<template>
  <section class="sale-map" :aria-label="t('map')" :aria-busy="pending">
    <div v-if="result" class="sale-map__summary">
      <p class="sale-map__count" data-testid="sale-map-summary">{{ summary }}</p>
      <VBtn
        v-if="area"
        size="small"
        variant="text"
        color="link"
        prepend-icon="mdi-arrow-expand-all"
        data-testid="sale-map-area-clear"
        @click="clearArea()"
        >{{ t('mapAreaClear') }}</VBtn
      >
    </div>
    <p class="sale-map__hint">{{ t(result && !result.points.length ? 'zoneHint' : 'mapHint') }}</p>
    <VAlert v-if="error" type="error" variant="tonal" class="sale-request-status-message">
      {{ t('error') }}
      <VBtn variant="text" @click="refresh()">{{ t('retry') }}</VBtn>
    </VAlert>
    <VAlert
      v-else-if="result && !pending && !result.points.length && !result.zones.length && !area"
      type="info"
      variant="tonal"
      class="sale-request-status-message"
    >
      {{ t('mapEmpty') }}
      <VBtn variant="text" @click="emit('list')">{{ t('list') }}</VBtn>
    </VAlert>
    <ClientOnly>
      <div
        v-if="drawn"
        ref="frame"
        class="sale-map__frame"
        tabindex="-1"
        :aria-label="t('map')"
        @keydown.esc="closeDetail()"
      >
        <LocationsMap
          ref="map"
          :branches="branches"
          :zones="mapZones"
          :zone-min-zoom="ZONE_MIN_ZOOM"
          :popups="false"
          :marker-hit-size="44"
          :highlight-id="selected"
          :hover-id="cardPointed"
          fit-to-markers
          :fit-key="whereKey"
          :fit-within="fitBox"
          cluster-tone="brand"
          :cluster-radius="80"
          :zoom-position="fullscreen ? (smAndDown ? 'topright' : 'bottomleft') : 'topleft'"
          :aside-width="RAIL_WIDTH"
          height="100%"
          @marker-click="selectPoint($event.id)"
          @marker-hover="pinPointed = $event"
          @zone-click="selectMapZone($event.id)"
          @map-click="closeDetail(false)"
          @view-change="onView"
          @fullscreen-change="onFullscreen"
        >
          <!-- Lo que flota sobre el mapa va DENTRO de su marco: así viaja con él a pantalla
               completa. Cada hijo directo recibe el puntero; el resto de la capa deja pasar. -->
          <template #overlay="{ fullscreen: full, exit }">
            <DirectoryMapBar
              v-if="full"
              testid="sale-map"
              filters-controls="sale-filter-dialog"
              :chips="barChips"
              :shown="result ? result.shown : null"
              :located="located"
              :summary="summary"
              :pending="pending"
              :filters-open="filtersOpen"
              :labels="barLabels"
              :of-label="n => t('mapBarOf', { n })"
              :remove-label="name => t('removeFilter', { name })"
              :format="number"
              @filters="emit('filters', $event)"
              @remove="removeChip($event.key)"
              @list="leaveForList(exit)"
            />
            <VProgressLinear
              v-else-if="pending"
              class="sale-map__progress"
              indeterminate
              color="primary"
              height="3"
              :aria-label="t('mapBarLoading')"
            />
            <VBtn
              v-if="offersSearch && !(selected && smAndDown)"
              class="sale-map__search-here"
              :class="{ 'sale-map__search-here--beside': selected && !rail }"
              color="primary"
              variant="elevated"
              rounded="pill"
              prepend-icon="mdi-magnify"
              :loading="pending"
              data-testid="sale-map-search-here"
              @click="searchHere()"
              >{{ t('mapSearchHere') }}</VBtn
            >
            <PropertySalesMapDetail
              v-if="selected && !rail"
              :point="selectedPoint"
              :property="detail?.property ?? null"
              :has-contact="detail?.hasContact === true"
              :pending="detailPending"
              :error="detailError"
              :area-basis="query.areaBasis"
              :rent="query.rent"
              :fullscreen="full"
              @close="closeDetail()"
              @retry="retryDetail()"
            />
          </template>
          <!-- A pantalla completa en escritorio: la lista de lo que se ve, al costado. El marco le
               hace lugar, así ningún punto queda debajo. -->
          <template v-if="rail" #aside>
            <PropertySalesMapDetail
              v-if="selected"
              docked
              fullscreen
              :point="selectedPoint"
              :property="detail?.property ?? null"
              :has-contact="detail?.hasContact === true"
              :pending="detailPending"
              :error="detailError"
              :area-basis="query.areaBasis"
              :rent="query.rent"
              @close="closeDetail()"
              @retry="retryDetail()"
            />
            <div v-else class="sale-map__rail" data-testid="sale-map-rail">
              <header class="sale-map__rail-head">
                <h3 aria-live="polite">
                  {{ t('mapRailCount', { n: number(visibleIds.length) }, visibleIds.length) }}
                </h3>
                <p>{{ t('mapRailHint') }}</p>
              </header>
              <div
                ref="railBody"
                class="sale-map__rail-body"
                tabindex="0"
                :aria-label="t('mapRailTitle')"
              >
                <p v-if="!visibleIds.length && !pending" class="sale-map__rail-empty">
                  {{ t('mapRailEmpty') }}
                </p>
                <ul v-else class="sale-map__rail-grid cu-list-reset">
                  <li
                    v-for="item in railItems"
                    :key="item.id"
                    :class="{ 'sale-map__rail-item--pointed': pinPointed === item.id }"
                    @mouseenter="cardPointed = item.id"
                    @mouseleave="cardPointed = null"
                    @focusin="cardPointed = item.id"
                    @focusout="cardPointed = null"
                  >
                    <PropertySalesListingCard
                      v-if="item.card"
                      :property="item.card"
                      :area-basis="query.areaBasis"
                      :rent="query.rent"
                      layout="tile"
                    />
                    <LoadingState
                      v-else
                      variant="skeleton"
                      type="image, article"
                      :label="t('detailsLoading')"
                    />
                  </li>
                </ul>
                <VAlert v-if="railError" type="error" variant="tonal">
                  {{ t('mapRailError') }}
                  <VBtn variant="text" @click="loadCards()">{{ t('retry') }}</VBtn>
                </VAlert>
                <VBtn
                  v-if="visibleIds.length > railLimit"
                  variant="tonal"
                  color="link"
                  block
                  data-testid="sale-map-rail-more"
                  @click="railLimit += SALE_MAP_CARDS_MAX"
                  >{{ t('mapRailMore') }}</VBtn
                >
              </div>
            </div>
          </template>
        </LocationsMap>
      </div>
      <LoadingState
        v-else-if="pending"
        variant="block"
        min-height="max(400px, 68dvh)"
        :label="t('mapBarLoading')"
      />
    </ClientOnly>
    <div v-if="zones.length" class="sale-map__zones">
      <h2 class="cu-block-title">{{ t('zoneTitle') }}</h2>
      <p>{{ t('zoneHint') }}</p>
      <div>
        <VBtn
          v-for="zone in zones"
          :key="`${zone.department}:${zone.neighborhood}`"
          variant="tonal"
          prepend-icon="mdi-map-marker-radius-outline"
          @click="emit('zone', zone)"
        >
          {{ zone.neighborhood }} · {{ number(zone.count) }}
        </VBtn>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import type { GeoBox, MapView } from '~/utils/mapFit'
import { uruguayFitBox } from '~/utils/uruguayBounds'
import { propertyCardPlace } from '~/utils/propertyCard'
import {
  propertySalesQueryToParams,
  propertySaleMoney,
  propertySaleNumber,
  type PropertySaleDetailResponse,
  type PropertySaleMapPoint,
  type PropertySalesMapResponse,
  type PropertySalesQuery,
  type PropertySaleSummary,
} from '~/utils/propertySales'
import {
  SALE_MAP_CARDS_MAX,
  propertySalePinLabel,
  saleMapBoxParam,
  saleMapOffersSearch,
  saleMapVisibleIds,
} from '~/utils/propertySalesMap'
import { propertySalesMessages } from '~/utils/propertySalesMessages'

const props = defineProps<{
  query: PropertySalesQuery
  /** Los filtros puestos, como los chips de la página. */
  chips: ReadonlyArray<{ key: string; label: string }>
  /** El panel de filtros de la página está abierto (lo abre la barra del mapa). */
  filtersOpen: boolean
}>()
const emit = defineEmits<{
  list: []
  zone: [zone: { department: string; neighborhood: string }]
  filters: [event: MouseEvent]
  remove: [key: string]
  fullscreen: [value: boolean]
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const { smAndDown, width } = useDisplay()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))

/** Los grupos por barrio (avisos sin punto propio) se dibujan recién a zoom de ciudad. */
const ZONE_MIN_ZOOM = 11
/** La lista al costado: dos tarjetas por fila desde 1.280 px. */
const RAIL_WIDTH = 'clamp(400px, 42vw, 660px)'
const RAIL_MIN_WIDTH = 1100
/** El chip de «zona del mapa» en la barra: no es un filtro de la página. */
const AREA_CHIP = 'map-area'
/** Tarjetas que la lista recuerda; con más, se van las más viejas. */
const CARD_MEMORY = 600

const number = (value: number) => propertySaleNumber(value, locale.value)

// --- La búsqueda -------------------------------------------------------------------------------
/** «Buscar en esta zona»: la caja pedida. Sin ella, los puntos son los primeros de la búsqueda. */
const area = shallowRef<GeoBox | null>(null)
const searchParams = computed(() => {
  const params = propertySalesQueryToParams(props.query)
  // La página y la vista son de la lista: no cambian qué puntos hay.
  delete params.page
  delete params.perPage
  delete params.view
  return params
})
/** Los puntos y las tarjetas de lo que ya no se ofrece salen de sus copias, con sus filtros propios. */
const closed = useClosed()
const api = propertySalesApi(closed)
const requestParams = computed(() => ({
  ...searchParams.value,
  ...closed?.applied(),
  ...(area.value && { bbox: saleMapBoxParam(area.value) }),
}))
const requestKey = computed(() => JSON.stringify(requestParams.value))
const { data, pending, error, refresh } = useAsyncData(
  closed ? 'property-sales-closed-map' : 'property-sales-map',
  () => $fetch<PropertySalesMapResponse>(`${api}/mapa`, { query: requestParams.value }),
  { server: false, watch: [requestKey] }
)
// Mientras llega una búsqueda nueva (o si falla) se siguen viendo los puntos de la anterior.
const last = shallowRef<PropertySalesMapResponse | null>(null)
watch(
  data,
  value => {
    if (value) last.value = value
  },
  { immediate: true }
)
const result = computed(() => data.value ?? last.value)
const zones = computed(() => result.value?.zones ?? [])
/** Una vez dibujado, el mapa se queda: un filtro que lo deja sin puntos se saca desde su barra. */
const drawn = ref(false)
watchEffect(() => {
  if (result.value && (result.value.points.length || result.value.zones.length)) drawn.value = true
})

// Dónde busca la búsqueda: si cambia, el mapa vuelve a encuadrar y la zona pedida ya no vale.
const whereKey = computed(() => {
  const { department, locality, neighborhood, zone, keys } = props.query
  return JSON.stringify([department, locality, neighborhood, zone, keys.length > 0])
})
const fitBox = computed(() => uruguayFitBox(props.query.department))
watch(whereKey, () => {
  area.value = null
})

/** Los avisos ubicados del ámbito que se mira: la zona pedida o la búsqueda entera. */
const located = computed(() => {
  const current = result.value
  if (!current) return 0
  return area.value ? (current.inArea ?? current.shown) : current.located
})
const capped = computed(() => !!result.value && located.value > result.value.shown)
const summary = computed(() => {
  const current = result.value
  if (!current) return ''
  if (area.value)
    return capped.value
      ? t('mapAreaSome', { n: number(located.value), shown: number(current.shown) })
      : t('mapAreaAll', { n: number(located.value) })
  const coverage = t('mapCount', {
    located: number(current.located),
    total: number(current.total),
  })
  return capped.value ? `${coverage}. ${t('mapLimit', { n: number(current.shown) })}` : coverage
})

// --- Los puntos --------------------------------------------------------------------------------
const money = (point: PropertySaleMapPoint) =>
  propertySaleMoney(point.price.amount, point.price.currency, locale.value)
/** Lo que anuncia un punto a quien no ve el mapa: «US$ 150.000 · Apartamento · 2 dormitorios · Cordón». */
function pointName(point: PropertySaleMapPoint): string {
  const rooms =
    point.bedrooms === 0
      ? t('studio')
      : point.bedrooms
        ? t('bedroomCount', { n: point.bedrooms }, point.bedrooms)
        : ''
  return [
    money(point),
    t(point.propertyType),
    rooms,
    propertyCardPlace(point.neighborhood, point.locality || point.department),
  ]
    .filter(Boolean)
    .join(' · ')
}
const branches = computed(() =>
  (result.value?.points ?? []).map(point => ({
    id: point.key,
    origin: 'property-sales',
    // El precio va escrito en el punto: es lo que se compara en un mapa de avisos.
    label: propertySalePinLabel(point.price, locale.value),
    name: pointName(point),
    dept: point.department,
    locality: point.locality,
    address: '',
    phone: '',
    hours: '',
    lat: point.lat,
    lng: point.lng,
    mapUrl: '',
    source: 'property-sales',
  }))
)
const mapZones = computed(() =>
  zones.value.map((zone, index) => ({
    id: `sale-zone-${index}`,
    lat: zone.lat,
    lng: zone.lng,
    count: zone.count,
    label: t('zoneLabel', { name: zone.neighborhood, n: number(zone.count) }),
  }))
)
function selectMapZone(id: string) {
  const zone = zones.value[Number(id.replace('sale-zone-', ''))]
  if (!zone) return
  // El grupo lleva a la lista de ese barrio: primero se sale de la pantalla completa.
  map.value?.exitFullscreen()
  emit('zone', zone)
}

// --- La cámara y «Buscar en esta zona» ----------------------------------------------------------
const map = ref<{
  focusMarker: (id: string) => boolean
  revealMarker: (
    id: string,
    padding: { top: number; right: number; bottom: number; left: number }
  ) => void
  getView: () => MapView | null
  exitFullscreen: () => void
  frameElement: () => HTMLElement | null
} | null>(null)
const frame = ref<HTMLElement | null>(null)
const view = shallowRef<MapView | null>(null)
function onView(next: MapView) {
  view.value = next
  // Otra parte del mapa: la lista empieza de nuevo, desde arriba.
  railLimit.value = SALE_MAP_CARDS_MAX
  railBody.value?.scrollTo({ top: 0 })
}
const offersSearch = computed(() => saleMapOffersSearch(view.value, area.value, capped.value))
function searchHere() {
  const current = map.value?.getView() ?? view.value
  if (current) area.value = current.bounds
}
function clearArea() {
  area.value = null
}

// --- Pantalla completa: la barra ---------------------------------------------------------------
const fullscreen = ref(false)
function onFullscreen(value: boolean) {
  fullscreen.value = value
  emit('fullscreen', value)
}
function leaveForList(exit: () => void) {
  exit()
  emit('list')
}
const barLabels = computed(() => ({
  bar: t('mapBar'),
  filters: t('filters'),
  empty: t('mapBarEmpty'),
  noun: t('mapBarNoun'),
  list: t('mapBarList'),
  loading: t('mapBarLoading'),
  activeFilters: t('activeFilters'),
}))
const barChips = computed(() => [
  ...(area.value ? [{ key: AREA_CHIP, label: t('mapAreaChip') }] : []),
  ...props.chips,
])
function removeChip(key: string) {
  if (key === AREA_CHIP) clearArea()
  else emit('remove', key)
}

// --- El aviso elegido --------------------------------------------------------------------------
const selected = ref<string | null>(null)
const selectedPoint = computed(
  () => result.value?.points.find(point => point.key === selected.value) ?? null
)
const detail = shallowRef<PropertySaleDetailResponse | null>(null)
const detailPending = ref(false)
const detailError = ref(false)
let detailRequest: AbortController | null = null
// Los puntos son livianos: el aviso entero se pide recién cuando alguien lo abre.
async function selectPoint(key: string, force = false) {
  if (!force && selected.value === key && (detailPending.value || detail.value)) return
  // Embebido, el mapa queda a la vista sobre la hoja (teléfono) o entero en la ventana. A pantalla
  // completa ya es toda la ventana, y la página de abajo no se mueve.
  if (!fullscreen.value)
    frame.value?.scrollIntoView({
      block: smAndDown.value ? 'start' : 'nearest',
      behavior: 'instant',
    })
  detailRequest?.abort()
  const request = new AbortController()
  detailRequest = request
  selected.value = key
  detail.value = null
  detailError.value = false
  detailPending.value = true
  try {
    const response = await $fetch<PropertySaleDetailResponse>(
      `/api/property-sales/ficha/${encodeURIComponent(key)}`,
      { signal: request.signal }
    )
    if (detailRequest === request) detail.value = response
  } catch {
    if (detailRequest === request && !request.signal.aborted) detailError.value = true
  } finally {
    if (detailRequest === request) {
      detailPending.value = false
      await nextTick()
      if (detailRequest === request) revealSelected()
    }
  }
}
function retryDetail() {
  if (selected.value) void selectPoint(selected.value, true)
}
/** El punto elegido queda a la vista en lo que el panel deja libre del mapa. */
function revealSelected() {
  const key = selected.value
  const frameElement = map.value?.frameElement() ?? frame.value
  const box = frameElement?.getBoundingClientRect()
  if (!key || !box) return
  // A pantalla completa la barra tapa lo de arriba: el punto también tiene que librarla.
  const bar = frameElement?.querySelector('.map-bar')?.getBoundingClientRect()
  const top = bar ? bar.bottom - box.top + 28 : 28
  const panel = frameElement
    ?.querySelector('.map-detail:not(.map-detail--docked)')
    ?.getBoundingClientRect()
  // Lugar para el punto entero y no sólo su centro: una píldora de precio mide unos 80 px.
  if (!panel) map.value?.revealMarker(key, { top, right: 48, bottom: 28, left: 66 })
  else if (smAndDown.value) {
    if (panel.top - box.top < top + 52) return
    map.value?.revealMarker(key, {
      top,
      right: 48,
      bottom: Math.max(28, box.bottom - panel.top + 28),
      left: 66,
    })
  } else {
    map.value?.revealMarker(key, {
      top,
      right: Math.max(48, box.right - panel.left + 48),
      bottom: 28,
      left: 66,
    })
  }
}
async function closeDetail(restoreFocus = true) {
  const key = selected.value
  detailRequest?.abort()
  detailRequest = null
  selected.value = null
  detail.value = null
  detailError.value = false
  detailPending.value = false
  if (restoreFocus && key) {
    await nextTick()
    if (!map.value?.focusMarker(key)) frame.value?.focus({ preventScroll: true })
  }
}
// En el teléfono el aviso es una hoja sobre el mapa: Atrás la cierra (y el foco vuelve al punto)
// en vez de dejar la vista del mapa. En escritorio es un panel al costado: no se apila.
useOverlayHistory(() => selected.value !== null, {
  close: reason => void closeDetail(reason === 'back'),
  enabled: smAndDown,
})
// Otra búsqueda: el aviso abierto era de la anterior. Y un punto que ya no está no queda elegido.
watch(
  () => JSON.stringify({ ...searchParams.value, ...closed?.applied() }),
  () => void closeDetail(false)
)
watch(result, current => {
  if (selected.value && !current?.points.some(point => point.key === selected.value))
    void closeDetail(false)
})
watch(error, failed => {
  if (failed) void closeDetail(false)
})
// La hoja del teléfono no sigue a quien baja a la cobertura o al pie. A pantalla completa el mapa
// es toda la ventana, esté donde esté su marco en la página.
let frameVisibility: IntersectionObserver | null = null
watch(frame, element => {
  frameVisibility?.disconnect()
  frameVisibility = null
  if (!element || typeof IntersectionObserver === 'undefined') return
  frameVisibility = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting && !fullscreen.value) void closeDetail(false)
  })
  frameVisibility.observe(element)
})
// Esc a pantalla completa: primero cierra el aviso, y recién el siguiente sale de la pantalla
// completa. Ahí el mapa vive en <body>, así que la tecla no pasa por el marco de la página. Va en
// captura: el mapa escucha la misma tecla en window y mira `defaultPrevented`.
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !fullscreen.value || !selected.value) return
  if (document.querySelector('.v-dialog.v-overlay--active, .v-menu.v-overlay--active')) return
  event.preventDefault()
  void closeDetail()
}

// --- La lista al costado (pantalla completa, escritorio) ----------------------------------------
const rail = computed(() => fullscreen.value && width.value >= RAIL_MIN_WIDTH)
const railBody = ref<HTMLElement | null>(null)
const railLimit = ref(SALE_MAP_CARDS_MAX)
const railError = ref(false)
/** Lo que se señala desde la lista (resalta el punto) y desde el mapa (resalta la tarjeta). */
const cardPointed = ref<string | null>(null)
const pinPointed = ref<string | null>(null)
// Un punto que sale del mapa con el cursor encima no avisa (Leaflet no dispara `mouseout` de un
// marcador que se quita): su tarjeta quedaría marcada.
watch(result, () => {
  pinPointed.value = null
})
/** Los avisos que se ven, en el orden de la búsqueda. */
const visibleIds = computed(() =>
  view.value && result.value ? saleMapVisibleIds(result.value.points, view.value.bounds) : []
)
/** `null`: el aviso ya no está en el catálogo. Sin entrada: todavía no se pidió. */
const cards = shallowRef(new Map<string, PropertySaleSummary | null>())
const railIds = computed(() =>
  rail.value && !selected.value ? visibleIds.value.slice(0, railLimit.value) : []
)
const railItems = computed(() =>
  railIds.value
    .filter(id => cards.value.get(id) !== null)
    .map(id => ({ id, card: cards.value.get(id) ?? null }))
)
let cardsRequest: AbortController | null = null
let cardsTimer: ReturnType<typeof setTimeout> | undefined
// Los puntos no traen foto ni título: se piden las tarjetas de los que están en pantalla.
async function loadCards() {
  cardsRequest?.abort()
  railError.value = false
  const missing = railIds.value.filter(id => !cards.value.has(id))
  if (!missing.length) return
  const request = new AbortController()
  cardsRequest = request
  try {
    const found = new Map<string, PropertySaleSummary>()
    for (let start = 0; start < missing.length; start += SALE_MAP_CARDS_MAX) {
      const { items } = await $fetch<{ items: PropertySaleSummary[] }>(`${api}/tarjetas`, {
        query: { keys: missing.slice(start, start + SALE_MAP_CARDS_MAX).join(',') },
        signal: request.signal,
      })
      for (const item of items) found.set(item.key, item)
    }
    if (request.signal.aborted) return
    const next = new Map(cards.value)
    for (const id of missing) next.set(id, found.get(id) ?? null)
    for (const id of next.keys()) {
      if (next.size <= CARD_MEMORY) break
      next.delete(id)
    }
    cards.value = next
  } catch {
    if (!request.signal.aborted) railError.value = true
  }
}
// Con un respiro: arrastrar el mapa dispara varios «la cámara se detuvo» seguidos.
watch(railIds, () => {
  clearTimeout(cardsTimer)
  cardsTimer = setTimeout(() => void loadCards(), 200)
})

onMounted(() => window.addEventListener('keydown', onEscape, true))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onEscape, true)
  clearTimeout(cardsTimer)
  cardsRequest?.abort()
  detailRequest?.abort()
  frameVisibility?.disconnect()
  // La página pasó a la lista con el mapa a pantalla completa: sus filtros vuelven a la columna.
  if (fullscreen.value) emit('fullscreen', false)
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.sale-map) :where(p, h2) {
    margin: 0;
  }
}
.sale-map__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}
.sale-map__count {
  font-size: 0.95rem;
  font-weight: 700;
}
.sale-map__summary .v-btn {
  min-height: 36px;
}
.sale-map .sale-map__hint {
  margin-top: 8px;
  margin-bottom: 12px;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), 0.73);
}
.sale-map__frame {
  position: relative;
  height: max(400px, 68vh);
  height: max(400px, 68dvh);
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  /* Debajo de la barra fija de la página (64 del encabezado + la barra de vistas, que en el
     teléfono mide 55): con 100 px el tope del marco, su zoom y el borde del panel quedaban debajo
     de ella. En el teléfono, justo: cada píxel de mapa sobre la hoja del aviso cuenta. */
  scroll-margin-top: 124px;
  scroll-margin-bottom: 16px;
}
.sale-map__frame:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
@media (min-width: 960px) {
  .sale-map__frame {
    height: min(max(400px, 68dvh), calc(100dvh - 156px));
    scroll-margin-top: 140px;
  }
}
.sale-map__progress {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
}
/* «Buscar en esta zona»: abajo y al centro, sobre la atribución. Arriba está la barra, que a
   pantalla completa cambia de alto con los filtros puestos. */
.sale-map__search-here {
  position: absolute;
  bottom: 36px;
  left: 50%;
  z-index: 2;
  min-height: 44px;
  transform: translateX(-50%);
  text-transform: none;
  letter-spacing: normal;
}
/* Con el panel del aviso abierto al costado, al centro de lo que queda libre del mapa. */
.sale-map__search-here--beside {
  left: calc((100% - 372px) / 2);
}
.sale-map__rail {
  display: flex;
  min-height: 0;
  height: 100%;
  flex-direction: column;
}
.sale-map__rail-head {
  flex-shrink: 0;
  padding: 16px 16px 12px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.sale-map__rail-head h3 {
  margin: 0;
  font-size: 1rem;
  line-height: 1.35;
}
.sale-map__rail-head p {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sale-map__rail-body {
  display: grid;
  flex: 1;
  align-content: start;
  gap: 16px;
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}
.sale-map__rail-body:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
.sale-map__rail-empty {
  margin: 24px 0;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sale-map__rail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  gap: 12px;
}
.sale-map__rail-grid > li {
  /* Una grilla de una celda: la tarjeta llena la fila, y dos vecinas terminan a la misma altura. */
  display: grid;
  min-width: 0;
  border-radius: 12px;
}
/* El punto bajo el cursor en el mapa: su tarjeta se marca, para encontrarla en la lista. */
.sale-map__rail-item--pointed {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}

.sale-map__zones {
  margin-top: 24px;
}
.sale-map__zones > p {
  margin-top: 8px;
  margin-bottom: 12px;
  font-size: var(--cu-font-list);
}
.sale-map__zones > div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.sale-map__zones .v-btn {
  min-height: 44px;
}
</style>
