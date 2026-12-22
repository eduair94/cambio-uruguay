<!--
  El mapa del trayecto: la salida (A), la llegada (B) y la ruta entre las dos, sobre los tiles de
  OpenStreetMap. Tocar el mapa emite `marcar`; arrastrar un marcador, `mover`. No calcula nada: lo
  hace MovilidadTrayecto.vue.
-->
<template>
  <div>
    <div
      ref="element"
      class="trayecto-map"
      role="application"
      aria-label="Mapa para elegir la salida y la llegada"
      data-testid="trayecto-mapa"
    />
    <p v-if="failed" class="cu-note" role="alert">
      No se pudo cargar el mapa. Buscá los dos lugares por su dirección.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { LatLngTuple, Map as LeafletMap, Marker, Polyline } from 'leaflet'
import { mapContainerAvailable } from '~/utils/mapContainer'
import { MAP_TILE_REFERRER_POLICY, MAP_TILE_URL_FALLBACK } from '~/utils/mapTiles'
import type { LatLng } from '~/utils/nearbyRates'

type Extremo = 'desde' | 'hasta'

const props = defineProps<{
  desde: LatLng | null
  hasta: LatLng | null
  linea: [number, number][]
}>()
const emit = defineEmits<{ marcar: [point: LatLng]; mover: [cual: Extremo, point: LatLng] }>()

const element = ref<HTMLElement | null>(null)
const failed = ref(false)
const config = useRuntimeConfig()
let L: typeof import('leaflet') | undefined
let map: LeafletMap | undefined
let resize: ResizeObserver | undefined
let casing: Polyline | undefined
let route: Polyline | undefined
let disposed = false
const markers: Record<Extremo, Marker | undefined> = { desde: undefined, hasta: undefined }

const LETRA: Record<Extremo, 'A' | 'B'> = { desde: 'A', hasta: 'B' }
const NOMBRE: Record<Extremo, string> = { desde: 'Salida', hasta: 'Llegada' }

function drawMarker(cual: Extremo) {
  if (!L || !map) return
  const point = props[cual]
  const current = markers[cual]
  if (!point) {
    current?.remove()
    markers[cual] = undefined
    return
  }
  if (current) {
    current.setLatLng(point)
    return
  }
  const letra = LETRA[cual]
  const marker = L.marker(point, {
    draggable: true,
    autoPan: true,
    title: `${NOMBRE[cual]}: arrastrala para moverla`,
    alt: NOMBRE[cual],
    icon: L.divIcon({
      className: `cu-trayecto-pin cu-trayecto-pin--map cu-trayecto-pin--${letra}`,
      html: letra,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    }),
  }).addTo(map)
  marker.on('dragend', () => {
    const { lat, lng } = marker.getLatLng()
    emit('mover', cual, { lat, lng })
  })
  markers[cual] = marker
}

function drawRoute() {
  if (!L || !map) return
  casing?.remove()
  route?.remove()
  casing = route = undefined
  if (props.linea.length < 2) return
  const line = props.linea as LatLngTuple[]
  // Los tiles son claros en los dos temas: el borde blanco separa la ruta de las calles de color.
  casing = L.polyline(line, { color: '#fff', weight: 9, opacity: 0.9, interactive: false })
  route = L.polyline(line, { color: '#1565c0', weight: 5, interactive: false })
  casing.addTo(map)
  route.addTo(map)
  // La ruta empieza en la calle más cercana, no en el punto tocado: los dos marcadores también entran.
  const bounds = route.getBounds()
  if (props.desde) bounds.extend(props.desde)
  if (props.hasta) bounds.extend(props.hasta)
  map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16, animate: false })
}

/** Un punto elegido en el buscador puede caer fuera de lo que se ve. */
function showPoint(point: LatLng | null) {
  if (!map || !point || map.getBounds().contains(point)) return
  map.setView(point, Math.max(map.getZoom(), 14), { animate: false })
}

onMounted(async () => {
  try {
    const mod = await import('leaflet')
    await import('leaflet/dist/leaflet.css')
    if (disposed || !mapContainerAvailable(element.value)) return
    L = (mod as { default?: typeof import('leaflet') }).default ?? mod
    map = L.map(element.value, { center: [-34.885, -56.165], zoom: 12 })
    L.tileLayer((config.public.tileUrl as string) || MAP_TILE_URL_FALLBACK, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
      referrerPolicy: MAP_TILE_REFERRER_POLICY,
    }).addTo(map)
    map.on('click', event => {
      const { lat, lng } = event.latlng.wrap()
      emit('marcar', { lat, lng })
    })
    // El popup entra con una transición: el mapa se mide de nuevo cuando termina de crecer.
    resize = new ResizeObserver(() => map?.invalidateSize())
    resize.observe(element.value)
    for (const cual of ['desde', 'hasta'] as const) {
      drawMarker(cual)
      showPoint(props[cual])
    }
    drawRoute()
  } catch {
    failed.value = true
  }
})

for (const cual of ['desde', 'hasta'] as const)
  watch(
    () => props[cual],
    point => {
      drawMarker(cual)
      showPoint(point)
    }
  )
watch(() => props.linea, drawRoute)

onBeforeUnmount(() => {
  disposed = true
  resize?.disconnect()
  map?.remove()
  map = undefined
})
</script>

<style scoped>
.trayecto-map {
  /* Deja ver el resultado debajo sin deslizar en una pantalla de 720 px. */
  height: clamp(220px, 34vh, 420px);
  border-radius: var(--cu-radius-sm);
  /* Los controles de Leaflet llegan a z-index 1000: su propia pila los deja debajo de los menús. */
  isolation: isolate;
}
.trayecto-map :deep(.leaflet-container),
.trayecto-map.leaflet-container {
  cursor: crosshair;
  font: inherit;
}
</style>
