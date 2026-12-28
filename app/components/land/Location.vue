<!--
  Where a land advert is, on a map: what the advert publishes, as exactly as it says it (a point, a zone
  drawn as a circle) or, when it publishes none, the place it names. On its page and in the quick view
  (`compact`).

    <LandLocation :land="land" :zone="data.zone" />   the page already has the zone
    <LandLocation :land="card" compact />             a card of the list: the zone is asked for

  Nothing of the map is downloaded until its place is about to be seen, and that place is reserved.
  In the quick view, which is a dialog, full screen is another dialog on top of it: the map's own full
  screen opens under any Vuetify popup.
-->
<template>
  <div class="land-location" data-testid="land-location">
    <div
      v-if="spot || waiting"
      ref="box"
      class="land-location__map"
      :class="{ 'land-location__map--compact': compact }"
    >
      <LocationsMap
        v-if="near && map"
        v-bind="map"
        :aerial="!compact"
        :fullscreen-by-page="compact"
        height="100%"
        @fullscreen-request="expanded = true"
        @zone-click="openZone($event.id)"
      />
      <LoadingState v-else variant="block" label="Cargando el mapa" />
    </div>
    <p v-if="spot || !waiting">{{ note }}</p>
    <VBtn
      v-if="searchMap"
      variant="outlined"
      prepend-icon="mdi-map-search-outline"
      class="land-location__search"
      :to="searchMap"
      data-testid="land-location-search"
      >Ver en el mapa con los demás</VBtn
    >

    <VDialog
      v-if="compact"
      v-model="expanded"
      fullscreen
      :transition="false"
      :close-on-back="false"
      :aria-labelledby="titleId"
      data-testid="land-location-dialog"
    >
      <div class="land-location__full">
        <DialogHeader
          title="Dónde queda"
          :title-id="titleId"
          close-label="Cerrar el mapa"
          @close="expanded = false"
        />
        <div class="land-location__stage">
          <LocationsMap v-if="map" v-bind="map" aerial free-gestures height="100%" />
        </div>
        <p class="land-location__caption">{{ note }}</p>
      </div>
    </VDialog>
  </div>
</template>

<script setup lang="ts">
import { LAND_PATH, type LandCard, type LandDetailResponse, type LandZone } from '~/utils/land'
import { landIsSearch, landMapTarget, landSpot } from '~/utils/landDetail'

const props = defineProps<{
  land: LandCard
  /** Its zone, or null when it has none. Without the prop it is asked for. */
  zone?: LandZone | null
  /** In the quick view: a lower map, whose full screen is a dialog. */
  compact?: boolean
}>()
const localePath = useLocalePath()
const route = useRoute()
const titleId = useId()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))

const asked = shallowRef<LandZone | null>(null)
const spot = computed(() => landSpot(props.land, props.zone ?? asked.value))
const waiting = ref(props.zone === undefined && !!props.land.zone && !spot.value)

const box = ref<HTMLElement | null>(null)
const near = ref(false)
let observer: IntersectionObserver | undefined
async function show() {
  near.value = true
  if (!waiting.value) return
  // Without an answer the text says it: the rest of the quick view does not depend on this.
  const detail = await $fetch<LandDetailResponse>(
    `/api/land/ficha/${encodeURIComponent(props.land.key)}`
  ).catch(() => null)
  asked.value = detail?.zone ?? null
  waiting.value = false
}
onMounted(() => {
  if (!box.value) return
  observer = new IntersectionObserver(
    entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer?.disconnect()
      void show()
    },
    { rootMargin: '200px 0px' }
  )
  observer.observe(box.value)
})
onBeforeUnmount(() => observer?.disconnect())

const pins = computed(() =>
  spot.value?.kind === 'point'
    ? [
        {
          id: props.land.key,
          origin: 'terrenos',
          name: props.land.title,
          dept: props.land.department,
          locality: props.land.place,
          address: '',
          phone: '',
          hours: '',
          lat: spot.value.lat,
          lng: spot.value.lng,
          mapUrl: '',
          source: props.land.source,
        },
      ]
    : []
)
const areas = computed(() =>
  spot.value?.kind === 'zone'
    ? [
        {
          id: spot.value.zone.key,
          lat: spot.value.lat,
          lng: spot.value.lng,
          count: spot.value.zone.adverts,
          label: spot.value.zone.place,
        },
      ]
    : []
)
/** How close each kind of spot is looked at: its circle, whole, with streets around it. */
const ZOOM = { point: 15, around: 16, shared: 14, zone: 13 } as const
const map = computed(() => {
  const at = spot.value
  if (!at) return null
  return {
    branches: pins.value,
    zones: areas.value,
    circles: 'radiusM' in at ? [{ lat: at.lat, lng: at.lng, radiusM: at.radiusM }] : [],
    center: [at.lat, at.lng] as [number, number],
    zoom: ZOOM[at.kind],
    popups: false,
    markerHitSize: 44,
  }
})
const NOTES = {
  point:
    'El punto es el que publica el aviso y puede no ser el lugar exacto: pedí el número de padrón y la ubicación a quien vende.',
  around:
    'El aviso marca una zona aproximada, no el punto exacto: pedí el número de padrón y la ubicación a quien vende.',
  shared:
    'Varios terrenos publican este mismo punto. Puede ser la entrada del barrio o el centro del lugar, así que el terreno puede estar a varias cuadras.',
  zone: 'El aviso no publica un punto, así que mostramos sólo la zona.',
} as const
const note = computed(() =>
  spot.value
    ? NOTES[spot.value.kind]
    : 'El aviso no dice en qué punto queda: pedí la ubicación y el número de padrón.'
)

const expanded = ref(false)
useOverlayHistory(expanded)

/**
 * The map of the directory, opened on this advert. From the quick view of a search, with its filters: the
 * advert is one of its results. From anywhere else, everything for sale in the same place.
 */
const searchMap = computed(() => {
  const ver = landMapTarget(props.land)
  if (!ver) return null
  if (props.compact && landIsSearch(route.path)) {
    const { pagina: _page, ...search } = route.query
    return { path: route.path, query: { ...search, vista: 'mapa', ver } }
  }
  const place = props.land.zone ? { zona: props.land.zone } : {}
  return { path: localePath(LAND_PATH), query: { ...place, vista: 'mapa', ver } }
})
function openZone(zona: string) {
  if (!props.compact) void navigateTo({ path: localePath(LAND_PATH), query: { zona } })
}
</script>

<style scoped>
.land-location {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.land-location > p {
  margin: 0;
}
.land-location__map {
  height: 360px;
  overflow: hidden;
  border: 1px solid var(--cu-panel-stroke);
  border-radius: var(--cu-radius-md);
}
.land-location__map--compact {
  height: 220px;
}
.land-location__search {
  justify-self: start;
  min-height: 44px;
}
.land-location__full {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  height: 100%;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}
.land-location__stage {
  min-height: 0;
}
.land-location__stage :deep(.locations-map-frame),
.land-location__stage :deep(.leaflet-container) {
  border-radius: 0;
}
.land-location__caption {
  margin: 0;
  /* The header of a dialog starts at 20px. */
  padding: var(--cu-space-3) 20px;
  padding-bottom: calc(var(--cu-space-3) + env(safe-area-inset-bottom, 0px));
}
</style>
