<!--
  Where a land advert is, on a map: the point it publishes or, when it publishes none, the place it
  says. On its page and in the quick view (`compact`).

    <LandLocation :land="land" :zone="data.zone" />   the page already has the zone
    <LandLocation :land="card" compact />             a card of the list: the zone is asked for

  Nothing of the map is downloaded until its place is about to be seen, and that place is reserved.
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
        v-if="near && spot"
        :aerial="!compact"
        :branches="pins"
        :zones="areas"
        :center="[spot.lat, spot.lng]"
        :zoom="spot.kind === 'point' ? 15 : 13"
        :popups="false"
        :marker-hit-size="44"
        height="100%"
        @zone-click="openZone($event.id)"
      />
      <LoadingState v-else variant="block" label="Cargando el mapa" />
    </div>
    <p v-if="spot?.kind === 'point'">
      El punto es el que publica el aviso y puede no ser el lugar exacto: pedí el número de padrón y
      la ubicación a quien vende.
    </p>
    <p v-else-if="spot">
      {{
        land.geo
          ? 'El punto del aviso lo comparten varios terrenos, así que mostramos sólo la zona.'
          : 'El aviso no publica un punto, así que mostramos sólo la zona.'
      }}
    </p>
    <p v-else-if="!waiting">
      El aviso no dice en qué punto queda: pedí la ubicación y el número de padrón.
    </p>
  </div>
</template>

<script setup lang="ts">
import { LAND_PATH, type LandCard, type LandDetailResponse, type LandZone } from '~/utils/land'
import { landSpot } from '~/utils/landDetail'

const props = defineProps<{
  land: LandCard
  /** Its zone, or null when it has none. Without the prop it is asked for. */
  zone?: LandZone | null
  /** In the quick view: a lower map, without its full screen (the page has it). */
  compact?: boolean
}>()
const localePath = useLocalePath()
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
  max-width: var(--cu-measure);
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
.land-location__map--compact :deep(.locations-map-fs) {
  display: none;
}
</style>
