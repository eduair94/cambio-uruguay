<!--
  The map of land for sale: every advert of the search at once (a pin with its price for the ones that
  publish a point, a badge per place for the rest), over the streets or over the official aerial photo.
  What is picked opens INSIDE the frame (panel at the side, sheet on the phone), so it stays there in full
  screen, where the bar carries the filters of the page and, on a desktop, the list of what is in view
  goes at the side.

  It is not unmounted when a filter changes: the new pins replace the old ones and the camera stays, unless
  WHERE one searches changes.
-->
<template>
  <section class="land-map" aria-label="Mapa de terrenos" :aria-busy="pending">
    <p v-if="result" class="land-map__summary" data-testid="land-map-summary">{{ summary }}</p>
    <VAlert v-if="error" type="error" variant="tonal">
      No pudimos cargar el mapa.
      <VBtn variant="text" @click="refresh()">Reintentar</VBtn>
    </VAlert>
    <VAlert v-else-if="result && !hasPlaces && !pending" type="info" variant="tonal">
      <span v-if="result.total">No pudimos ubicar ninguno de estos avisos.</span>
      <span v-else>Sacá un filtro: la lista te dice cuántos aparecen sin cada uno.</span>
      <VBtn variant="text" @click="emit('list')">Ver la lista</VBtn>
    </VAlert>
    <ul v-if="hasPlaces" class="land-map__legend cu-list-reset">
      <li>
        <span class="land-map__pill" aria-hidden="true">US$ 45k</span>
        Un aviso, con lo que pide
      </li>
      <li v-if="hasFrom">
        <span class="land-map__pill" aria-hidden="true">+US$ 45k</span>
        Varios terrenos, desde ese precio
      </li>
      <li v-if="hasDeals">
        <span class="land-map__pill" aria-hidden="true">
          <VIcon size="14" :icon="LAND_DEAL_ICON" />
        </span>
        Oportunidad
      </li>
      <li v-if="zones.length">
        <span class="land-map__badge" aria-hidden="true">12</span>
        Avisos sin punto propio, juntos por lugar
      </li>
    </ul>
    <ClientOnly>
      <MapFrame v-if="drawn" ref="frame" label="Mapa" @keydown.esc="close()">
        <LocationsMap
          ref="map"
          aerial
          :branches="pins"
          :zones="badges"
          merge-zones
          :popups="false"
          :marker-hit-size="44"
          :highlight-id="selected"
          :hover-id="cardPointed"
          fit-to-markers
          :fit-key="whereKey"
          :fit-within="uruguayFitBox(landOneDepartment(query))"
          cluster-tone="brand"
          :cluster-radius="80"
          :zoom-position="fullscreen ? (smAndDown ? 'topright' : 'bottomleft') : 'topleft'"
          :aside-width="RAIL_WIDTH"
          height="100%"
          @marker-click="select($event.id)"
          @marker-hover="pinPointed = $event"
          @zone-click="openZone($event.id)"
          @map-click="close(false)"
          @view-change="onView"
          @fullscreen-change="onFullscreen"
          @ready="openAsked"
        >
          <template #overlay="{ fullscreen: full, exit }">
            <DirectoryMapBar
              v-if="full"
              testid="land-map"
              filters-controls="car-mobile-filters-dialog"
              :chips="chips"
              :shown="result ? located : null"
              :located="located"
              :summary="summary"
              :pending="pending"
              :filters-open="filtersOpen"
              :labels="BAR_LABELS"
              :of-label="n => `de ${n}`"
              :remove-label="name => `Quitar filtro: ${name}`"
              :format="landNumber"
              @filters="emit('filters')"
              @remove="emit('remove', $event)"
              @list="leaveForList(exit)"
            />
            <VProgressLinear
              v-else-if="pending"
              class="land-map__progress"
              indeterminate
              color="primary"
              height="3"
              aria-label="Cargando el mapa"
            />
            <template v-if="!rail">
              <LandMapDetail
                v-if="point"
                :point="point"
                :land="cards.get(point.key)"
                :failed="cardsFailed"
                :fullscreen="full"
                @close="close()"
                @retry="loadCards()"
              />
              <LandMapZone
                v-else-if="zone"
                :zone="zone"
                :query="query"
                :fullscreen="full"
                @close="close()"
                @list="listZone(zone.key)"
              />
            </template>
          </template>
          <!-- Full screen on a desktop: the frame makes room for it, so no pin is left underneath. -->
          <template v-if="rail" #aside>
            <LandMapDetail
              v-if="point"
              docked
              fullscreen
              :point="point"
              :land="cards.get(point.key)"
              :failed="cardsFailed"
              @close="close()"
              @retry="loadCards()"
            />
            <LandMapZone
              v-else-if="zone"
              docked
              fullscreen
              :zone="zone"
              :query="query"
              @close="close()"
              @list="listZone(zone.key)"
            />
            <MapResultsRail
              v-else
              ref="railList"
              :title="railTitle"
              hint="Mové o acercá el mapa y la lista cambia."
              label="Avisos en esta parte del mapa"
              :items="railItems"
              :pointed="pinPointed"
              testid="land-map-rail"
              @point="cardPointed = $event"
            >
              <template v-if="!visible.length && !pending" #empty>
                Ningún aviso con punto propio en esta parte. Alejá el mapa o tocá un número.
              </template>
              <template #item="{ item }">
                <LandListingCard v-if="item.land" :land="item.land" />
                <LoadingState
                  v-else
                  variant="skeleton"
                  type="image, article"
                  label="Cargando el aviso"
                />
              </template>
              <template #after>
                <VAlert v-if="cardsFailed" type="error" variant="tonal">
                  No pudimos cargar los avisos.
                  <VBtn variant="text" @click="loadCards()">Reintentar</VBtn>
                </VAlert>
                <VBtn
                  v-if="visible.length > railLimit"
                  variant="tonal"
                  color="link"
                  block
                  data-testid="land-map-rail-more"
                  @click="railLimit += LAND_CARDS_MAX"
                  >Ver más</VBtn
                >
              </template>
            </MapResultsRail>
          </template>
        </LocationsMap>
      </MapFrame>
      <LoadingState
        v-else-if="pending"
        variant="block"
        min-height="max(400px, 68dvh)"
        label="Cargando el mapa"
      />
    </ClientOnly>
    <div v-if="zones.length" class="land-map__zones">
      <h3 class="cu-block-title">Avisos sin punto en el mapa, por lugar</h3>
      <div class="land-map__places">
        <VBtn
          v-for="item in zones.slice(0, placesShown)"
          :key="item.key"
          variant="tonal"
          prepend-icon="mdi-map-marker-radius-outline"
          translate="no"
          @click="openZone(item.key)"
          >{{ placeName(item) }} · {{ landNumber(item.count) }}</VBtn
        >
      </div>
      <VBtn
        v-if="zones.length > placesShown"
        class="cu-btn-flush"
        variant="text"
        color="link"
        @click="placesShown = zones.length"
        >Ver todos los lugares</VBtn
      >
    </div>
  </section>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import {
  LAND_CARDS_MAX,
  landOneDepartment,
  landQueryParams,
  type LandCard,
  type LandMapResponse,
  type LandQuery,
  type LandZoneMarker,
} from '~/utils/land'
import type { LandChip } from '~/utils/landFilters'
import {
  LAND_DEAL_ICON,
  landMapSummary,
  landNumber as formatNumber,
  landNumber,
  landPin,
  landZonePin,
} from '~/utils/landText'
import { inGeoBox, type MapView } from '~/utils/mapFit'
import { uruguayFitBox } from '~/utils/uruguayBounds'

const props = defineProps<{
  query: LandQuery
  /** The filters in place, as the chips of the page. */
  chips: readonly LandChip[]
  filtersOpen: boolean
}>()
const emit = defineEmits<{
  list: []
  /** The list of one place. */
  zone: [key: string]
  filters: []
  remove: [chip: LandChip]
  fullscreen: [value: boolean]
}>()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const { smAndDown, width } = useDisplay()

/** The list at the side: two cards per row from 1280 px. */
const RAIL_WIDTH = 'clamp(400px, 42vw, 660px)'
const RAIL_MIN_WIDTH = 1100
/** Cards kept in memory; past it the oldest go. */
const CARD_MEMORY = 600
const BAR_LABELS = {
  bar: 'Búsqueda en el mapa',
  filters: 'Filtros',
  empty: 'Ninguno con ubicación',
  noun: 'avisos',
  list: 'Ver la lista',
  loading: 'Cargando el mapa',
  activeFilters: 'Filtros puestos',
}

// --- The search ----------------------------------------------------------------------------------
const params = computed(() => {
  // The page and the view belong to the list. The order does count: it is the one of the side list.
  const { pagina: _page, vista: _view, ...search } = landQueryParams(props.query)
  return search
})
const searchKey = computed(() => JSON.stringify(params.value))
const { data, pending, error, refresh } = useAsyncData(
  'terrenos-mapa',
  () => $fetch<LandMapResponse>('/api/land/mapa', { query: params.value }),
  { server: false, watch: [searchKey] }
)
// While a new search arrives (or if it fails) the pins of the one before stay.
const result = shallowRef<LandMapResponse | null>(null)
watch(
  data,
  value => {
    if (value) result.value = value
  },
  { immediate: true }
)
const points = computed(() => result.value?.points ?? [])
const zones = computed(() => result.value?.zones ?? [])
const located = computed(() => points.value.length)
const hasPlaces = computed(() => points.value.length + zones.value.length > 0)
const hasDeals = computed(() => points.value.some(({ level }) => level))
const hasFrom = computed(() => points.value.some(({ from }) => from))
/** Once drawn it stays: a filter that leaves it with no pins is taken out from its own bar. */
const drawn = ref(false)
watchEffect(() => {
  if (hasPlaces.value) drawn.value = true
})
/** When where one searches changes the map frames again; with any other filter the camera stays. */
const whereKey = computed(() => {
  const { departamento, zona, q, claves } = props.query
  return JSON.stringify([departamento, zona, q, claves])
})
const summary = computed(() => {
  const current = result.value
  return current ? landMapSummary(current.total, located.value, current.unplaced) : ''
})
const pins = computed(() => points.value.map(landPin))
const badges = computed(() => zones.value.map(landZonePin))

// --- What is picked: an advert or a place ---------------------------------------------------------
const { map, frame, fullscreen, selected, select, reveal, close } = useMapSelection()
const ZONE_ID = 'lugar:'
const point = computed(() => points.value.find(({ key }) => key === selected.value) ?? null)
const zone = computed(() => zones.value.find(({ key }) => ZONE_ID + key === selected.value) ?? null)
const openZone = (key: string) => select(ZONE_ID + key)
/** `?ver=`: the advert or the place somebody came from (components/land/Location.vue), once. */
const route = useRoute()
const asked = typeof route.query.ver === 'string' ? route.query.ver : ''
function openAsked() {
  const advert = points.value.find(({ key }) => key === asked)
  const place = advert ? undefined : zones.value.find(({ key }) => key === asked)
  if (advert) {
    map.value?.focusPoint(advert)
    select(advert.key)
  } else if (place) {
    // A whole place, not a door: from further away.
    map.value?.focusPoint(place, 13)
    openZone(place.key)
  }
}
function listZone(key: string) {
  map.value?.exitFullscreen()
  emit('zone', key)
}
// Another search: what was open belonged to the one before.
watch(searchKey, () => void close(false))
watch(result, () => {
  // A pin that leaves the map under the cursor never says the cursor left it.
  pinPointed.value = null
  if (selected.value && !point.value && !zone.value) void close(false)
})

const placesShown = ref(12)
/** «Centro» is in several departments: only then does its name need the department. */
const repeatedPlaces = computed(() => {
  const seen = new Set<string>()
  return new Set(
    zones.value.map(({ place }) => place).filter(place => seen.has(place) || !seen.add(place))
  )
})
const placeName = ({ place, department }: LandZoneMarker) =>
  repeatedPlaces.value.has(place) ? `${place}, ${department}` : place

// --- Full screen and the list at the side ----------------------------------------------------------
const rail = computed(() => fullscreen.value && width.value >= RAIL_MIN_WIDTH)
const railList = ref<{ toTop: () => void } | null>(null)
const railLimit = ref(LAND_CARDS_MAX)
const view = shallowRef<MapView | null>(null)
function onView(next: MapView) {
  view.value = next
  railLimit.value = LAND_CARDS_MAX
  railList.value?.toTop()
}
function onFullscreen(value: boolean) {
  fullscreen.value = value
  emit('fullscreen', value)
}
function leaveForList(exit: () => void) {
  exit()
  emit('list')
}
/** What is pointed at from the list (its pin stands out) and from the map (its card does). */
const cardPointed = ref<string | null>(null)
const pinPointed = ref<string | null>(null)
/** The adverts in view, in the order of the search. */
const visible = computed(() => {
  const box = view.value?.bounds
  return box
    ? points.value.filter(({ lat, lng }) => inGeoBox(lat, lng, box)).map(({ key }) => key)
    : []
})
const railTitle = computed(() =>
  visible.value.length === 1
    ? 'Un aviso en esta parte del mapa'
    : `${formatNumber(visible.value.length)} avisos en esta parte del mapa`
)
const railKeys = computed(() => (rail.value ? visible.value.slice(0, railLimit.value) : []))
const railItems = computed(() =>
  railKeys.value.flatMap(id => {
    const land = cards.value.get(id)
    return land === null ? [] : [{ id, land }]
  })
)

// --- Their cards: the pins carry neither photo nor title --------------------------------------------
/** `null`: no longer on offer. Without an entry: not asked for yet. */
const cards = shallowRef(new Map<string, LandCard | null>())
const cardsFailed = ref(false)
let cardsRequest: AbortController | null = null
let cardsTimer: ReturnType<typeof setTimeout> | undefined
/** The one picked goes alone: nobody waits for the list behind its panel. */
const wanted = computed(() => (point.value ? [point.value.key] : zone.value ? [] : railKeys.value))
async function loadCards() {
  clearTimeout(cardsTimer)
  cardsRequest?.abort()
  cardsFailed.value = false
  const missing = wanted.value.filter(key => !cards.value.has(key))
  if (!missing.length) return
  const request = new AbortController()
  cardsRequest = request
  try {
    const found = new Map<string, LandCard>()
    for (let start = 0; start < missing.length; start += LAND_CARDS_MAX) {
      const { items } = await $fetch<{ items: LandCard[] }>('/api/land/tarjetas', {
        query: { claves: missing.slice(start, start + LAND_CARDS_MAX).join(',') },
        signal: request.signal,
      })
      for (const item of items) found.set(item.key, item)
    }
    if (request.signal.aborted) return
    const next = new Map(cards.value)
    for (const key of missing) next.set(key, found.get(key) ?? null)
    for (const key of next.keys()) {
      if (next.size <= CARD_MEMORY) break
      next.delete(key)
    }
    cards.value = next
  } catch {
    if (!request.signal.aborted) cardsFailed.value = true
  }
}
watch(wanted, () => {
  clearTimeout(cardsTimer)
  // Dragging the map says «the camera stopped» several times in a row; a pin is answered at once.
  if (point.value) void loadCards()
  else cardsTimer = setTimeout(() => void loadCards(), 200)
})
// The pin stays in view beside its panel, whose height is known once the card is in.
watch(
  () => point.value && cards.value.has(point.value.key),
  async ready => {
    if (!ready) return
    await nextTick()
    reveal()
  }
)

onBeforeUnmount(() => {
  clearTimeout(cardsTimer)
  cardsRequest?.abort()
  // The page went to the list with the map in full screen: its filters go back to their column.
  if (fullscreen.value) emit('fullscreen', false)
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.land-map) :where(p, h3) {
    margin: 0;
  }
}
.land-map {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.land-map__summary {
  font-weight: 600;
}
.land-map__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  font-size: var(--cu-font-meta);
}
.land-map__legend > li {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
/* The same shapes the map draws (components/map/LocationsMap.vue), at the size of the text. */
.land-map__pill {
  padding: 2px 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  font-weight: 700;
}
.land-map__badge {
  padding: 1px 6px;
  border-radius: var(--cu-radius-xs);
  background: #123f65;
  color: #fff;
  font-weight: 700;
}
.land-map__progress {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
}
.land-map__zones {
  display: grid;
  gap: var(--cu-space-2);
  justify-items: start;
  margin-top: var(--cu-space-3);
}
.land-map__places {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.land-map__places .v-btn {
  min-height: 44px;
}
</style>
