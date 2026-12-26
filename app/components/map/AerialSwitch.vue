<!--
  «Mapa / Foto aérea» sobre un mapa Leaflet: la ortofoto oficial de 2017 y 2018 con los nombres de
  parajes y calles, todo de IDEuy y con licencia de datos abiertos. Sin clave y sin terceros.

  La dibuja LocationsMap con la prop `aerial`; vive en un control de Leaflet, en la misma esquina que
  el zoom, así Leaflet los apila y ninguno tapa al otro (tampoco a pantalla completa).

  El mapa de calles queda siempre debajo: es lo que se ve mientras la foto carga, fuera de Uruguay, con
  el mapa alejado y cuando el servicio no contesta. Lo elegido dura hasta recargar la página.
-->
<template>
  <Teleport v-if="host" :to="host">
    <v-btn-toggle
      :model-value="view"
      mandatory
      divided
      color="primary"
      variant="flat"
      base-color="surface"
      class="map-aerial__switch"
      role="group"
      aria-label="Tipo de mapa"
      data-testid="map-aerial"
      @update:model-value="choose"
    >
      <v-btn value="map" class="text-none" :aria-pressed="view === 'map'">Mapa</v-btn>
      <v-btn value="photo" class="text-none" :aria-pressed="view === 'photo'">Foto aérea</v-btn>
    </v-btn-toggle>
    <!-- La región existe siempre: un aviso que nace junto con su `role="status"` no se anuncia. -->
    <div role="status">
      <span v-if="note" class="map-aerial__note">{{ note }}</span>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { MAP_TILE_REFERRER_POLICY } from '~/utils/mapTiles'

const props = defineProps<{
  /** El módulo de Leaflet y el mapa ya creado; no cambian mientras el componente vive. */
  leaflet: any
  map: any
  /** Esquina del control: la misma del zoom. */
  position: string
}>()

type View = 'map' | 'photo'
/** Compartido entre mapas y sin guardar: dura lo que dura la página abierta. */
const view = useState<View>('map-aerial-view', () => 'map')
const failed = ref(false)
const zoom = ref(props.map.getZoom())
const host = shallowRef<HTMLElement | null>(null)

/**
 * Más lejos la foto es una mancha verde sin nombres y con el mar en bloques. El servicio contesta
 * del 0 al 20 y con 400 más allá (medido el 26/12/2026); el mapa del sitio llega a 19.
 */
const PHOTO_MIN_ZOOM = 10
const MAX_ZOOM = 19
/** Desde acá las calles traen su nombre; más lejos sus trazos tapan el pueblo y alcanza el paraje. */
const STREETS_MIN_ZOOM = 15
/** La grilla nacional de IDEuy. Afuera el servicio no falla: devuelve una imagen satelital en bloques. */
const COVERAGE = [
  [-35.055, -58.44],
  [-30.06, -53.16],
]
/** Sin una sola casilla en este tiempo se vuelve al mapa: una suele tardar medio segundo. */
const PATIENCE_MS = 15_000

const note = computed(() => {
  if (failed.value) return 'La foto aérea no carga. Te mostramos el mapa de calles.'
  if (view.value !== 'photo') return ''
  return zoom.value < PHOTO_MIN_ZOOM ? 'Acercá el mapa para ver la foto.' : 'Foto de 2017 y 2018'
})

const PHOTO_URL =
  'https://mapas.ide.uy/geoserver-raster/gwc/service/wmts/rest/ortofotos:ORTOFOTOS_2019/raster/EPSG:3857/EPSG:3857:{z}/{y}/{x}?format=image/jpeg'
const namesUrl = (layer: string) =>
  `https://mapas.ide.uy/geoserver-vectorial/gwc/service/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=&TILEMATRIXSET=EPSG:3857&TILEMATRIX=EPSG:3857:{z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png`
const LICENSE_URL =
  'https://www.gub.uy/agencia-gobierno-electronico-sociedad-informacion-conocimiento/sites/agencia-gobierno-electronico-sociedad-informacion-conocimiento/files/documentos/publicaciones/licencia_de_datos_abiertos_0.pdf'
/**
 * La licencia pide nombrar al proveedor, los datos y la licencia. Cada texto en su literal: así los
 * lee la traducción del sitio, que no entra en una cadena con HTML.
 */
const DATASETS = 'Ortofotos 2017-2018 y calles:'
const LICENSE = 'Licencia de Datos Abiertos'
const ATTRIBUTION = `<span>${DATASETS}</span> <a href="https://visualizador.ide.uy/" translate="no">IDEuy</a> · <a href="${LICENSE_URL}">${LICENSE}</a>`

let control: any = null
let layers: any[] = []
let patience: ReturnType<typeof setTimeout> | null = null
/** El mapa se destruye antes que este componente: después no se lo toca más. */
let gone = false

function stopWaiting() {
  if (patience) clearTimeout(patience)
  patience = null
}

function showPhoto() {
  const options = {
    bounds: COVERAGE,
    maxZoom: MAX_ZOOM,
    // Anónimo: el servidor manda cookies de sesión con cada casilla y así el navegador no las guarda.
    crossOrigin: 'anonymous',
  }
  const photo = props.leaflet.tileLayer(PHOTO_URL, {
    ...options,
    referrerPolicy: MAP_TILE_REFERRER_POLICY,
    attribution: ATTRIBUTION,
    minZoom: PHOTO_MIN_ZOOM,
    zIndex: 2,
  })
  let shown = 0
  let missed = 0
  photo.on('loading', () => {
    shown = missed = 0
    stopWaiting()
    patience = setTimeout(() => {
      if (!shown && photo.isLoading()) giveUp()
    }, PATIENCE_MS)
  })
  photo.on('tileload', () => {
    shown++
    stopWaiting()
  })
  photo.on('tileerror', () => missed++)
  // Una casilla suelta que falta deja ver el mapa de abajo; que falten todas es que no hay foto.
  photo.on('load', () => {
    stopWaiting()
    if (missed && !shown) giveUp()
  })
  const names = (layer: string, minZoom: number, maxZoom: number) =>
    props.leaflet.tileLayer(namesUrl(layer), {
      ...options,
      referrerPolicy: MAP_TILE_REFERRER_POLICY,
      minZoom,
      maxZoom,
      zIndex: 3,
    })
  layers = [
    photo,
    names('ws_capa_base:localidades_no_oficiales', PHOTO_MIN_ZOOM, STREETS_MIN_ZOOM - 1),
    names('ideuy:ejes_viales_ide', STREETS_MIN_ZOOM, MAX_ZOOM),
  ]
  for (const layer of layers) layer.addTo(props.map)
}

function hidePhoto() {
  stopWaiting()
  for (const layer of layers) props.map.removeLayer(layer)
  layers = []
}

function giveUp() {
  failed.value = true
  view.value = 'map'
}

function choose(next: View) {
  failed.value = false
  view.value = next
}

function onZoom() {
  zoom.value = props.map.getZoom()
  // Alejado no se pide ninguna foto: no hay nada que esperar.
  if (zoom.value < PHOTO_MIN_ZOOM) stopWaiting()
}

function onMapGone() {
  gone = true
  stopWaiting()
}

/** Tocar el control no es mover el mapa: ni arrastre, ni flechas, ni «la persona movió la cámara». */
function keepFromMap(event: Event) {
  if (event instanceof KeyboardEvent && event.key === 'Escape') return
  event.stopPropagation()
}

onMounted(() => {
  const element: HTMLElement = props.leaflet.DomUtil.create('div', 'map-aerial')
  props.leaflet.DomEvent.disableClickPropagation(element)
  element.addEventListener('pointerdown', keepFromMap)
  element.addEventListener('keydown', keepFromMap)
  control = new props.leaflet.Control({ position: props.position })
  // Leaflet lo llama otra vez al cambiar de esquina: siempre el mismo elemento.
  control.onAdd = () => element
  control.addTo(props.map)
  host.value = element
  props.map.on('zoomend', onZoom)
  props.map.on('unload', onMapGone)
  if (view.value === 'photo') showPhoto()
})

watch(view, next => {
  if (gone) return
  hidePhoto()
  if (next === 'photo') showPhoto()
})
watch(
  () => props.position,
  position => {
    if (!gone) control?.setPosition(position)
  }
)

onBeforeUnmount(() => {
  stopWaiting()
  if (gone) return
  hidePhoto()
  props.map.off('zoomend', onZoom)
  props.map.off('unload', onMapGone)
  control?.remove()
})
</script>

<style scoped>
/* Leaflet pone su propia letra adentro del mapa: acá va la del sitio. */
.map-aerial__switch,
.map-aerial__note {
  font-family: 'Open Sans', 'Open Sans Fallback', sans-serif;
}
.map-aerial__switch {
  --cu-strip: 36px;

  border-radius: var(--cu-radius-sm);
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
}
.map-aerial__switch :deep(.v-btn) {
  min-height: var(--cu-strip);
  padding-inline: 12px;
  font-size: var(--cu-font-meta);
}
/* Superficie del tema, para leerse encima de cualquier foto. */
.map-aerial__note {
  display: block;
  width: fit-content;
  max-width: 220px;
  margin-top: 4px;
  padding: 2px 8px;
  border-radius: var(--cu-radius-xs);
  background: rgba(var(--v-theme-surface), 0.94);
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--cu-font-label);
  line-height: 1.4;
}
/* En una esquina derecha, los dos contra el borde del mapa como el zoom. */
.leaflet-right .map-aerial__switch,
.leaflet-right .map-aerial__note {
  display: flex;
  width: fit-content;
  margin-left: auto;
}
@media (max-width: 959.98px), (pointer: coarse) {
  .map-aerial__switch {
    --cu-strip: 44px;
  }
}
</style>
