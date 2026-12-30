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
        ref="frame"
        class="locations-map-frame"
        :class="{
          'locations-map-frame--fullscreen': fullscreen,
          'locations-map-frame--aside': $slots.aside,
          'locations-map-frame--pick': pickPoint,
        }"
        :style="{
          height: fullscreen ? undefined : height,
          '--map-aside': $slots.aside && asideWidth ? asideWidth : undefined,
        }"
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
        <MapAerialSwitch
          v-if="aerial && drawn"
          :leaflet="drawn.leaflet"
          :map="drawn.map"
          :position="zoomPosition"
        />
        <v-btn
          v-if="!freeGestures"
          class="locations-map-fs"
          :icon="fullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
          :aria-label="fullscreen ? text.exitFullscreen : text.fullscreen"
          :aria-pressed="fullscreen"
          :size="fullscreen ? 48 : 'small'"
          variant="elevated"
          color="surface"
          @click="fullscreenByPage ? emit('fullscreen-request') : toggleFullscreen()"
        />
        <!-- What the page needs while the map fills the screen (search, filters, the list), so
             the visitor does not have to leave full screen to change anything. -->
        <div
          v-if="fullscreen && $slots.fullscreen"
          ref="fullscreenBar"
          class="locations-map-overlay"
        >
          <slot name="fullscreen" :exit="toggleFullscreen" />
        </div>
        <!-- What the page floats over the map at ANY size (its own bar, the panel of the selected
             point). It lives inside the frame, so it travels with it to full screen: a panel the
             page kept beside the map stayed behind, under the full-screen layer (rentals, until
             2026-12-05: a point could be tapped in full screen and nothing showed). -->
        <div v-if="$slots.overlay" class="locations-map-layer" data-map-layer>
          <slot name="overlay" :fullscreen="fullscreen" :exit="exitFullscreen" />
        </div>
        <!-- A column of the page's own beside the map (the list of what is on screen). The frame
             makes room for it, so the map and everything floating on it stop where it starts:
             a pin under a panel that only floats over the map cannot be seen or tapped. -->
        <aside v-if="$slots.aside" class="locations-map-aside" data-map-layer>
          <slot name="aside" :fullscreen="fullscreen" :exit="exitFullscreen" />
        </aside>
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
import { computed, nextTick, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { BranchFieldSources } from '~/utils/branchCorrections'
import { localityAndDept } from '~/utils/branchLocality'
import { MAP_TILE_REFERRER_POLICY, MAP_TILE_URL_FALLBACK } from '~/utils/mapTiles'
import { CLUSTER_LOADING, fillCluster } from '~/utils/clusterFill'
import { mapContainerAvailable } from '~/utils/mapContainer'
import { boundsWithin, type GeoBox, type MapView } from '~/utils/mapFit'
import { placeZones, type MapBox, type MapObstacle } from '~/utils/mapZones'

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
  /**
   * Text drawn ON the marker (a price). With it the marker is a pill instead of a dot: on a map of
   * things for rent or sale the price is what the visitor is comparing, and a dot makes them tap
   * every point to read it.
   */
  label?: string
  /**
   * An MDI icon class (`mdi-silverware-fork-knife`) drawn on the marker: what KIND of place it is,
   * so a restaurant and a pharmacy differ before anyone taps. Anything that is not a plain
   * `mdi-…` class name is ignored (it goes into the marker's HTML).
   */
  icon?: string
  /** What the icon means, in words, for screen readers («Restaurantes»). */
  iconLabel?: string
  /** `#rrggbb` of the marker, when the colour means something. Without it, one per `origin`. */
  color?: string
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
  /**
   * Optional overrides so another kind of point can share this layer (the BCU-licensed casas
   * without published rates on /mapa): the line under the name, the pin colour and glyph, and an
   * internal link drawn above the directions.
   */
  tag?: string
  color?: string
  glyph?: string
  link?: { url: string; label: string }
}

interface AreaZone {
  id: string
  lat: number
  lng: number
  count: number
  /** Accessible description of a search area, not an individual property's location. */
  label: string
}

interface MapCircle {
  lat: number
  lng: number
  radiusM: number
}

interface Props {
  branches: Branch[]
  center?: [number, number]
  zoom?: number
  height?: string
  userLocation?: { lat: number; lng: number } | null
  /**
   * The visitor can move their point: it is drawn as a pin that drags (with a mouse anywhere; by
   * touch only in full screen, where one finger moves the map and not the page) and the map emits
   * `user-location-move` when it is dropped. Without it the point is the fixed blue dot.
   */
  userLocationMovable?: boolean
  /**
   * The page is waiting for a tap on the map to place the point (it listens to `map-point`): the
   * cursor becomes a crosshair so the map says what the next click does.
   */
  pickPoint?: boolean
  referencePoint?: { lat: number; lng: number } | null
  referenceLabel?: string
  radiusKm?: number
  highlightId?: string | null
  /**
   * A point the page is pointing at from outside the map (the card under the cursor in a list).
   * Lighter than `highlightId`: nothing is selected, the pin (or the group that holds it) only
   * stands out so the eye finds it.
   */
  hoverId?: string | null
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
   * Zoom from which the area layer is drawn; 0 draws it always. Sixty neighbourhood badges of one
   * city at country zoom pile up on a single spot and hide the groups under them.
   */
  zoneMinZoom?: number
  /** Zones drawn to scale: where something is when only its surroundings are known. */
  circles?: MapCircle[]
  /** An area without room for its badge is counted by the badge or the group it is under. */
  mergeZones?: boolean
  /**
   * Encuadrar la cámara sobre los marcadores en el primer render con datos.
   *
   * Opt-in y no comportamiento por defecto para no tocar /mapa ni
   * /casa-de-cambio-cerca-de-mi, que abren a propósito en una vista fija.
   */
  fitToMarkers?: boolean
  /** Al cambiar, el próximo render con marcadores vuelve a encuadrar (cambió DÓNDE se busca). */
  fitKey?: string
  /**
   * Dónde se busca (sur, oeste, norte, este). Con ella el encuadre sale sólo de los marcadores que
   * caen adentro: uno con la coordenada mal puesta a 400 km se sigue dibujando, pero ya no aleja
   * la cámara hasta mostrar el país. Si ninguno cae adentro, encuadran todos.
   */
  fitWithin?: GeoBox | null
  /**
   * La caja que la persona trae de un enlace («mirá estos descuentos en Pocitos»). Se muestra en
   * lugar del encuadre automático y cuenta como movida por ella: la página que filtra por lo que
   * se ve en el mapa filtra por esa zona desde el primer momento.
   */
  initialBox?: GeoBox | null
  /**
   * `brand`: los grupos van en un solo tono, con el número. El arcoíris verde/amarillo/naranja de
   * markercluster pinta el tamaño del grupo con un color que nadie explica.
   */
  clusterTone?: 'default' | 'brand'
  /**
   * Radio (px) dentro del que los marcadores se agrupan. Con rótulo tiene que ser el ancho de
   * una píldora (unos 80 px): con los 50 de los puntos, dos avisos a 60 px se pisaban el precio.
   * Se lee al crear el mapa.
   */
  clusterRadius?: number
  /** Dónde va el control de zoom: abajo cuando la página pone su barra arriba del mapa. */
  zoomPosition?: 'topleft' | 'topright' | 'bottomleft' | 'bottomright'
  /**
   * Width of the page's column (slot `aside`), as a CSS length. Empty keeps the default, which
   * fits one card per row; a list that shows two per row asks for more.
   */
  asideWidth?: string
  /**
   * Offer the official aerial photo as the other base of the map («Mapa / Foto aérea», see
   * map/AerialSwitch.vue). For pages where the ground itself is what the visitor is looking at.
   */
  aerial?: boolean
  /**
   * The full-screen button only tells the page (`fullscreen-request`). For a map inside a dialog,
   * where the frame would open under it: the page opens the map in a dialog of its own.
   */
  fullscreenByPage?: boolean
  /**
   * One finger and the wheel move the map. For a map that fills its window or its dialog: there is
   * no page to scroll under it, and nothing larger to open.
   */
  freeGestures?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  center: () => [-34.9011, -56.1645], // Montevideo
  zoom: 7,
  height: '70vh',
  userLocation: null,
  userLocationMovable: false,
  pickPoint: false,
  referencePoint: null,
  referenceLabel: '',
  radiusKm: 0,
  highlightId: null,
  hoverId: null,
  popups: true,
  markerHitSize: 0,
  popupFor: undefined,
  directionsLabel: 'Cómo llegar',
  cashPoints: () => [],
  cashLabel: 'Retiro de efectivo',
  zones: () => [],
  circles: () => [],
  zoneMinZoom: 0,
  mergeZones: false,
  fitToMarkers: false,
  fitKey: '',
  fitWithin: null,
  initialBox: null,
  clusterTone: 'default',
  clusterRadius: 50,
  zoomPosition: 'topleft',
  asideWidth: '',
  aerial: false,
  fullscreenByPage: false,
  freeGestures: false,
})

const emit = defineEmits<{
  'marker-click': [branch: Branch]
  /** The pointer is over a marker (its id) or left it (null). Mouse only. */
  'marker-hover': [id: string | null]
  'zone-click': [zone: AreaZone]
  'map-click': []
  'map-point': [point: { lat: number; lng: number }]
  /** The visitor dropped their point somewhere else (`userLocationMovable`). */
  'user-location-move': [point: { lat: number; lng: number }]
  ready: []
  'fullscreen-change': [value: boolean]
  /** The full-screen button of a map with `fullscreenByPage`. */
  'fullscreen-request': []
  /**
   * The camera settled: what is on screen (south, west, north, east) and at which zoom. `user` is
   * false while the camera is where the automatic framing left it, so a page can tell "the map
   * framed the results" from "someone moved the map".
   */
  'view-change': [view: MapView]
  /** A link of the site inside a popup was followed (the page can remember where it was). */
  'popup-link': [href: string]
}>()

const config = useRuntimeConfig()
const tileUrl = (config.public as any).tileUrl || MAP_TILE_URL_FALLBACK

const el = ref<HTMLElement | null>(null)
const frame = ref<HTMLElement | null>(null)
/** La barra que la página pone abajo en pantalla completa: el encuadre no deja puntos debajo. */
const fullscreenBar = ref<HTMLElement | null>(null)
let L: any = null
let map: any = null
/** The finished map, for the pieces of the template that draw on it. */
const drawn = shallowRef<{ leaflet: any; map: any } | null>(null)
let cluster: any = null
let cashCluster: any = null
let zoneLayer: any = null
let circleLayer: any = null
/** Every area marker, biggest first: the ones the layer shows are picked from here (see declutterZones). */
interface ZoneMarker {
  marker: any
  zone: AreaZone
  badge: HTMLElement
  tooltip: HTMLElement
  /** The areas under it that it counts too. */
  joined: AreaZone[]
}
let zoneMarkers: ZoneMarker[] = []
let userMarker: any = null
/** The next `renderUser` comes from a drop of the pin: it must not reframe the map. */
let keepCameraOnce = false
/** The pin was moved with the keyboard: the one drawn in its place takes the focus back. */
let refocusUserPin = false
let referenceMarker: any = null
let radiusCircle: any = null
let initStarted = false
/** Bumped on unmount, so an init still awaiting its imports knows it belongs to a dead instance. */
let lifecycle = 0
/** Ya se encuadró sobre los datos: sólo se hace en el primer render con marcadores. */
let hasFitted = false
/** Margen (px) y tope de zoom del encuadre automático. */
const FIT_PADDING = 24
const FIT_MAX_ZOOM = 14
/** Cuánto puede correrse el centro sin que cuente como «alguien movió el mapa»: cada
 *  `invalidateSize` lo corre hasta medio píxel por redondeo. */
const FRAME_DRIFT_PX = 12
/**
 * Sobre qué caja encuadró la cámara el último encuadre automático y dónde la dejó. Mientras siga
 * ahí nadie movió el mapa, y al entrar o salir de pantalla completa se encuadra la misma caja en
 * el lienzo nuevo: el zoom que entra en una columna de 300 px desperdicia una pantalla de 1.280.
 */
let framed: { bounds: any; center: any; zoom: number } | null = null
// --- Cooperative gestures and full screen --------------------------------------------------------
const MAP_TEXT = {
  es: {
    touchHint: 'Usá dos dedos para mover el mapa',
    wheelHint: 'Usá Ctrl + rueda para acercar el mapa',
    fullscreen: 'Ver el mapa en pantalla completa',
    exitFullscreen: 'Salir de pantalla completa',
    group: 'lugares: acercá el mapa para verlos',
    movePoint: 'Tu punto: arrastralo, o movelo con las flechas, para buscar desde otro lugar',
  },
  en: {
    touchHint: 'Use two fingers to move the map',
    wheelHint: 'Use Ctrl + scroll to zoom the map',
    fullscreen: 'View the map full screen',
    exitFullscreen: 'Exit full screen',
    group: 'places: zoom in to see them',
    movePoint: 'Your point: drag it, or move it with the arrow keys, to search from somewhere else',
  },
  pt: {
    touchHint: 'Use dois dedos para mover o mapa',
    wheelHint: 'Use Ctrl + roda para aproximar o mapa',
    fullscreen: 'Ver o mapa em tela cheia',
    exitFullscreen: 'Sair da tela cheia',
    group: 'lugares: aproxime o mapa para vê-los',
    movePoint: 'Seu ponto: arraste, ou mova com as setas, para buscar a partir de outro lugar',
  },
} as const
const { locale } = useI18n()
const text = computed(
  () =>
    MAP_TEXT[(locale.value as keyof typeof MAP_TEXT) in MAP_TEXT ? (locale.value as 'es') : 'es']
)
const fullscreen = ref(false)
/** The map is all there is on screen: no page under it waits for the finger or the wheel. */
const ownsGestures = computed(() => fullscreen.value || props.freeGestures)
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
/** The event started on the page's own layer (its bar, its panel): the map has no say in it. */
function onPageLayer(event: Event): boolean {
  return event.target instanceof Element && !!event.target.closest('[data-map-layer]')
}
function onWheel(event: WheelEvent) {
  if (onPageLayer(event)) return
  // Trackpad pinch arrives as ctrl+wheel: it zooms, like Ctrl+wheel does.
  if (ownsGestures.value || event.ctrlKey || event.metaKey) {
    hint.value = null
    return
  }
  // Captured on the frame, so the event never reaches Leaflet and the PAGE scrolls.
  event.stopPropagation()
  showHint('wheel')
}
let oneFinger = false
function onTouchStart(event: TouchEvent) {
  oneFinger = coarse && !ownsGestures.value && event.touches.length === 1 && !onPageLayer(event)
  if (event.touches.length > 1) hint.value = null
}
function onTouchMove(event: TouchEvent) {
  if (oneFinger && event.touches.length === 1) showHint('touch')
}
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !fullscreen.value || event.defaultPrevented) return
  // Something of the page is open on top of the map (the filters, a menu, the point's panel): Esc
  // is theirs. Leaving full screen from under an open dialog closed the wrong thing.
  if (document.querySelector('.v-dialog.v-overlay--active, .v-menu.v-overlay--active')) return
  toggleFullscreen()
}
/*
 * Atrás sale de la pantalla completa en vez de dejar la página (DESIGN.md, «Back closes the
 * popup»): el mapa a pantalla completa tapa todo, y quien toca Atrás quiere volver a lo que tenía
 * debajo.
 *
 * Una navegación que se queda en esta página (aplicar un filtro desde el mapa, sacar un chip) no
 * tiene que sacar al visitante de la pantalla completa: el historial retira la entrada antes de
 * navegar, como con cualquier popup, y acá se vuelve a apilar cuando la ruta ya cambió. Si la
 * navegación se va a OTRA página no se repone nada: esta página sigue montada mientras la nueva
 * carga sus datos, y reponerla ahí apilaba una entrada sobre la página de destino.
 */
const historyPaused = ref(false)
useOverlayHistory(() => fullscreen.value && !historyPaused.value, {
  close: reason => {
    if (reason === 'navigation') historyPaused.value = true
    else if (fullscreen.value) void toggleFullscreen()
  },
})
// Terminó una navegación dentro de la misma página (también si se abortó por ir a la misma
// dirección): se repone la entrada. El idioma va en el path, así que cambiar de idioma es irse.
const stopAfterEach = import.meta.client
  ? useRouter().afterEach((to, from) => {
      if (to.path === from.path) historyPaused.value = false
    })
  : null

async function toggleFullscreen() {
  fullscreen.value = !fullscreen.value
  emit('fullscreen-change', fullscreen.value)
  hint.value = null
  // CSS full screen, not the Fullscreen API: iPhone Safari only grants that API to <video>.
  document.documentElement.classList.toggle('locations-map-lock', fullscreen.value)
  if (fullscreen.value) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
  if (map && coarse) {
    if (ownsGestures.value) map.dragging.enable()
    else map.dragging.disable()
  }
  syncUserDrag()
  await nextTick()
  if (!map) return
  // Se pregunta ANTES de medir el lienzo nuevo: importa si la cámara seguía donde la dejó el
  // encuadre. Quien ya eligió qué mirar conserva su vista al cambiar de tamaño.
  const reframe = cameraUnmoved()
  map.invalidateSize()
  if (reframe && framed) frameOn(framed.bounds, false)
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

const escapeHtml = (text: string) =>
  String(text).replace(
    /[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
  )
/** Points already opened in this visit: their pill goes quiet, so the map shows what is left. */
const seenIds = new Set<string>()

/**
 * A marker that carries its text. Leaflet needs the icon's size up front and the text is not
 * measured: the width is estimated from its length (13px bold, tabular figures) and the pill is
 * centred in that box, so a pixel or two of error only moves its padding. The box is at least
 * `markerHitSize` tall for the finger.
 */
const MDI_CLASS = /^mdi-[a-z0-9-]+$/
/** The marker's icon class, or '' when there is none or it is not a plain MDI class name. */
function markerIcon(b: Branch): string {
  return b.icon && MDI_CLASS.test(b.icon) ? b.icon : ''
}
/** «Café del Centro, Restaurantes »: the place and its kind, read before the number. */
function markerSrText(b: Branch): string {
  return `${escapeHtml(b.name)}${b.iconLabel ? `, ${escapeHtml(b.iconLabel)}` : ''} `
}

function labelIcon(b: Branch, highlighted: boolean) {
  const text = b.label || ''
  const icon = markerIcon(b)
  // Same class names as the dot (`casa-pin`, `casa-pin--selected`): tests and page code find a
  // marker by them whatever it looks like.
  const state = highlighted ? ' casa-pin--selected' : seenIds.has(b.id) ? ' casa-pin--seen' : ''
  // The icon is 14px plus 3px of air before the text.
  const width = Math.round(text.length * 7.5) + 20 + (icon ? 17 : 0)
  const height = Math.max(28, props.markerHitSize)
  const iconHtml = icon ? `<span class="mdi ${icon} map-pill__icon" aria-hidden="true"></span>` : ''
  return L.divIcon({
    className: `casa-pin casa-pin--label${state}`,
    // The place first, for whoever cannot see the map: «Pocitos $ 22.000», not a bare price.
    html: `<span class="map-pill"><span class="d-sr-only">${markerSrText(b)}</span><span class="map-pill__text">${iconHtml}${escapeHtml(text)}</span></span>`,
    iconSize: [width, height],
    iconAnchor: [width / 2, height / 2],
  })
}

function pinIcon(b: Branch, highlighted: boolean) {
  if (b.label) return labelIcon(b, highlighted)
  const c = b.color && /^#[\da-f]{6}$/i.test(b.color) ? b.color : colorFor(b.origin)
  const icon = markerIcon(b)
  if (icon) {
    // A dot with the place's kind inside, in the issuer's colour: 12px could not hold an icon.
    const size = highlighted ? 30 : 24
    const hitSize = Math.max(size, props.markerHitSize)
    return L.divIcon({
      className: highlighted ? 'casa-pin casa-pin--selected' : 'casa-pin',
      html: `<span class="map-dot-icon" style="width:${hitSize}px;height:${hitSize}px"><span class="d-sr-only">${markerSrText(b)}</span><span class="map-dot-icon__disc" style="width:${size}px;height:${size}px;background:${c}"><span class="mdi ${icon}" aria-hidden="true"></span></span></span>`,
      iconSize: [hitSize, hitSize],
      iconAnchor: [hitSize / 2, hitSize / 2],
    })
  }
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
      : `https://www.google.com/maps/search/${encodeURIComponent(`${b.name} ${b.address} ${b.locality || b.dept}`)}`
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
    `<strong>${esc(b.name || b.origin)}</strong><br>${esc(b.address)}<br>${esc(localityAndDept(b))}` +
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
  map = L.map(container, {
    scrollWheelZoom: true,
    dragging: !coarse || props.freeGestures,
  }).setView(props.center, props.zoom)
  container.addEventListener('click', onPopupLink)
  for (const type of GESTURE_EVENTS) container.addEventListener(type, onGesture, { passive: true })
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

  cluster = (L as any).markerClusterGroup({
    ...CLUSTER_LOADING,
    maxClusterRadius: props.clusterRadius,
    iconCreateFunction: props.clusterTone === 'brand' ? brandClusterIcon : defaultClusterIcon,
  })
  map.addLayer(cluster)
  if (props.zoomPosition !== 'topleft') map.zoomControl?.setPosition(props.zoomPosition)
  circleLayer = L.layerGroup().addTo(map)
  renderCircles()
  zoneLayer = L.layerGroup()
  syncZoneLayer()
  map.on('zoomend', syncZoneLayer)
  map.on('moveend', emitView)
  map.on('moveend', scheduleDeclutter)
  cluster.on('animationend', scheduleDeclutter)
  renderMarkers()
  renderZones()

  cashCluster = (L as any).markerClusterGroup({ ...CLUSTER_LOADING, maxClusterRadius: 60 })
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
  drawn.value = { leaflet: L, map }
  emit('ready')
}

/** The area layer is on the map only from `zoneMinZoom` in. */
function syncZoneLayer() {
  if (!map || !zoneLayer) return
  const show = map.getZoom() >= props.zoneMinZoom
  if (show && !map.hasLayer(zoneLayer)) map.addLayer(zoneLayer)
  else if (!show && map.hasLayer(zoneLayer)) map.removeLayer(zoneLayer)
  if (show) scheduleDeclutter()
}

/** Where a marker's icon sits, in the map's layer coordinates (the same as latLngToLayerPoint). */
function iconBox(element: HTMLElement): MapBox | null {
  const anchor = L.DomUtil.getPosition(element)
  if (!anchor || !element.offsetWidth) return null
  const left = anchor.x + (parseFloat(element.style.marginLeft) || 0)
  const top = anchor.y + (parseFloat(element.style.marginTop) || 0)
  return { left, top, right: left + element.offsetWidth, bottom: top + element.offsetHeight }
}

/**
 * An area badge is drawn only where it touches nothing (utils/mapZones.ts). At city zoom
 * Montevideo's 40-odd neighbourhoods fall a few pixels apart, and their badges piled up into one
 * dark smear under the clusters and price pins. Properties keep their place; among areas the
 * biggest goes first. The rest come back as the map zooms in; until then, with `mergeZones`, the
 * badge or the group they are under counts them too.
 */
function declutterZones() {
  if (!map || !zoneLayer || !map.hasLayer(zoneLayer)) return
  const taken: Array<MapObstacle & { own: HTMLElement | null }> = []
  for (const element of Array.from(map.getPane('markerPane')?.children ?? []) as HTMLElement[]) {
    if (element.classList.contains('location-zone-pin')) continue
    const box = iconBox(element)
    const own = element.querySelector<HTMLElement>('[data-own]')
    if (box) taken.push({ box, group: !!own, own })
  }
  const placed = placeZones(
    zoneMarkers.map(({ marker }) => map.latLngToLayerPoint(marker.getLatLng())),
    taken,
    props.mergeZones
  )
  const adverts = (indices: readonly number[] = []) =>
    indices.reduce((sum, index) => sum + zoneMarkers[index]!.zone.count, 0)
  for (const [index, item] of zoneMarkers.entries()) {
    const { marker, zone, badge, tooltip } = item
    const joined = placed.shown.get(index)
    if (!joined) {
      if (zoneLayer.hasLayer(marker)) zoneLayer.removeLayer(marker)
      continue
    }
    item.joined = joined.map(other => zoneMarkers[other]!.zone)
    badge.textContent = groupCount.value.format(zone.count + adverts(joined))
    tooltip.textContent = joined.length ? `${zone.label} +${joined.length}` : zone.label
    badge.style.translate = `0 ${placed.moved.get(index) ?? 0}px`
    if (!zoneLayer.hasLayer(marker)) zoneLayer.addLayer(marker)
  }
  if (props.mergeZones)
    for (const [index, { own }] of taken.entries())
      if (own)
        own.textContent = groupCount.value.format(
          Number(own.dataset.own) + adverts(placed.groups.get(index))
        )
}

/** A badge that counts several areas takes the reader closer, like a group; a lone one is opened. */
function openZone({ zone, joined }: ZoneMarker) {
  const zoom = map.getZoom()
  if (!joined.length || zoom >= map.getMaxZoom()) return emit('zone-click', zone)
  const bounds = L.latLngBounds([zone, ...joined].map(({ lat, lng }) => [lat, lng]))
  const room = L.point(FIT_PADDING * 2, FIT_PADDING * 2)
  map.setView(bounds.getCenter(), Math.max(zoom + 1, map.getBoundsZoom(bounds, false, room)))
}

/** After the clusters settle: they redraw on zoom and pan, and animate in between. */
let declutterTimer: ReturnType<typeof setTimeout> | null = null
function scheduleDeclutter() {
  if (declutterTimer) clearTimeout(declutterTimer)
  declutterTimer = setTimeout(() => {
    declutterTimer = null
    declutterZones()
  }, 0)
}

function currentView(): MapView | null {
  if (!map) return null
  const size = map.getSize()
  // A map inside a hidden column has no size, and its bounds are a single point.
  if (!size.x || !size.y) return null
  const bounds = map.getBounds()
  return {
    bounds: [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()],
    zoom: map.getZoom(),
    // Sin encuadre automático (todavía no hubo, o el de un enlace compartido) toda vista es de
    // la persona, como antes. Con encuadre, sólo si ella hizo algo sobre el mapa.
    user: !cameraUnmoved() && (gestured || !framed),
  }
}

/**
 * La persona hizo algo con el mapa desde el último encuadre automático: arrastrarlo, la rueda, un
 * pellizco, los botones de zoom, el teclado, tocar un grupo. Tocar un punto o su globo no cuenta:
 * el globo corre el mapa para entrar, y acercar a la fila que se tocó en la lista lo mueve también.
 * Hasta el 20/12/2026 cualquier movimiento después del encuadre era «la persona movió el mapa», y
 * en /descuentos-con-tarjeta-uruguay tocar un punto achicaba la lista de 3.975 comercios a «13
 * lugares en esta zona» sin que nadie hubiera tocado el mapa.
 */
let gestured = false
const GESTURE_EVENTS = ['pointerdown', 'wheel', 'keydown'] as const
function onGesture(event: Event) {
  const target = event.target
  if (target instanceof Element && target.closest('.casa-pin, .leaflet-popup')) return
  gestured = true
}
function emitView() {
  const view = currentView()
  if (view) emit('view-change', view)
  // Groups split and join as the camera moves: the pointed-at pin may now be another element.
  applyHover(props.hoverId ?? null)
}

/**
 * The count of a group, with the country's thousands separator. Plain `es` does not group four
 * digits (ICU prints «2999») while the rest of the page writes «2.999» with `es-UY`.
 */
const groupCount = computed(
  () =>
    new Intl.NumberFormat(
      locale.value.startsWith('en') ? 'en-US' : locale.value.startsWith('pt') ? 'pt-BR' : 'es-UY'
    )
)
/**
 * One tone for every group, sized in three steps by how many it holds; the number is the datum.
 * Sizes start at 44px: the default groups measured 40px, under the touch target.
 */
/**
 * What a group says to whoever cannot see the map. The group is a keyboard button named by its
 * content, and the content was a bare number: a screen reader said «9, botón».
 */
function groupName(): string {
  return `<span class="d-sr-only"> ${text.value.group}</span>`
}
/** The library's own group (same classes, markup and size), plus its name. */
function defaultClusterIcon(group: { getChildCount: () => number }) {
  const count = group.getChildCount()
  const step = count < 10 ? 'small' : count < 100 ? 'medium' : 'large'
  return L.divIcon({
    className: `marker-cluster marker-cluster-${step}`,
    html: `<div><span>${count}</span></div>${groupName()}`,
    iconSize: [40, 40],
  })
}
function brandClusterIcon(group: { getChildCount: () => number }) {
  const count = group.getChildCount()
  const step = count < 10 ? 'sm' : count < 100 ? 'md' : 'lg'
  const size = step === 'sm' ? 44 : step === 'md' ? 48 : 56
  return L.divIcon({
    // `marker-cluster` is the class every group carries, whatever its tone: page code and tests
    // find a group by it. Without its size class the library's rainbow does not apply.
    className: 'marker-cluster map-group-anchor',
    html: `<span class="map-group map-group--${step}"><span data-own="${count}">${groupCount.value.format(count)}</span></span>${groupName()}`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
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
function focusPoint(point: { lat: number; lng: number }, zoom = 16) {
  if (!map) return
  // A late marker response must not replace the point the user explicitly chose.
  hasFitted = true
  framed = null
  map.setView([point.lat, point.lng], zoom, { animate: false })
}

function cashIcon(p: CashPoint) {
  const color = /^#[0-9a-f]{3,8}$/i.test(p.color || '') ? p.color : '#00897b'
  const glyph = (p.glyph || '$').replace(/[&<>"]/g, '')
  return L.divIcon({
    className: 'cash-pin',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:4px;background:${color};border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.5);color:#fff;font-size:10px;font-weight:700;line-height:1">${glyph}</span>`,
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
  const color = /^#[0-9a-f]{3,8}$/i.test(p.color || '') ? p.color : '#00897b'
  const link =
    p.link && /^\/[^/]/.test(p.link.url)
      ? `<br><a href="${esc(p.link.url)}">${esc(p.link.label)} →</a>`
      : ''
  return (
    `<strong>${esc(p.name || p.label)}</strong><br><span style="color:${color};font-weight:600">${esc(p.tag ?? `${p.label} · ${props.cashLabel}`)}</span>` +
    (p.address ? `<br>${esc(p.address)}` : '') +
    (p.locality ? `<br>${esc(p.locality)}` : '') +
    (p.hours ? `<br><em>${esc(p.hours)}</em>` : '') +
    (p.phone ? `<br>📞 ${esc(p.phone)}` : '') +
    link +
    `<br><a href="${dir}" target="_blank" rel="noopener">${esc(props.directionsLabel)} →</a>`
  )
}

function renderCashPoints() {
  if (!cashCluster) return
  const markers = (props.cashPoints || []).map(p => {
    const label = p.name || p.label
    const m = L.marker([p.lat, p.lng], { icon: cashIcon(p), title: label, alt: label })
    if (props.popups) m.bindPopup(cashPopup(p))
    return m
  })
  fillCluster(cashCluster, markers)
}

function renderMarkers() {
  if (!cluster) return
  const markers: any[] = []
  markersById.clear()
  branchById.clear()
  const popup = props.popupFor || defaultPopup
  for (const b of props.branches) {
    // title/alt give the (keyboard-focusable) marker an accessible name so it
    // isn't an unnamed command for screen readers / axe `aria-command-name`.
    const label = b.name || b.origin
    const m = L.marker([b.lat, b.lng], {
      icon: pinIcon(b, b.id === props.highlightId),
      title: label,
      alt: label,
    })
    // El contenido se arma al ABRIR el globo, no al dibujar el pin: lo que la página aprende
    // después (el tope que publica el banco, pedido aparte) sale en el globo sin redibujar los
    // pines, y miles de pines no arman un HTML que casi nadie abre.
    if (props.popups) m.bindPopup(() => popup(b))
    m.on('click', () => emit('marker-click', b))
    m.on('mouseover', () => emit('marker-hover', b.id))
    m.on('mouseout', () => emit('marker-hover', null))
    markersById.set(b.id, m)
    branchById.set(b.id, b)
    markers.push(m)
  }
  fillCluster(cluster, markers)
  currentHighlightId = props.highlightId ?? null
  hoverElement = null
  fitOnce()
  applyHover(props.hoverId ?? null)
  // New properties may now sit where an area badge was drawn.
  scheduleDeclutter()
}

function renderCircles() {
  if (!circleLayer || !L) return
  circleLayer.clearLayers()
  for (const { lat, lng, radiusM } of props.circles) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !(radiusM > 0)) continue
    L.circle([lat, lng], {
      radius: radiusM,
      color: '#1976d2',
      weight: 2,
      fillOpacity: 0.2,
      interactive: false,
    }).addTo(circleLayer)
  }
}

function renderZones() {
  if (!zoneLayer || !L) return
  zoneLayer.clearLayers()
  zoneMarkers = []
  for (const zone of [...props.zones].sort((a, b) => b.count - a.count)) {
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
    const item: ZoneMarker = { marker, zone, badge, tooltip, joined: [] }
    marker.on('click', () => openZone(item))
    zoneMarkers.push(item)
  }
  syncZoneLayer()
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
 *
 * Y con `fitWithin`, encuadran sólo los marcadores de donde se busca (ver la prop).
 */
function fitOnce() {
  if (!props.fitToMarkers || hasFitted || !map || !cluster) return
  if (props.userLocation || props.referencePoint) return
  if (!props.branches.length && !props.zones.length) return
  if (props.initialBox) {
    const [south, west, north, east] = props.initialBox
    hasFitted = true
    // Sin `framed`: la cámara no está donde la dejaría el encuadre automático, así que la vista
    // sale con `user: true`, igual que si la hubiera movido a mano.
    framed = null
    map.fitBounds(L.latLngBounds([south, west], [north, east]), { animate: false })
    return
  }
  const zones = props.zones.filter(zone => Number.isFinite(zone.lat) && Number.isFinite(zone.lng))
  const within = props.fitWithin
    ? boundsWithin([...props.branches, ...zones], props.fitWithin)
    : null
  let bounds: any
  if (within) {
    bounds = L.latLngBounds([within[0], within[1]], [within[2], within[3]])
  } else {
    bounds = cluster.getBounds()
    for (const zone of zones) bounds.extend([zone.lat, zone.lng])
  }
  if (!bounds || !bounds.isValid()) return
  hasFitted = true
  frameOn(bounds)
}

/**
 * Encuadra una caja y recuerda dónde queda la cámara. El destino se calcula como lo hace
 * `fitBounds` por dentro (el zoom que entra con el margen y el centro de la caja a ese zoom): hay
 * que conocerlo ANTES de que termine la animación, para saber después si alguien movió el mapa.
 */
function frameOn(bounds: any, animate = true) {
  const below = barInset()
  const room = L.point(FIT_PADDING * 2, FIT_PADDING * 2 + below)
  const zoom = Math.min(FIT_MAX_ZOOM, map.getBoundsZoom(bounds, false, room))
  // El mismo corrimiento que aplica `fitBounds` con un margen inferior mayor que el superior.
  const middle = map
    .project(bounds.getSouthWest(), zoom)
    .add(map.project(bounds.getNorthEast(), zoom))
    .divideBy(2)
    .add(L.point(0, below / 2))
  framed = { bounds, center: map.unproject(middle, zoom), zoom }
  gestured = false
  map.fitBounds(bounds, {
    paddingTopLeft: [FIT_PADDING, FIT_PADDING],
    paddingBottomRight: [FIT_PADDING, FIT_PADDING + below],
    maxZoom: FIT_MAX_ZOOM,
    ...(animate ? {} : { animate: false }),
  })
}

/**
 * Cuánto tapa la barra de pantalla completa desde abajo. Con el teléfono apaisado (360 px de alto)
 * la barra se llevaba la quinta parte del mapa y Montevideo, que tiene la mitad de los locales,
 * quedaba debajo (20/12/2026). Nunca más de medio mapa: una barra rara no deja el mapa sin lugar.
 */
function barInset(): number {
  const bar = fullscreenBar.value
  if (!fullscreen.value || !bar || !map) return 0
  const mapBox = map.getContainer().getBoundingClientRect()
  const covered = mapBox.bottom - bar.getBoundingClientRect().top
  return Number.isFinite(covered) ? Math.max(0, Math.min(mapBox.height / 2, covered)) : 0
}

/**
 * Vuelve a encuadrar todos los marcadores: el «Ver todos» de una página que siguió al mapa hasta
 * una zona vacía. La vista que sale tiene `user: false` (la cámara queda donde la dejó el encuadre).
 */
function fitAll() {
  if (!map || !cluster) return
  const bounds = cluster.getBounds()
  if (!bounds || !bounds.isValid()) return
  hasFitted = true
  frameOn(bounds)
}

/** La cámara sigue donde la dejó el encuadre automático: mismo zoom, el centro a pocos píxeles. */
function cameraUnmoved(): boolean {
  if (!map || !framed || map.getZoom() !== framed.zoom) return false
  const middle = map.getSize().divideBy(2)
  return map.latLngToContainerPoint(framed.center).distanceTo(middle) <= FRAME_DRIFT_PX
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
    seenIds.add(prev)
    if (m && b) m.setIcon(pinIcon(b, false))
  }
  if (next) {
    const m = markersById.get(next)
    const b = branchById.get(next)
    if (m && b) {
      m.setIcon(pinIcon(b, true))
      // Over its neighbours: a selected price under another pill cannot be read.
      m.setZIndexOffset(1000)
    }
  }
  if (prev) markersById.get(prev)?.setZIndexOffset(0)
  currentHighlightId = next
}

/**
 * Marks the pin the page points at, without selecting it. A pin inside a group has no element of
 * its own: the group that holds it is marked instead, so the eye still lands in the right place.
 */
let hoverElement: HTMLElement | null = null
function applyHover(id: string | null) {
  hoverElement?.classList.remove('casa-pin--hover')
  hoverElement = null
  if (!id || !cluster) return
  const marker = markersById.get(id)
  if (!marker) return
  const shown = cluster.getVisibleParent(marker)
  const element = shown?.getElement?.()
  if (!(element instanceof HTMLElement)) return
  element.classList.add('casa-pin--hover')
  hoverElement = element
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
  if (props.userLocationMovable) {
    const marker = L.marker(ll, {
      icon: L.divIcon({
        className: 'user-pin',
        html: '<span aria-hidden="true"></span>',
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      }),
      draggable: true,
      autoPan: true,
      title: text.value.movePoint,
      alt: text.value.movePoint,
      zIndexOffset: 1200,
    })
    // The radius travels with the pin while it is dragged; the page hears about it on the drop.
    marker.on('drag', () => radiusCircle?.setLatLng(marker.getLatLng()))
    marker.on('dragend', () => {
      const dropped = marker.getLatLng()
      keepCameraOnce = true
      emit('user-location-move', { lat: dropped.lat, lng: dropped.lng })
    })
    userMarker = marker.addTo(map)
    syncUserDrag()
    // Without a pointer: the arrows move the pin (Shift, in longer steps). The key stops here, or
    // Leaflet would also pan the map with it.
    const pinEl: HTMLElement | undefined = marker.getElement?.()
    pinEl?.addEventListener('keydown', (event: KeyboardEvent) => {
      const step = USER_PIN_KEYS[event.key]
      if (!step || !map) return
      event.preventDefault()
      event.stopPropagation()
      const reach = event.shiftKey ? 96 : 24
      const at = map.latLngToContainerPoint(marker.getLatLng())
      const moved = map.containerPointToLatLng([at.x + step[0] * reach, at.y + step[1] * reach])
      keepCameraOnce = true
      refocusUserPin = true
      emit('user-location-move', { lat: moved.lat, lng: moved.lng })
    })
    if (refocusUserPin) {
      refocusUserPin = false
      pinEl?.focus()
    }
  } else {
    userMarker = L.circleMarker(ll, {
      radius: 7,
      color: '#1976d2',
      fillColor: '#1976d2',
      fillOpacity: 1,
    }).addTo(map)
  }
  // Whoever just dropped the pin is looking at where they dropped it: the camera stays.
  const keepCamera = keepCameraOnce
  keepCameraOnce = false
  if (props.radiusKm && props.radiusKm > 0) {
    radiusCircle = L.circle(ll, {
      radius: props.radiusKm * 1000,
      color: '#1976d2',
      weight: 1,
      fillOpacity: 0.05,
      interactive: false,
    }).addTo(map)
    if (!keepCamera) {
      // En pantalla completa el radio entra arriba de la barra de la página, no debajo.
      map.fitBounds(radiusCircle.getBounds(), {
        paddingTopLeft: [20, 20],
        paddingBottomRight: [20, 20 + barInset()],
      })
    }
  } else if (!keepCamera) {
    map.setView(ll, 13)
  }
}

/**
 * By touch the pin only drags in full screen: outside it one finger scrolls the PAGE (see the
 * cooperative gestures above), and a pin that took that finger would move the visitor's point
 * every time their thumb crossed it.
 */
/** Arrow key → direction on screen, in steps. */
const USER_PIN_KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
function syncUserDrag() {
  const dragging = userMarker?.dragging
  if (!dragging) return
  if (!coarse || ownsGestures.value) dragging.enable()
  else dragging.disable()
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
/** The frame as drawn (the page's own frame while embedded, the full-screen layer otherwise). */
function frameElement(): HTMLElement | null {
  return frame.value
}
defineExpose({
  fitAll,
  focusBranch,
  focusMarker,
  revealMarker,
  getView: currentView,
  getCenter,
  focusPoint,
  exitFullscreen,
  frameElement,
})

// <client-only> renders its default-slot div AFTER this component's onMounted
// fires, so el.value can still be null here. Watch the ref and init the moment
// the div attaches; the initStarted guard keeps it to a single run.
onMounted(init)
watch(el, () => {
  if (el.value) init()
})

/**
 * A link of the site inside a popup («Ver el local») is plain HTML, not a NuxtLink: it reloaded the
 * whole page, and Back came to a map framed from scratch. It goes through the router instead.
 * New tab, modifier keys and external links keep the browser's own behavior.
 */
function onPopupLink(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = (event.target as Element | null)?.closest?.('.leaflet-popup a[href]')
  if (!(link instanceof HTMLAnchorElement) || link.target) return
  const href = link.getAttribute('href') || ''
  if (!href.startsWith('/') || href.startsWith('//')) return
  event.preventDefault()
  emit('popup-link', href)
  void navigateTo(href)
}
onBeforeUnmount(() => {
  stopAfterEach?.()
  lifecycle++
  if (hintTimer) clearTimeout(hintTimer)
  resizeObserver?.disconnect()
  resizeObserver = null
  window.removeEventListener('keydown', onKeydown)
  el.value?.removeEventListener('click', onPopupLink)
  for (const type of GESTURE_EVENTS) el.value?.removeEventListener(type, onGesture)
  if (fullscreen.value) document.documentElement.classList.remove('locations-map-lock')
  if (map) {
    map.remove()
    map = null
  }
  cluster = null
  cashCluster = null
  zoneLayer = null
  circleLayer = null
  zoneMarkers = []
  if (declutterTimer) clearTimeout(declutterTimer)
  declutterTimer = null
  userMarker = null
  referenceMarker = null
  radiusCircle = null
  initStarted = false
  hasFitted = false
  framed = null
  markersById.clear()
  branchById.clear()
  currentHighlightId = null
  hoverElement = null
})

// Where the search looks changed: the next markers frame the camera again. Before the markers'
// own watcher, so a new list that arrives in the same tick is the one that fits.
watch(
  () => props.fitKey,
  () => {
    hasFitted = false
  }
)
watch(
  () => props.branches,
  () => renderMarkers(),
  { deep: false }
)
watch(
  () => props.zoomPosition,
  position => map?.zoomControl?.setPosition(position)
)
watch(
  () => props.zones,
  () => renderZones(),
  { deep: false }
)
watch(() => props.circles, renderCircles)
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
  () => [props.userLocation, props.radiusKm, props.userLocationMovable],
  () => renderUser(),
  { deep: true }
)
watch(() => [props.referencePoint, props.referenceLabel], renderReference, { deep: true })
watch(
  () => props.highlightId,
  id => applyHighlight(id ?? null)
)
watch(
  () => props.hoverId,
  id => applyHover(id ?? null)
)
watch(() => props.zoneMinZoom, syncZoneLayer)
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
/*
 * The library's groups are pale green, yellow and orange in both themes, but their number inherits
 * the page's text colour: in the dark theme it was white on yellow (1.7:1). The tiles and the
 * groups stay light, so the number stays dark.
 */
.locations-map :deep(.marker-cluster-small),
.locations-map :deep(.marker-cluster-medium),
.locations-map :deep(.marker-cluster-large) {
  color: rgba(0, 0, 0, 0.87);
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
/*
 * The page's column beside the map (slot `aside`). The frame pads its right side by the column's
 * width, so the map's own box ends where the column starts; what is positioned against the frame
 * (the full-screen button, the hint, the page's layer) is pulled in by the same amount. Without
 * the slot `--map-aside` is not set and every rule below resolves to what it was.
 */
.locations-map-frame--aside {
  --map-aside: clamp(360px, 32vw, 460px);

  padding-right: var(--map-aside);
}
.locations-map-frame--fullscreen.locations-map-frame--aside {
  padding-right: calc(env(safe-area-inset-right, 0px) + var(--map-aside));
}
.locations-map-aside {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 4;
  display: flex;
  width: var(--map-aside);
  flex-direction: column;
  overflow: hidden;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}
.locations-map-frame--fullscreen .locations-map-aside {
  top: env(safe-area-inset-top, 0px);
  right: env(safe-area-inset-right, 0px);
  bottom: env(safe-area-inset-bottom, 0px);
}
.locations-map-fs {
  position: absolute;
  top: 10px;
  right: calc(10px + var(--map-aside, 0px));
  z-index: 2;
}
/* In full screen it is the only way out by touch: 48px, and centred on the 56px bar a page may put
   beside it (top 12 + 28 = 16 + 24). */
.locations-map-frame--fullscreen .locations-map-fs {
  top: calc(16px + env(safe-area-inset-top, 0px));
  right: calc(12px + env(safe-area-inset-right, 0px) + var(--map-aside, 0px));
}
.locations-map-overlay {
  position: absolute;
  z-index: 3;
  left: calc(12px + env(safe-area-inset-left, 0px));
  right: calc(12px + env(safe-area-inset-right, 0px) + var(--map-aside, 0px));
  /* Above Leaflet's attribution line, which has to stay readable. */
  bottom: calc(28px + env(safe-area-inset-bottom, 0px));
  pointer-events: none;
}
.locations-map-overlay > :deep(*) {
  pointer-events: auto;
}
/* Zoom at the top right in full screen (a phone, where a sheet takes the bottom and a bar the top
   left): under the exit button and on its axis, not behind it. */
.locations-map-frame--fullscreen :deep(.leaflet-top.leaflet-right) {
  top: calc(72px + env(safe-area-inset-top, 0px));
}
.locations-map-frame--fullscreen :deep(.leaflet-top.leaflet-right .leaflet-control-zoom) {
  margin-right: 19px;
}
/*
 * The page's layer covers the frame and lets the map through wherever the page drew nothing. No
 * z-index of its own on purpose: with one it would be a stacking context, and a panel the page
 * fixes to the viewport on a phone (z-index 1003, over the page but under the app bar) would be
 * ranked by the LAYER's index instead of its own. It paints over the map by coming after it.
 */
.locations-map-layer {
  position: absolute;
  inset: 0 var(--map-aside, 0px) 0 0;
  pointer-events: none;
}
.locations-map-frame--fullscreen .locations-map-layer {
  inset: env(safe-area-inset-top, 0px) calc(env(safe-area-inset-right, 0px) + var(--map-aside, 0px))
    env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
}
.locations-map-layer > :deep(*) {
  pointer-events: auto;
}
/*
 * Marcadores con rótulo: la píldora va centrada en la caja del marcador (que es su zona de toque).
 * Colores del tema y no literales: sobre las teselas claras de OSM la píldora es una superficie
 * del sitio (papel en claro, azul noche en oscuro), con su tinta.
 */
.locations-map :deep(.map-pill) {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
}
.locations-map :deep(.map-pill__text) {
  padding: 4px 8px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.14),
    0 2px 6px rgba(0, 0, 0, 0.28);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transition:
    background-color 150ms ease-out,
    color 150ms ease-out,
    transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
}
/* The place's kind before the number, in the pill's own ink. */
.locations-map :deep(.map-pill__icon) {
  margin-inline-end: 3px;
  font-size: 14px; /* glyph */
  line-height: 1;
  vertical-align: -1px;
  opacity: 0.8;
}
.locations-map :deep(.map-dot-icon) {
  display: flex;
  align-items: center;
  justify-content: center;
}
.locations-map :deep(.map-dot-icon__disc) {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 13px; /* glyph */
  line-height: 1;
}
.locations-map :deep(.casa-pin--label:hover .map-pill__text) {
  transform: scale(1.06);
}
.locations-map :deep(.casa-pin--seen .map-pill__text) {
  background: color-mix(in srgb, rgb(var(--v-theme-surface)) 86%, rgb(var(--v-theme-on-surface)));
  color: rgba(var(--v-theme-on-surface), 0.78);
}
.locations-map :deep(.casa-pin--label.casa-pin--selected .map-pill__text) {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  transform: scale(1.1);
}
/* Pointed at from the page's list: the ink and the paper swap, so it stands out among its
   neighbours without looking selected (that one is Action Blue). Over them, whatever its turn. */
.locations-map :deep(.casa-pin--hover) {
  z-index: 100000 !important;
}
.locations-map :deep(.casa-pin--hover:not(.casa-pin--selected) .map-pill__text) {
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
  transform: scale(1.1);
}
.locations-map :deep(.casa-pin--hover .map-group > span) {
  box-shadow:
    0 0 0 6px rgba(var(--v-theme-primary), 0.4),
    0 2px 8px rgba(0, 0, 0, 0.32);
}
.locations-map :deep(.casa-pin--label:focus-visible) {
  outline: none;
}
.locations-map :deep(.casa-pin--label:focus-visible .map-pill__text) {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
/* Grupos de un solo tono: un disco con su número y un aro que lo despega de las teselas. */
.locations-map :deep(.map-group) {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
}
.locations-map :deep(.map-group > span) {
  display: grid;
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  place-items: center;
  border-radius: 999px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  box-shadow:
    0 0 0 4px rgba(var(--v-theme-primary), 0.24),
    0 2px 6px rgba(0, 0, 0, 0.28);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.locations-map :deep(.map-group--md > span) {
  min-width: 36px;
  height: 36px;
}
.locations-map :deep(.map-group--lg > span) {
  min-width: 44px;
  height: 44px;
  font-size: 0.875rem;
}
.locations-map :deep(.map-group-anchor:focus-visible) {
  outline: none;
}
.locations-map :deep(.map-group-anchor:focus-visible > .map-group > span) {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 4px;
}
@media (prefers-reduced-motion: reduce) {
  .locations-map :deep(.map-pill__text) {
    transition: none;
  }
}
.locations-map-hint {
  position: absolute;
  inset: 0 var(--map-aside, 0px) 0 0;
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
/* The visitor's own point when it can be moved: the blue dot inside a 44px handle, so a thumb
   can take it, with a halo that says «this one is yours» among the shop pins. */
.locations-map :deep(.user-pin) {
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(25, 118, 210, 0.18);
  cursor: grab;
}
.locations-map :deep(.user-pin:active) {
  cursor: grabbing;
}
.locations-map :deep(.user-pin > span) {
  width: 20px;
  height: 20px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: #1976d2;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
}
.locations-map :deep(.user-pin:focus-visible) {
  outline: 2px solid #1976d2;
  outline-offset: 2px;
}
/* Waiting for a tap that places the point. */
.locations-map-frame--pick :deep(.leaflet-container),
.locations-map-frame--pick :deep(.leaflet-interactive) {
  cursor: crosshair;
}
.locations-map :deep(.reference-pin) {
  display: grid;
  place-items: center;
  background: #1565c0;
  color: #fff;
  border: 3px solid #fff;
  border-radius: 50%;
  font-size: 26px; /* glyph */
  line-height: 1;
  font-weight: 700;
}
/* A badge that counts several areas can say thousands: it grows to both sides of its place. */
.locations-map :deep(.location-zone-pin) {
  display: grid;
  place-items: center;
}
.locations-map :deep(.location-zone-badge) {
  display: flex;
  min-width: 44px;
  padding: 0 6px;
  height: 44px;
  align-items: center;
  justify-content: center;
  border: 2px dashed #fff;
  border-radius: 12px;
  background: #123f65;
  color: #fff;
  font-size: 15px; /* glyph */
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
