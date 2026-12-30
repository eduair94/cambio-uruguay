<template>
  <div>
    <div ref="element" class="zone-map" :aria-label="t('map')" />
    <p v-if="failed" role="status" class="map-error">{{ t('mapUnavailable') }}</p>
  </div>
</template>

<script setup lang="ts">
import type {
  Map as LeafletMap,
  GeoJSON,
  LatLngBoundsLiteral,
  LayerGroup,
  Path,
  Layer,
} from 'leaflet'
import type { GeoJsonObject, Feature } from 'geojson'
import { MAP_TILE_REFERRER_POLICY, MAP_TILE_URL_FALLBACK } from '~/utils/mapTiles'
import type { RentalZoneBoundaryCollection } from '~/utils/rentalZoneTypes'
import { rentalZoneMessages } from '~/utils/rentalZoneMessages'
import { numberedPins, type ZoneMapPoint } from '~/utils/zoneMap'

const props = defineProps<{
  boundaries: RentalZoneBoundaryCollection
  colors: Record<string, string>
  labels: Record<string, string>
  selectedId: string | null
  /** Places without a polygon, as a circle of `radius` px. They take `colors`, `labels` and `select` like a zone. */
  points?: readonly ZoneMapPoint[]
  /** Spots to look at, numbered in the order they come: the page lists them. They are not pressed. */
  pins?: readonly { lat: number; lng: number }[]
  /** What to frame, `[[south, west], [north, east]]`. Without it, the zones. */
  frame?: readonly (readonly [number, number])[]
}>()
const emit = defineEmits<{ select: [id: string]; failed: [] }>()
const { t } = useI18n({ useScope: 'local', messages: rentalZoneMessages })
const element = ref<HTMLElement>()
const failed = ref(false)
const config = useRuntimeConfig()
let map: LeafletMap | undefined
let shapes: GeoJSON | undefined
let extras: LayerGroup | undefined
let leaflet: typeof import('leaflet')
let observer: ResizeObserver | undefined
let disposed = false
let fitted = false
const style = (id: string) => ({
  color: props.selectedId === id ? '#102c4c' : '#ffffff',
  weight: props.selectedId === id ? 3 : 1,
  fillColor: props.colors[id] || '#d4d9df',
  fillOpacity: 0.78,
})
/** Drawing again removes the shape that has the focus: whoever was on it goes on from there. */
function keepingFocus(draw: () => void) {
  const id = element.value?.contains(document.activeElement)
    ? document.activeElement?.getAttribute('data-zone-id')
    : null
  draw()
  if (id)
    element.value
      ?.querySelector<SVGElement>(`[data-zone-id="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true })
}
function render() {
  if (!map || !leaflet) return
  shapes?.remove()
  shapes = leaflet
    .geoJSON(props.boundaries as GeoJsonObject, {
      style: feature => style(feature?.properties?.zoneId || ''),
      onEachFeature(feature: Feature, layer: Layer) {
        const id = String(feature.properties?.zoneId || '')
        pressable(layer as Path, id, String(feature.properties?.name || id))
      },
    })
    .addTo(map)
  renderExtras()
  if (!fitted && shapes.getBounds().isValid()) {
    if (props.frame) reframe()
    else map.fitBounds(shapes.getBounds(), { padding: [12, 12], animate: false })
    fitted = true
  }
}
/** A shape that works like a button, also with the keyboard. */
function pressable(layer: Path, id: string, name: string) {
  layer.on('click', () => emit('select', id))
  layer.on('add', () => {
    const path = layer.getElement()
    if (!path) return
    path.setAttribute('tabindex', '0')
    path.setAttribute('role', 'button')
    path.setAttribute('data-zone-id', id)
    path.setAttribute('aria-label', props.labels[id] || name)
    path.setAttribute('aria-pressed', String(props.selectedId === id))
    path.addEventListener('keydown', event => {
      const key = (event as KeyboardEvent).key
      if (key === 'Enter' || key === ' ') {
        event.preventDefault()
        emit('select', id)
      }
    })
  })
}
function renderExtras() {
  if (!map) return
  extras?.remove()
  extras = leaflet.layerGroup().addTo(map)
  for (const { id, lat, lng, radius } of props.points ?? []) {
    const circle = leaflet.circleMarker([lat, lng], { ...style(id), radius })
    pressable(circle, id, id)
    circle.addTo(extras)
  }
  for (const { lat, lng, numbers } of numberedPins(props.pins ?? [])) {
    const icon = leaflet.divIcon({
      className: 'zone-pin',
      html: numbers.join(' · '),
      iconSize: [24 * numbers.length, 24],
    })
    leaflet.marker([lat, lng], { icon, interactive: false, keyboard: false }).addTo(extras)
  }
}
function reframe() {
  if (props.frame)
    map?.fitBounds(props.frame as unknown as LatLngBoundsLiteral, {
      padding: [12, 12],
      animate: false,
    })
}
onMounted(async () => {
  try {
    leaflet = await import('leaflet')
    await import('leaflet/dist/leaflet.css')
    if (disposed || !element.value) return
    map = leaflet.map(element.value, { scrollWheelZoom: false }).setView([-34.86, -56.17], 11)
    leaflet
      .tileLayer((config.public.tileUrl as string) || MAP_TILE_URL_FALLBACK, {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
        referrerPolicy: MAP_TILE_REFERRER_POLICY,
      })
      .addTo(map)
    render()
    observer = new ResizeObserver(() => map?.invalidateSize())
    observer.observe(element.value)
  } catch {
    failed.value = true
    emit('failed')
  }
})
watch(
  () => [props.boundaries, props.colors, props.labels, props.points, props.pins],
  () => keepingFocus(render)
)
watch(() => props.frame, reframe)
watch(
  () => props.selectedId,
  () => {
    shapes?.eachLayer(layer => {
      const shape = layer as Path & { feature?: Feature }
      const id = String(shape.feature?.properties?.zoneId || '')
      shape.setStyle(style(id))
      shape.getElement()?.setAttribute('aria-pressed', String(props.selectedId === id))
    })
    if (props.points) keepingFocus(renderExtras)
  }
)
onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  map?.remove()
})
</script>

<style scoped>
.zone-map {
  height: min(56vh, 520px);
  min-height: 280px;
  border-radius: 8px;
  z-index: 0;
}
.zone-map :deep(.zone-pin) {
  display: grid;
  place-items: center;
  border: 2px solid #ffffff;
  border-radius: 12px;
  background: #102c4c;
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 700;
}
.map-error {
  margin: 12px 0 0;
}
.zone-map :deep(.leaflet-interactive:focus-visible) {
  outline: none;
  stroke: #102c4c;
  stroke-width: 4px;
}
.zone-map :deep(.leaflet-control-zoom a) {
  width: 44px;
  height: 44px;
  line-height: 44px;
}
</style>
