<template>
  <client-only>
    <!-- Cooperative gestures (2026-12-01, owner: "al scrollear en mobile se queda trancado en el
         mapa"): a 70vh map that took every one-finger drag and every wheel turn swallowed the
         page scroll. Now one finger / a plain wheel scroll the PAGE and show a hint; two fingers,
         Ctrl+wheel or the full-screen mode move the map. Same contract as Google Maps embeds. -->
    <!-- Full screen moves the frame to <body>: an ancestor with a transform (a lifted card) would
         otherwise turn position:fixed into position:absolute inside it. -->
    <Teleport to="body" :disabled="!fullscreen">
      <div
        class="locations-map-frame"
        :class="{ 'locations-map-frame--fullscreen': fullscreen }"
        :style="{ height: fullscreen ? undefined : height }"
        @wheel.capture="onWheel"
        @touchstart.passive="onTouchStart"
        @touchmove.passive="onTouchMove"
      >
        <!-- Masked for session recordings: the map centres on the visitor or on the reference
           point they chose, and every tile URL is a position. -->
        <div ref="el" class="locations-map" data-clarity-mask="true" />
        <div v-if="hint" class="locations-map-hint" aria-hidden="true">
          <span>{{ hint === 'touch' ? text.touchHint : text.wheelHint }}</span>
        </div>
        <v-btn
          class="locations-map-fs"
          :icon="fullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
          :aria-label="fullscreen ? text.exitFullscreen : text.fullscreen"
          :aria-pressed="fullscreen"
          size="small"
          variant="elevated"
          color="surface"
          @click="toggleFullscreen"
        />
        <!-- What the page needs while the map fills the screen (search, filters, the list), so
             the visitor does not have to leave full screen to change anything. -->
        <div v-if="fullscreen && $slots.fullscreen" class="locations-map-overlay">
          <slot name="fullscreen" :exit="toggleFullscreen" />
        </div>
      </div>
    </Teleport>
    <template #fallback>
      <div
        class="locations-map locations-map--loading"
        :style="{ height }"
        data-clarity-mask="true"
      >
        <v-progress-circular indeterminate color="primary" />
      </div>
    </template>
  </client-only>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import type { BranchFieldSources } from '~/utils/branchCorrections'
import { MAP_TILE_REFERRER_POLICY, MAP_TILE_URL_FALLBACK } from '~/utils/mapTiles'
import { mapContainerAvailable } from '~/utils/mapContainer'

interface Branch {
  origin: string
  id: string
  name: string
  dept: string
  locality: string
  address: string
  phone: string
  hours: string
  lat: number
  lng: number
  mapUrl: string
  source: string
  fieldSources?: BranchFieldSources
}

interface CashPoint {
  network: string
  label: string
  id: string
  name: string
  address: string
  locality: string
  dept: string
  phone: string
  hours: string
  lat: number
  lng: number
}

interface AreaZone {
  id: string
  lat: number
  lng: number
  count: number
  /** Accessible description of a search area, not an individual property's location. */
  label: string
}

interface Props {
  branches: Branch[]
  center?: [number, number]
  zoom?: number
  height?: string
  userLocation?: { lat: number; lng: number } | null
  referencePoint?: { lat: number; lng: number } | null
  referenceLabel?: string
  radiusKm?: number
  highlightId?: string | null
  /** Disable Leaflet HTML popups when the page supplies its own contextual panel. */
  popups?: boolean
  /** Optional touch target around the unchanged visual dot. */
  markerHitSize?: number
  popupFor?: (b: Branch) => string
  directionsLabel?: string
  cashPoints?: CashPoint[]
  cashLabel?: string
  /** Optional area-navigation layer. Never counted as individual branch/property markers. */
  zones?: AreaZone[]
  /**
   * Encuadrar la cámara sobre los marcadores en el primer render con datos.
   *
   * Opt-in y no comportamiento por defecto para no tocar /mapa ni
   * /casa-de-cambio-cerca-de-mi, que abren a propósito en una vista fija.
   */
  fitToMarkers?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  center: () => [-34.9011, -56.1645], // Montevideo
  zoom: 7,
  height: '70vh',
  userLocation: null,
  referencePoint: null,
  referenceLabel: '',
  radiusKm: 0,
  highlightId: null,
  popups: true,
  markerHitSize: 0,
  popupFor: undefined,
  directionsLabel: 'Cómo llegar',
  cashPoints: () => [],
  cashLabel: 'Retiro de efectivo',
  zones: () => [],
  fitToMarkers: false,
})

const emit = defineEmits<{
  'marker-click': [branch: Branch]
  'zone-click': [zone: AreaZone]
  'map-click': []
  'map-point': [point: { lat: number; lng: number }]
  ready: []
  'fullscreen-change': [value: boolean]
}>()

const config = useRuntimeConfig()
const tileUrl = (config.public as any).tileUrl || MAP_TILE_URL_FALLBACK

const el = ref<HTMLElement | null>(null)
let L: any = null
let map: any = null
let cluster: any = null
let cashCluster: any = null
let zoneLayer: any = null
let userMarker: any = null
let referenceMarker: any = null
let radiusCircle: any = null
let initStarted = false
/** Bumped on unmount, so an init still awaiting its imports knows it belongs to a dead instance. */
let lifecycle = 0
/** Ya se encuadró sobre los datos: sólo se hace en el primer render con marcadores. */
let hasFitted = false
// --- Cooperative gestures and full screen --------------------------------------------------------
const MAP_TEXT = {
  es: {
    touchHint: 'Usá dos dedos para mover el mapa',
    wheelHint: 'Usá Ctrl + rueda para acercar el mapa',
    fullscreen: 'Ver el mapa en pantalla completa',
    exitFullscreen: 'Salir de pantalla completa',
  },
  en: {
    touchHint: 'Use two fingers to move the map',
    wheelHint: 'Use Ctrl + scroll to zoom the map',
    fullscreen: 'View the map full screen',
    exitFullscreen: 'Exit full screen',
  },
  pt: {
    touchHint: 'Use dois dedos para mover o mapa',
    wheelHint: 'Use Ctrl + roda para aproximar o mapa',
    fullscreen: 'Ver o mapa em tela cheia',
    exitFullscreen: 'Sair da tela cheia',
  },
} as const
const { locale } = useI18n()
const text = computed(
  () =>
    MAP_TEXT[(locale.value as keyof typeof MAP_TEXT) in MAP_TEXT ? (locale.value as 'es') : 'es']
)
const fullscreen = ref(false)
const hint = ref<'touch' | 'wheel' | null>(null)
let hintTimer: ReturnType<typeof setTimeout> | null = null
let resizeObserver: ResizeObserver | null = null
/** Touch-first device: one finger scrolls the page, so Leaflet's one-finger drag stays off. */
let coarse = false

function showHint(kind: 'touch' | 'wheel') {
  hint.value = kind
  if (hintTimer) clearTimeout(hintTimer)
  hintTimer = setTimeout(() => (hint.value = null), 1400)
}
function onWheel(event: WheelEvent) {
  // Trackpad pinch arrives as ctrl+wheel: it zooms, like Ctrl+wheel does.
  if (fullscreen.value || event.ctrlKey || event.metaKey) {
    hint.value = null
    return
  }
  // Captured on the frame, so the event never reaches Leaflet and the PAGE scrolls.
  event.stopPropagation()
  showHint('wheel')
}
let oneFinger = false
function onTouchStart(event: TouchEvent) {
  oneFinger = coarse && !fullscreen.value && event.touches.length === 1
  if (event.touches.length > 1) hint.value = null
}
function onTouchMove(event: TouchEvent) {
  if (oneFinger && event.touches.length === 1) showHint('touch')
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && fullscreen.value) toggleFullscreen()
}
async function toggleFullscreen() {
  fullscreen.value = !fullscreen.value
  emit('fullscreen-change', fullscreen.value)
  hint.value = null
  // CSS full screen, not the Fullscreen API: iPhone Safari only grants that API to <video>.
  document.documentElement.classList.toggle('locations-map-lock', fullscreen.value)
  if (fullscreen.value) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
  if (map && coarse) {
    if (fullscreen.value) map.dragging.enable()
    else map.dragging.disable()
  }
  await nextTick()
  map?.invalidateSize()
}

const markersById = new Map<string, any>()
const branchById = new Map<string, Branch>()
let currentHighlightId: string | null = null

// Stable colour per origin (hash → hue) so each casa is visually distinct.
function colorFor(origin: string): string {
  let h = 0
  for (let i = 0; i < origin.length; i++) h = (h * 31 + origin.charCodeAt(i)) % 360
  return `hsl(${h}, 70%, 45%)`
}

function pinIcon(origin: string, highlighted: boolean) {
  const c = colorFor(origin)
  const size = highlighted ? 18 : 12
  const hitSize = Math.max(size, props.markerHitSize)
  return L.divIcon({
    className: highlighted ? 'casa-pin casa-pin--selected' : 'casa-pin',
    html: `<span style="display:flex;width:${hitSize}px;height:${hitSize}px;align-items:center;justify-content:center"><span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${c};border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.5)"></span></span>`,
    iconSize: [hitSize, hitSize],
    iconAnchor: [hitSize / 2, hitSize / 2],
  })
}

function defaultPopup(b: Branch): string {
  const esc = (s: string) =>
    String(s).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
    )
  const rawDir =
    b.mapUrl && /^https?:\/\//i.test(b.mapUrl)
      ? b.mapUrl
      : `https://www.google.com/maps/search/${encodeURIComponent(`${b.name} ${b.address} ${b.locality}`)}`
  const dir = esc(rawDir)
  const fieldSources = Object.values(b.fieldSources || {})
    .filter((source, index, all) => all.findIndex(other => other.url === source.url) === index)
    .filter(source => /^https:\/\//i.test(source.url))
    .map(
      source =>
        `<br><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.publisher)}</a> · ${esc(source.verifiedAt)}`
    )
    .join('')
  return (
    `<strong>${esc(b.name || b.origin)}</strong><br>${esc(b.address)}<br>${esc(b.locality)}, ${esc(b.dept)}` +
    (b.hours ? `<br><em>${esc(b.hours)}</em>` : '') +
    (b.phone ? `<br>📞 ${esc(b.phone)}` : '') +
    fieldSources +
    `<br><a href="${dir}" target="_blank" rel="noopener">${esc(props.directionsLabel)} →</a>`
  )
}

async function init() {
  if (initStarted || !el.value) return
  initStarted = true
  const run = lifecycle
  try {
    // import('leaflet') yields the ESM namespace; L.map/tileLayer are named exports
    // but the markercluster plugin augments leaflet's *default* object (and window.L),
    // so use that — otherwise L.markerClusterGroup is undefined and init throws.
    const leafletMod: any = await import('leaflet')
    L = leafletMod.default ?? leafletMod
    if (import.meta.client) (window as any).L = L
    await import('leaflet.markercluster')
    await import('leaflet/dist/leaflet.css')
    await import('leaflet.markercluster/dist/MarkerCluster.css')
    await import('leaflet.markercluster/dist/MarkerCluster.Default.css')
  } catch (error) {
    if (run === lifecycle) initStarted = false
    throw error
  }

  // The imports above take a network round trip, and the visitor can leave the page meanwhile
  // (Sentry CAMBIO-URUGUAY-BACKEND-17, /casa/:item): this instance is then unmounted, `el` is null
  // and Leaflet throws "Map container not found" from a promise nobody awaits. The same race on a
  // div that another init already owns is "Map container is already initialized".
  const container = el.value
  if (run !== lifecycle || !mapContainerAvailable(container)) {
    if (run === lifecycle) initStarted = false
    return
  }

  coarse = window.matchMedia('(pointer: coarse)').matches
  // On a touch screen one finger belongs to the page; two fingers pan and zoom through
  // touchZoom, which follows the pinch's midpoint. The wheel is filtered in onWheel.
  map = L.map(container, { scrollWheelZoom: true, dragging: !coarse }).setView(
    props.center,
    props.zoom
  )
  map.on('click', (event: { originalEvent?: MouseEvent; latlng: { lat: number; lng: number } }) => {
    const target = event.originalEvent?.target
    // A cluster zoom, marker selection or map control must not dismiss the page's panel.
    if (
      target instanceof Element &&
      target.closest('.leaflet-marker-icon, .leaflet-popup, .leaflet-control')
    )
      return
    emit('map-click')
    emit('map-point', { lat: event.latlng.lat, lng: event.latlng.lng })
  })
  L.tileLayer(tileUrl, {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    referrerPolicy: MAP_TILE_REFERRER_POLICY,
  }).addTo(map)

  cluster = (L as any).markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 50 })
  map.addLayer(cluster)
  zoneLayer = L.layerGroup().addTo(map)
  renderMarkers()
  renderZones()

  cashCluster = (L as any).markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 60 })
  map.addLayer(cashCluster)
  renderCashPoints()

  renderUser()
  renderReference()
  // A map created inside a hidden column (the phone's list view) has no size; recompute it when
  // its box changes: shown again, rotated, or full screen.
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => map?.invalidateSize())
    resizeObserver.observe(container)
  }
  emit('ready')
}

function renderReference() {
  if (!map) return
  if (referenceMarker) map.removeLayer(referenceMarker)
  referenceMarker = null
  if (!props.referencePoint) return
  referenceMarker = L.marker([props.referencePoint.lat, props.referencePoint.lng], {
    icon: L.divIcon({
      className: 'reference-pin',
      html: '<span aria-hidden="true">+</span>',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    }),
    title: props.referenceLabel,
    alt: props.referenceLabel,
    interactive: false,
    keyboard: false,
    zIndexOffset: 1000,
  }).addTo(map)
}

function getCenter(): { lat: number; lng: number } | null {
  const point = map?.getCenter()
  return point ? { lat: point.lat, lng: point.lng } : null
}
function focusPoint(point: { lat: number; lng: number }) {
  if (!map) return
  // A late marker response must not replace the point the user explicitly chose.
  hasFitted = true
  map.setView([point.lat, point.lng], 16, { animate: false })
}

function cashIcon() {
  return L.divIcon({
    className: 'cash-pin',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:4px;background:#00897b;border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.5);color:#fff;font-size:10px;font-weight:700;line-height:1">$</span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  })
}

function cashPopup(p: CashPoint): string {
  const esc = (s: string) =>
    String(s).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
    )
  const q = encodeURIComponent(`${p.name} ${p.address} ${p.locality}`)
  const dir = esc(`https://www.google.com/maps/search/${q}`)
  return (
    `<strong>${esc(p.name || p.label)}</strong><br><span style="color:#00897b;font-weight:600">${esc(p.label)} · ${esc(props.cashLabel)}</span>` +
    (p.address ? `<br>${esc(p.address)}` : '') +
    (p.locality ? `<br>${esc(p.locality)}` : '') +
    (p.hours ? `<br><em>${esc(p.hours)}</em>` : '') +
    (p.phone ? `<br>📞 ${esc(p.phone)}` : '') +
    `<br><a href="${dir}" target="_blank" rel="noopener">${esc(props.directionsLabel)} →</a>`
  )
}

function renderCashPoints() {
  if (!cashCluster) return
  cashCluster.clearLayers()
  for (const p of props.cashPoints || []) {
    const label = p.name || p.label
    const m = L.marker([p.lat, p.lng], { icon: cashIcon(), title: label, alt: label })
    if (props.popups) m.bindPopup(cashPopup(p))
    cashCluster.addLayer(m)
  }
}

function renderMarkers() {
  if (!cluster) return
  cluster.clearLayers()
  markersById.clear()
  branchById.clear()
  const popup = props.popupFor || defaultPopup
  for (const b of props.branches) {
    // title/alt give the (keyboard-focusable) marker an accessible name so it
    // isn't an unnamed command for screen readers / axe `aria-command-name`.
    const label = b.name || b.origin
    const m = L.marker([b.lat, b.lng], {
      icon: pinIcon(b.origin, b.id === props.highlightId),
      title: label,
      alt: label,
    })
    if (props.popups) m.bindPopup(popup(b))
    m.on('click', () => emit('marker-click', b))
    markersById.set(b.id, m)
    branchById.set(b.id, b)
    cluster.addLayer(m)
  }
  currentHighlightId = props.highlightId ?? null
  fitOnce()
}

function renderZones() {
  if (!zoneLayer || !L) return
  zoneLayer.clearLayers()
  for (const zone of props.zones) {
    if (
      !Number.isFinite(zone.lat) ||
      !Number.isFinite(zone.lng) ||
      !Number.isInteger(zone.count) ||
      zone.count < 1
    )
      continue
    // DOM text avoids interpreting a source-derived area label as Leaflet popup HTML.
    const badge = document.createElement('span')
    badge.className = 'location-zone-badge'
    badge.textContent = String(zone.count)
    const tooltip = document.createElement('span')
    tooltip.textContent = zone.label
    const marker = L.marker([zone.lat, zone.lng], {
      icon: L.divIcon({
        className: 'location-zone-pin',
        html: badge,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      }),
      title: zone.label,
      alt: zone.label,
      // Area navigation must never cover a property's own marker or its cluster.
      zIndexOffset: -1000,
    })
    marker.bindTooltip(tooltip, { direction: 'top' })
    marker.on('click', () => emit('zone-click', zone))
    zoneLayer.addLayer(marker)
  }
  fitOnce()
}

/**
 * Encuadra la cámara sobre los marcadores, UNA sola vez.
 *
 * Tres cuidados, y los tres vienen de cómo se usa este componente:
 *
 *  1. Sólo el primer render con datos. `renderMarkers` corre con cada cambio de `branches`, y en
 *     el mapa de descuentos eso pasa con CADA chip de filtro: un fitBounds incondicional movería
 *     la cámara en cada toque, que es exactamente lo que nadie quiere mientras mira una zona.
 *  2. Bounds vacíos. `cluster.getBounds()` sin capas devuelve bounds inválidos y `fitBounds` tira
 *     "Bounds are not valid".
 *  3. La ubicación del visitante manda. Si ya se centró en dónde está parado, encuadrar sobre todo
 *     el país le saca de la pantalla lo único que le importaba.
 */
function fitOnce() {
  if (!props.fitToMarkers || hasFitted || !map || !cluster) return
  if (props.userLocation || props.referencePoint) return
  if (!props.branches.length && !props.zones.length) return
  const bounds = cluster.getBounds()
  for (const zone of props.zones)
    if (Number.isFinite(zone.lat) && Number.isFinite(zone.lng)) bounds.extend([zone.lat, zone.lng])
  if (!bounds || !bounds.isValid()) return
  hasFitted = true
  map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 })
}

// Swap only the affected marker icons when the highlight changes. A full
// renderMarkers() here would clearLayers() and rebuild every marker — which
// destroys the marker the user just clicked and closes its popup before it can
// show (the "double-click to open the popup" bug), since a marker click sets
// highlightId in the same tick.
function applyHighlight(id: string | null) {
  const next = id ?? null
  if (currentHighlightId === next) return
  const prev = currentHighlightId
  if (prev) {
    const m = markersById.get(prev)
    const b = branchById.get(prev)
    if (m && b) m.setIcon(pinIcon(b.origin, false))
  }
  if (next) {
    const m = markersById.get(next)
    const b = branchById.get(next)
    if (m && b) m.setIcon(pinIcon(b.origin, true))
  }
  currentHighlightId = next
}

function renderUser() {
  if (!map) return
  if (userMarker) {
    map.removeLayer(userMarker)
    userMarker = null
  }
  if (radiusCircle) {
    map.removeLayer(radiusCircle)
    radiusCircle = null
  }
  if (!props.userLocation) return
  const ll: [number, number] = [props.userLocation.lat, props.userLocation.lng]
  userMarker = L.circleMarker(ll, {
    radius: 7,
    color: '#1976d2',
    fillColor: '#1976d2',
    fillOpacity: 1,
  }).addTo(map)
  if (props.radiusKm && props.radiusKm > 0) {
    radiusCircle = L.circle(ll, {
      radius: props.radiusKm * 1000,
      color: '#1976d2',
      weight: 1,
      fillOpacity: 0.05,
    }).addTo(map)
    map.fitBounds(radiusCircle.getBounds(), { padding: [20, 20] })
  } else {
    map.setView(ll, 13)
  }
}

// Public-ish helper the page can call by ref to focus a branch.
function focusBranch(id: string) {
  const m = markersById.get(id)
  if (m && map && cluster) {
    cluster.zoomToShowLayer(m, () => {
      if (props.popups) m.openPopup()
    })
  }
}

/** Restore keyboard focus without moving the document or revealing an offscreen marker. */
function focusMarker(id: string): boolean {
  const markerElement = markersById.get(id)?.getElement()
  const mapElement = el.value
  if (!(markerElement instanceof HTMLElement) || !markerElement.isConnected || !mapElement)
    return false
  const markerBounds = markerElement.getBoundingClientRect()
  const mapBounds = mapElement.getBoundingClientRect()
  // Leaflet pans on focus. Only focus an already visible marker; otherwise the parent can
  // focus the map region and preserve the camera chosen while its detail panel was open.
  if (
    !markerBounds.width ||
    !markerBounds.height ||
    markerBounds.left < mapBounds.left ||
    markerBounds.right > mapBounds.right ||
    markerBounds.top < mapBounds.top ||
    markerBounds.bottom > mapBounds.bottom
  )
    return false
  markerElement.focus({ preventScroll: true })
  return document.activeElement === markerElement
}

/** Keep the selected point in the area left visible by the page's detail panel. */
function revealMarker(
  id: string,
  padding: { top: number; right: number; bottom: number; left: number }
): void {
  const marker = markersById.get(id)
  // A clustered marker must not trigger a zoom or reveal a different world copy.
  if (!map || !marker || !map.hasLayer(marker)) return
  const size = map.getSize()
  if (size.x < 44 || size.y < 44) return
  const clampAxis = (start: number, end: number, dimension: number) => {
    const available = dimension - 44
    const safe = (value: number) =>
      Number.isFinite(value) ? Math.min(available, Math.max(0, value)) : 0
    const first = safe(start)
    const last = safe(end)
    const scale = Math.min(1, available / Math.max(1, first + last))
    return [first * scale, last * scale]
  }
  const [left, right] = clampAxis(padding.left, padding.right, size.x)
  const [top, bottom] = clampAxis(padding.top, padding.bottom, size.y)
  map.panInside(marker.getLatLng(), {
    paddingTopLeft: [left, top],
    paddingBottomRight: [right, bottom],
    animate: false,
  })
}
/** Leave full screen from the page (e.g. after choosing an item in a sheet that opened over it). */
function exitFullscreen() {
  if (fullscreen.value) void toggleFullscreen()
}
defineExpose({ focusBranch, focusMarker, revealMarker, getCenter, focusPoint, exitFullscreen })

// <client-only> renders its default-slot div AFTER this component's onMounted
// fires, so el.value can still be null here. Watch the ref and init the moment
// the div attaches; the initStarted guard keeps it to a single run.
onMounted(init)
watch(el, () => {
  if (el.value) init()
})
onBeforeUnmount(() => {
  lifecycle++
  if (hintTimer) clearTimeout(hintTimer)
  resizeObserver?.disconnect()
  resizeObserver = null
  window.removeEventListener('keydown', onKeydown)
  if (fullscreen.value) document.documentElement.classList.remove('locations-map-lock')
  if (map) {
    map.remove()
    map = null
  }
  cluster = null
  cashCluster = null
  zoneLayer = null
  userMarker = null
  referenceMarker = null
  radiusCircle = null
  initStarted = false
  hasFitted = false
  markersById.clear()
  branchById.clear()
  currentHighlightId = null
})

watch(
  () => props.branches,
  () => renderMarkers(),
  { deep: false }
)
watch(
  () => props.zones,
  () => renderZones(),
  { deep: false }
)
watch(
  () => props.cashPoints,
  () => renderCashPoints(),
  { deep: false }
)
watch(
  () => [props.popups, props.markerHitSize],
  () => {
    renderMarkers()
    renderCashPoints()
  }
)
watch(
  () => [props.userLocation, props.radiusKm],
  () => renderUser(),
  { deep: true }
)
watch(() => [props.referencePoint, props.referenceLabel], renderReference, { deep: true })
watch(
  () => props.highlightId,
  id => applyHighlight(id ?? null)
)
</script>

<style scoped>
.locations-map-frame {
  position: relative;
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
}
.locations-map {
  width: 100%;
  height: 100%;
  z-index: 0;
}
/* Above the app bar and the bottom navigation; below Vuetify dialogs and snackbars. */
.locations-map-frame--fullscreen {
  position: fixed;
  inset: 0;
  z-index: 1900;
  border-radius: 0;
  padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
    env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
  background: rgb(var(--v-theme-surface));
}
.locations-map-fs {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
}
.locations-map-frame--fullscreen .locations-map-fs {
  top: calc(12px + env(safe-area-inset-top, 0px));
  right: calc(12px + env(safe-area-inset-right, 0px));
}
.locations-map-overlay {
  position: absolute;
  z-index: 3;
  left: calc(12px + env(safe-area-inset-left, 0px));
  right: calc(12px + env(safe-area-inset-right, 0px));
  /* Above Leaflet's attribution line, which has to stay readable. */
  bottom: calc(28px + env(safe-area-inset-bottom, 0px));
  pointer-events: none;
}
.locations-map-overlay > :deep(*) {
  pointer-events: auto;
}
.locations-map-hint {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-weight: 600;
  text-align: center;
  pointer-events: none;
}
.locations-map--loading {
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.04);
}
.locations-map :deep(.reference-pin) {
  display: grid;
  place-items: center;
  background: #1565c0;
  color: #fff;
  border: 3px solid #fff;
  border-radius: 50%;
  font-size: 26px;
  line-height: 1;
  font-weight: 700;
}
.locations-map :deep(.location-zone-badge) {
  display: flex;
  width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  border: 2px dashed #fff;
  border-radius: 12px;
  background: #123f65;
  color: #fff;
  font-size: 15px;
  font-weight: 800;
  line-height: 1;
}
.locations-map :deep(.location-zone-pin:focus-visible) {
  outline: 3px solid #123f65;
  outline-offset: 3px;
}
</style>

<style>
/* Full-screen map: the page behind it must not scroll (iOS scrolls the body under a fixed layer). */
html.locations-map-lock,
html.locations-map-lock body {
  overflow: hidden;
}
</style>
