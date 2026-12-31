<!--
  El mapa de un directorio de negocios (residenciales, /negocios-uruguay): todos los de la búsqueda que tienen
  punto, de una vez (no hace falta «Buscar en esta zona»). El elegido se abre dentro del marco, y a pantalla
  completa la barra trae los filtros y, en escritorio, la lista de lo que se ve va al costado.

  Lo que se busca suele ser cerca de la casa de otro: el punto de partida es una dirección escrita, la
  ubicación propia («Cerca de mí», que nunca sale del navegador) o donde se arrastre. Desde ahí, la lista del
  costado y la de abajo del mapa salen por distancia. La tarjeta llega por el slot `card`, con `list()`: las que la
  acompañan, para que la vista rápida pase de una a otra.
-->
<template>
  <section class="dir-map" :aria-label="`Mapa de ${nounPlural}`" :aria-busy="pending">
    <VAlert v-if="error" type="error" variant="tonal">
      No pudimos cargar el mapa.
      <VBtn variant="text" @click="refresh()">Reintentar</VBtn>
    </VAlert>
    <VAlert v-else-if="result && !located.length && !pending" type="info" variant="tonal">
      {{ words.none }} {{ nounPlural }} tiene una dirección que se pueda ubicar.
      <VBtn variant="text" @click="emit('list')">Ver la lista</VBtn>
    </VAlert>
    <MapPlaceField
      v-if="drawn"
      v-model="place"
      class="dir-map__place"
      label="Cerca de una dirección"
      fallback="Acercá el mapa a la zona."
      :data-testid="`${testid}-map-place`"
    >
      <template #icon><VIcon aria-hidden="true">mdi-map-marker-outline</VIcon></template>
    </MapPlaceField>
    <p v-if="located.length && legend.length" class="dir-map__legend">
      <span v-for="kind in legend" :key="kind.label">
        <span class="dir-map__dot" :style="{ background: kind.color }" aria-hidden="true">
          <VIcon size="14" color="white">{{ kind.icon }}</VIcon>
        </span>
        {{ kind.label }}
      </span>
    </p>
    <ClientOnly>
      <MapFrame v-if="drawn" ref="frame" label="Mapa" @keydown.esc="close()">
        <LocationsMap
          ref="map"
          :branches="branches"
          :popups="false"
          :marker-hit-size="44"
          :highlight-id="selected"
          :hover-id="cardPointed"
          fit-to-markers
          :fit-key="fitKey"
          :fit-within="uruguayFitBox(department)"
          cluster-tone="brand"
          :cluster-radius="60"
          :zoom-position="fullscreen ? (smAndDown ? 'topright' : 'bottomleft') : 'topleft'"
          :aside-width="RAIL_WIDTH"
          :user-location="here"
          user-location-movable
          height="100%"
          @marker-click="open($event.id)"
          @marker-hover="pinPointed = $event"
          @map-click="close(false)"
          @view-change="onView"
          @user-location-move="moveHere"
          @fullscreen-change="onFullscreen"
        >
          <template #overlay="{ fullscreen: full, exit }">
            <DirectoryMapBar
              v-if="full"
              :testid="`${testid}-map`"
              filters-controls="car-mobile-filters-dialog"
              :chips="chips"
              :shown="result ? located.length : null"
              :located="located.length"
              :summary="summary"
              :pending="pending"
              :filters-open="filtersOpen"
              :labels="barLabels"
              :of-label="n => `de ${n}`"
              :remove-label="name => `Quitar filtro: ${name}`"
              :format="number"
              @filters="emit('filters')"
              @remove="chip => emit('remove', chip.key)"
              @list="leaveForList(exit)"
            />
            <VProgressLinear
              v-else-if="pending"
              class="dir-map__progress"
              indeterminate
              color="primary"
              height="3"
              aria-label="Cargando el mapa"
            />
            <VBtn
              v-if="!(selected && smAndDown)"
              class="dir-map__near"
              :class="{
                'dir-map__near--corner': !full,
                'dir-map__near--beside': full && selected && !rail,
              }"
              :color="here ? 'surface' : 'primary'"
              variant="elevated"
              rounded="pill"
              :prepend-icon="here ? 'mdi-close' : 'mdi-crosshairs-gps'"
              :loading="locating"
              :data-testid="`${testid}-map-near`"
              @click="here ? moveHere(null) : locate()"
              >{{ here ? 'Quitar mi punto' : 'Cerca de mí' }}</VBtn
            >
            <MapDetailPanel
              v-if="chosen && !rail"
              :testid="`${testid}-map-detail`"
              :title="chosen.name"
              close-label="Cerrar"
              :fullscreen="full"
              :reset-on="chosen.id"
              @close="close()"
            >
              <slot name="card" :item="chosen" :km="kmOf(chosen)" :bare="true" :list="byChosen" />
            </MapDetailPanel>
          </template>
          <template v-if="rail" #aside>
            <MapDetailPanel
              v-if="chosen"
              docked
              fullscreen
              :testid="`${testid}-map-detail`"
              :title="chosen.name"
              close-label="Volver a la lista"
              :reset-on="chosen.id"
              @close="close()"
            >
              <slot name="card" :item="chosen" :km="kmOf(chosen)" :bare="true" :list="byChosen" />
            </MapDetailPanel>
            <MapResultsRail
              v-else
              ref="railList"
              :title="`${number(visible.length)} ${visible.length === 1 ? noun : nounPlural} en esta parte del mapa`"
              :hint="here ? words.byDistance : 'Mové o acercá el mapa y la lista cambia.'"
              :label="`${title} en esta parte del mapa`"
              :items="visible.slice(0, railLimit)"
              :pointed="pinPointed"
              :testid="`${testid}-map-rail`"
              @point="cardPointed = $event"
            >
              <template v-if="!visible.length" #empty>
                No hay {{ nounPlural }} en esta parte. Alejá el mapa.
              </template>
              <template #item="{ item }">
                <slot
                  name="card"
                  :item="item"
                  :km="kmOf(item)"
                  :bare="false"
                  :list="() => visible"
                />
              </template>
              <template #after>
                <VBtn
                  v-if="visible.length > railLimit"
                  variant="tonal"
                  color="link"
                  block
                  @click="railLimit += RAIL_STEP"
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
    <p v-if="locationError" class="dir-map__note" role="status">{{ locationError }}</p>
    <div v-if="result" class="dir-map__summary" :data-testid="`${testid}-map-summary`">
      <p class="dir-map__note">{{ summary }}</p>
      <VBtn
        v-if="located.length < result.total"
        variant="tonal"
        color="link"
        size="small"
        @click="emit('list')"
        >Ver la lista</VBtn
      >
    </div>

    <section
      v-if="nearest.length"
      class="dir-map__nearest"
      :aria-labelledby="nearestId"
      :data-testid="`${testid}-map-nearest`"
    >
      <h3 :id="nearestId" class="cu-block-title">{{ words.nearest }} a tu punto</h3>
      <p class="dir-map__note">
        {{ nearestNote }}
      </p>
      <ul class="cu-listing-grid cu-listing-grid--homes cu-list-reset">
        <li v-for="{ entry, km } in nearest" :key="entry.id">
          <slot name="card" :item="entry" :km="km" :bare="false" :list="byNearest" />
        </li>
      </ul>
    </section>
  </section>
</template>

<script
  setup
  lang="ts"
  generic="Item extends { id: string; name: string; lat: number; lng: number }"
>
import { useDisplay } from 'vuetify'
import { type Branch, distanceKm } from '~/utils/branches'
import { nearestTo } from '~/utils/listSearch'
import { type MapView, inGeoBox } from '~/utils/mapFit'
import type { TrayectoLugar } from '~/utils/trayecto'
import { uruguayFitBox } from '~/utils/uruguayBounds'

const props = withDefaults(
  defineProps<{
    /** Prefijo de los `data-testid`: el nombre del directorio. */
    testid: string
    noun: string
    nounPlural: string
    feminine?: boolean
    /** Dónde falta la dirección de los que no están en el mapa: «en las listas». */
    missingIn: string
    /** Debajo de «Los más cercanos»: cómo se mide y desde dónde más se puede mirar. */
    nearestNote: string
    /** GET que devuelve `{ items, total }`, y lo que se le pide. */
    endpoint: string
    params: Readonly<Record<string, string>>
    /** Clave de `useAsyncData`: una por lista. */
    asyncKey: string
    /** Si cambia, el mapa vuelve a encuadrar; con otro filtro la cámara se queda. */
    fitKey: string
    /** El departamento elegido: el encuadre no sale de él. */
    department: string | null
    legend?: readonly { label: string; color: string; icon: string }[]
    pin: (item: Item) => Branch
    /** Los que no van en «Los más cercanos» (uno que cerró). */
    skipNearest?: (item: Item) => boolean
    /** Los filtros puestos, como los chips de la página. */
    chips: ReadonlyArray<{ key: string; label: string }>
    filtersOpen: boolean
  }>(),
  { feminine: false, legend: () => [], skipNearest: () => false }
)
const emit = defineEmits<{ list: []; filters: []; remove: [key: string] }>()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const { smAndDown, width } = useDisplay()
const number = (value: number) => value.toLocaleString('es-UY')

/** La lista al costado: dos tarjetas por fila desde 1.280 px. */
const RAIL_WIDTH = 'clamp(400px, 42vw, 660px)'
const RAIL_MIN_WIDTH = 1100
const RAIL_STEP = 24
const NEAREST = 6
const NEIGHBORS = 30
const words = computed(() =>
  props.feminine
    ? {
        none: 'Ninguna de estas',
        empty: 'Ninguna con ubicación',
        all: 'Las',
        other: 'La otra no tiene',
        others: 'Las demás no tienen',
        nearest: 'Las más cercanas',
        byDistance: 'De la más cercana a tu punto a la más lejana.',
      }
    : {
        none: 'Ninguno de estos',
        empty: 'Ninguno con ubicación',
        all: 'Los',
        other: 'El otro no tiene',
        others: 'Los demás no tienen',
        nearest: 'Los más cercanos',
        byDistance: 'Del más cercano a tu punto al más lejano.',
      }
)
const title = computed(() => props.nounPlural[0]!.toUpperCase() + props.nounPlural.slice(1))
const nearestId = useId()
const barLabels = computed(() => ({
  bar: 'Búsqueda en el mapa',
  filters: 'Filtros',
  empty: words.value.empty,
  noun: props.nounPlural,
  list: 'Ver la lista',
  loading: 'Cargando el mapa',
  activeFilters: 'Filtros puestos',
}))

// --- La búsqueda ---------------------------------------------------------------------------------
interface Found {
  items: Item[]
  total: number
}
const { data, pending, error, refresh } = useAsyncData(
  props.asyncKey,
  () => $fetch<Found>(props.endpoint, { query: props.params }),
  { server: false, watch: [() => JSON.stringify(props.params)] }
)
// Mientras llega una búsqueda nueva (o si falla) se siguen viendo los puntos de la anterior.
const result = shallowRef<Found | null>(null)
watch(
  data,
  value => {
    if (value) result.value = value
  },
  { immediate: true }
)
const located = computed(() => result.value?.items ?? [])
/** Una vez dibujado, el mapa se queda: un filtro que lo deja sin puntos se saca desde su barra. */
const drawn = ref(false)
watchEffect(() => {
  if (located.value.length) drawn.value = true
})
const summary = computed(() => {
  if (!result.value) return ''
  const missing = result.value.total - located.value.length
  if (!missing) return `${words.value.all} ${number(result.value.total)} están en el mapa.`
  return `${number(located.value.length)} de ${number(result.value.total)} están en el mapa. ${
    missing === 1 ? words.value.other : words.value.others
  } ${props.missingIn} una dirección que se pueda ubicar.`
})

const branches = computed(() => located.value.map(props.pin))

// --- El elegido ----------------------------------------------------------------------------------
const { map, frame, fullscreen, selected, select, reveal, close } = useMapSelection()
const chosen = computed(() => located.value.find(entry => entry.id === selected.value) ?? null)
async function open(id: string) {
  select(id)
  await nextTick()
  reveal()
}
// Un filtro que saca al elegido cierra su panel.
watch(located, () => {
  pinPointed.value = null
  if (selected.value && !chosen.value) void close(false)
})

// --- Pantalla completa y la lista al costado -----------------------------------------------------
const rail = computed(() => fullscreen.value && width.value >= RAIL_MIN_WIDTH)
const railList = ref<{ toTop: () => void } | null>(null)
const railLimit = ref(RAIL_STEP)
const view = shallowRef<MapView | null>(null)
function onView(next: MapView) {
  view.value = next
  railLimit.value = RAIL_STEP
  railList.value?.toTop()
}
function onFullscreen(value: boolean) {
  fullscreen.value = value
}
function leaveForList(exit: () => void) {
  exit()
  emit('list')
}
/** Lo que se señala desde la lista (resalta el punto) y desde el mapa (resalta la tarjeta). */
const cardPointed = ref<string | null>(null)
const pinPointed = ref<string | null>(null)

// --- Cerca de mí ---------------------------------------------------------------------------------
const { here, locating, error: locationError, locate } = useHere()
/** La dirección escrita. Se borra apenas el punto sale de otro lado: diría una casa que ya no es. */
const place = shallowRef<TrayectoLugar | null>(null)
watch(place, (value, before) => {
  if (value) here.value = { lat: value.lat, lng: value.lng }
  else if (here.value && before?.lat === here.value.lat && before.lng === here.value.lng)
    here.value = null
})
watch(here, value => {
  if (place.value && (value?.lat !== place.value.lat || value.lng !== place.value.lng))
    place.value = null
})
function moveHere(point: { lat: number; lng: number } | null) {
  here.value = point
}
const kmOf = (item: Item): number | null =>
  here.value ? distanceKm(here.value.lat, here.value.lng, item.lat, item.lng) : null
const nearest = computed(() =>
  here.value
    ? nearestTo(
        located.value.filter(item => !props.skipNearest(item)),
        here.value,
        NEAREST
      )
    : []
)
const byNearest = () => nearest.value.map(({ entry }) => entry)
/** Desde un punto elegido se sigue por los que tiene más cerca. */
const byChosen = () => {
  const from = chosen.value
  if (!from) return []
  // El elegido va primero aunque haya muchos en el mismo punto.
  const others = located.value.filter(({ id }) => id !== from.id)
  return [from, ...nearestTo(others, from, NEIGHBORS - 1).map(({ entry }) => entry)]
}
const visible = computed<Item[]>(() => {
  const box = view.value?.bounds
  if (!box) return []
  const found = located.value.filter(({ lat, lng }) => inGeoBox(lat, lng, box))
  return here.value ? found.sort((a, b) => kmOf(a)! - kmOf(b)!) : found
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.dir-map) :where(p, h3) {
    margin: 0;
  }
}
.dir-map {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.dir-map__place {
  width: 100%;
  max-width: 460px;
}
.dir-map__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: var(--cu-font-meta);
}
.dir-map__legend > span {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.dir-map__dot {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}
.dir-map__note {
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.dir-map__summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2) var(--cu-space-3);
  align-items: center;
}
.dir-map__progress {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
}
/* Abajo y al centro, sobre la atribución: arriba está la barra, que cambia de alto con los filtros. */
.dir-map__near {
  position: absolute;
  bottom: 36px;
  left: 50%;
  z-index: 2;
  min-height: 44px;
  transform: translateX(-50%);
}
/* Dentro de la página el mapa es bajo y al centro caía sobre Montevideo, que tiene la mitad de los puntos; en
   la esquina, al encuadrar el país, no hay ninguno. */
.dir-map__near--corner {
  left: 12px;
  transform: none;
}
/* Con el panel abierto al costado, al centro de lo que queda libre del mapa. */
.dir-map__near--beside {
  left: calc((100% - 372px) / 2);
}
.dir-map__nearest {
  display: grid;
  gap: var(--cu-space-2);
  margin-top: var(--cu-space-3);
}
.dir-map__nearest li {
  min-width: 0;
}
</style>
