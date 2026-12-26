<!--
  El mapa de residenciales: todos los de la búsqueda que tienen punto, de una vez (son cientos, no hace
  falta «Buscar en esta zona»). El punto dice si está habilitado; el elegido se abre dentro del marco, y a
  pantalla completa la barra trae los filtros y, en escritorio, la lista de lo que se ve va al costado.

  Lo que se busca suele ser cerca de la casa de otro: el punto de partida es una dirección escrita, la
  ubicación propia («Cerca de mí») o donde se arrastre. Desde ahí, la lista del costado y la de abajo del
  mapa salen por distancia.
-->
<template>
  <section class="rs-map" aria-label="Mapa de residenciales" :aria-busy="pending">
    <VAlert v-if="error" type="error" variant="tonal">
      No pudimos cargar el mapa.
      <VBtn variant="text" @click="refresh()">Reintentar</VBtn>
    </VAlert>
    <VAlert v-else-if="result && !located.length && !pending" type="info" variant="tonal">
      Ninguno de estos residenciales tiene una dirección que se pueda ubicar.
      <VBtn variant="text" @click="emit('list')">Ver la lista</VBtn>
    </VAlert>
    <MapPlaceField
      v-if="drawn"
      v-model="place"
      class="rs-map__place"
      label="Cerca de una dirección"
      fallback="Acercá el mapa a la zona."
      data-testid="residenciales-map-place"
    >
      <template #icon><VIcon aria-hidden="true">mdi-map-marker-outline</VIcon></template>
    </MapPlaceField>
    <p v-if="located.length" class="rs-map__legend">
      <span v-for="kind in RESIDENCIAL_PINS" :key="kind.label">
        <span class="rs-map__dot" :style="{ background: kind.color }" aria-hidden="true">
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
          :fit-key="whereKey"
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
              testid="residenciales-map"
              filters-controls="car-mobile-filters-dialog"
              :chips="chips"
              :shown="result ? located.length : null"
              :located="located.length"
              :summary="summary"
              :pending="pending"
              :filters-open="filtersOpen"
              :labels="BAR_LABELS"
              :of-label="n => `de ${n}`"
              :remove-label="name => `Quitar filtro: ${name}`"
              :format="number"
              @filters="emit('filters')"
              @remove="chip => emit('remove', chip.key)"
              @list="leaveForList(exit)"
            />
            <VProgressLinear
              v-else-if="pending"
              class="rs-map__progress"
              indeterminate
              color="primary"
              height="3"
              aria-label="Cargando el mapa"
            />
            <VBtn
              v-if="!(selected && smAndDown)"
              class="rs-map__near"
              :class="{
                'rs-map__near--corner': !full,
                'rs-map__near--beside': full && selected && !rail,
              }"
              :color="here ? 'surface' : 'primary'"
              variant="elevated"
              rounded="pill"
              :prepend-icon="here ? 'mdi-close' : 'mdi-crosshairs-gps'"
              :loading="locating"
              data-testid="residenciales-map-near"
              @click="here ? moveHere(null) : locate()"
              >{{ here ? 'Quitar mi punto' : 'Cerca de mí' }}</VBtn
            >
            <ResidencialesMapDetail
              v-if="chosen && !rail"
              :entry="chosen"
              :editions="editions"
              :km="kmOf(chosen)"
              :fullscreen="full"
              @close="close()"
            />
          </template>
          <template v-if="rail" #aside>
            <ResidencialesMapDetail
              v-if="chosen"
              docked
              fullscreen
              :entry="chosen"
              :editions="editions"
              :km="kmOf(chosen)"
              @close="close()"
            />
            <MapResultsRail
              v-else
              ref="railList"
              :title="`${number(visible.length)} ${visible.length === 1 ? 'residencial' : 'residenciales'} en esta parte del mapa`"
              :hint="
                here
                  ? 'Del más cercano a tu punto al más lejano.'
                  : 'Mové o acercá el mapa y la lista cambia.'
              "
              label="Residenciales en esta parte del mapa"
              :items="visible.slice(0, railLimit)"
              :pointed="pinPointed"
              testid="residenciales-map-rail"
              @point="cardPointed = $event"
            >
              <template v-if="!visible.length" #empty>
                No hay residenciales en esta parte. Alejá el mapa.
              </template>
              <template #item="{ item }">
                <ResidencialesCard :entry="item" :editions="editions" :km="kmOf(item)" />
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
    <p v-if="locationError" class="rs-map__note" role="status">{{ locationError }}</p>
    <div v-if="result" class="rs-map__summary" data-testid="residenciales-map-summary">
      <p class="rs-map__note">{{ summary }}</p>
      <VBtn
        v-if="located.length < result.total"
        variant="tonal"
        color="link"
        size="small"
        @click="emit('list')"
        >Ver la lista</VBtn
      >
    </div>

    <section v-if="nearest.length" class="rs-map__nearest" aria-labelledby="rs-nearest">
      <h3 id="rs-nearest" class="cu-block-title">Los más cercanos a tu punto</h3>
      <p class="rs-map__note">
        En línea recta. Para mirar cerca de otra casa, escribí su dirección arriba del mapa.
      </p>
      <ul class="rs-map__grid cu-list-reset">
        <li v-for="{ entry, km } in nearest" :key="entry.id">
          <ResidencialesCard :entry="entry" :editions="editions" :km="km" />
        </li>
      </ul>
    </section>
  </section>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { distanceKm } from '~/utils/branches'
import { type MapView, inGeoBox } from '~/utils/mapFit'
import {
  type LocatedResidencial,
  type ResidencialEntry,
  type ResidencialZone,
  type ResidencialesEditions,
  type ResidencialesMapResponse,
  type ResidencialesQuery,
  RESIDENCIAL_PINS,
  residencialPin,
  residencialesDepartment,
  residencialesNear,
  residencialesQueryParams,
} from '~/utils/residenciales'
import type { TrayectoLugar } from '~/utils/trayecto'
import { uruguayFitBox } from '~/utils/uruguayBounds'

const props = defineProps<{
  zone: ResidencialZone | null
  query: ResidencialesQuery
  editions: ResidencialesEditions
  /** Los filtros puestos, como los chips de la página. */
  chips: ReadonlyArray<{ key: string; label: string }>
  filtersOpen: boolean
}>()
const emit = defineEmits<{ list: []; filters: []; remove: [key: string] }>()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const { smAndDown, width } = useDisplay()
const number = (value: number) => value.toLocaleString('es-UY')

/** La lista al costado: dos tarjetas por fila desde 1.280 px. */
const RAIL_WIDTH = 'clamp(400px, 42vw, 660px)'
const RAIL_MIN_WIDTH = 1100
const RAIL_STEP = 24
const NEAREST = 6
const BAR_LABELS = {
  bar: 'Búsqueda en el mapa',
  filters: 'Filtros',
  empty: 'Ninguno con ubicación',
  noun: 'residenciales',
  list: 'Ver la lista',
  loading: 'Cargando el mapa',
  activeFilters: 'Filtros puestos',
}

// --- La búsqueda ---------------------------------------------------------------------------------
const params = computed(() => {
  // La página y la vista son de la lista: no cambian qué puntos hay.
  const { pagina: _page, vista: _view, ...search } = residencialesQueryParams(props.query)
  return { ...(props.zone ? { zona: props.zone.slug } : {}), ...search }
})
const { data, pending, error, refresh } = useAsyncData(
  `residenciales-mapa-${props.zone?.slug ?? 'todos'}`,
  () => $fetch<ResidencialesMapResponse>('/api/residenciales/mapa', { query: params.value }),
  { server: false, watch: [() => JSON.stringify(params.value)] }
)
// Mientras llega una búsqueda nueva (o si falla) se siguen viendo los puntos de la anterior.
const result = shallowRef<ResidencialesMapResponse | null>(null)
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
const department = computed(() => residencialesDepartment(props.zone, props.query))
/** Si cambia dónde se busca, el mapa vuelve a encuadrar; con otro filtro la cámara se queda. */
const whereKey = computed(() => `${props.query.departamento}|${props.query.lugar}|${props.query.q}`)
const summary = computed(() => {
  if (!result.value) return ''
  const missing = result.value.total - located.value.length
  if (!missing) return `Los ${number(result.value.total)} están en el mapa.`
  return `${number(located.value.length)} de ${number(result.value.total)} están en el mapa. ${
    missing === 1 ? 'El otro no tiene' : 'Los demás no tienen'
  } en las listas una dirección que se pueda ubicar.`
})

const branches = computed(() => located.value.map(residencialPin))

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
const kmOf = (entry: ResidencialEntry): number | null =>
  here.value && entry.lat !== null
    ? distanceKm(here.value.lat, here.value.lng, entry.lat, entry.lng!)
    : null
const nearest = computed(() =>
  here.value ? residencialesNear(located.value, here.value, NEAREST) : []
)
const visible = computed<LocatedResidencial[]>(() => {
  const box = view.value?.bounds
  if (!box) return []
  const found = located.value.filter(({ lat, lng }) => inGeoBox(lat, lng, box))
  return here.value ? found.sort((a, b) => kmOf(a)! - kmOf(b)!) : found
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.rs-map) :where(p, h3) {
    margin: 0;
  }
}
.rs-map {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.rs-map__place {
  width: 100%;
  max-width: 460px;
}
.rs-map__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: var(--cu-font-meta);
}
.rs-map__legend > span {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.rs-map__dot {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}
.rs-map__note {
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rs-map__summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2) var(--cu-space-3);
  align-items: center;
}
.rs-map__progress {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
}
/* Abajo y al centro, sobre la atribución: arriba está la barra, que cambia de alto con los filtros. */
.rs-map__near {
  position: absolute;
  bottom: 36px;
  left: 50%;
  z-index: 2;
  min-height: 44px;
  transform: translateX(-50%);
}
/* Dentro de la página el mapa es bajo y al centro caía sobre Montevideo, que tiene la mitad de los
   residenciales; en la esquina, al encuadrar el país, no hay ninguno. */
.rs-map__near--corner {
  left: 12px;
  transform: none;
}
/* Con el panel abierto al costado, al centro de lo que queda libre del mapa. */
.rs-map__near--beside {
  left: calc((100% - 372px) / 2);
}
.rs-map__nearest {
  display: grid;
  gap: var(--cu-space-2);
  margin-top: var(--cu-space-3);
}
.rs-map__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: var(--cu-space-3);
}
.rs-map__grid > li {
  min-width: 0;
}
</style>
