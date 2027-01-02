<!--
  Elegir un rubro, una zona o los dos, y verlo en el mapa. Al lado del mapa, la respuesta corta: los huecos más
  claros, o lo que se sabe de la zona elegida. Todo lo elegido vive en la dirección: acá sólo se avisa.
-->
<template>
  <section class="niches" aria-label="Buscar dónde falta un negocio">
    <div class="niches__controls">
      <VSelect
        :model-value="asked.rubro || null"
        :items="rubroItems"
        label="Qué querés abrir"
        placeholder="Por ejemplo, ferretería"
        persistent-placeholder
        clearable
        variant="outlined"
        hide-details
        data-testid="nichos-rubro"
        @update:model-value="pick({ rubro: $event ?? '' })"
      />
      <VAutocomplete
        :model-value="asked.zona || null"
        :items="zoneItems"
        label="Dónde"
        placeholder="Por ejemplo, Pocitos o Salto"
        persistent-placeholder
        clearable
        auto-select-first
        variant="outlined"
        hide-details
        data-testid="nichos-zona"
        @update:model-value="pick({ zona: $event ?? '' })"
      />
    </div>

    <div class="niches__halves">
      <div class="niches__map">
        <VBtnToggle
          v-model="area"
          mandatory
          class="niches__area"
          divided
          density="comfortable"
          color="primary"
          variant="outlined"
          aria-label="Qué parte del mapa ver"
        >
          <VBtn value="montevideo">Montevideo</VBtn>
          <VBtn value="pais">Todo el país</VBtn>
          <VBtn v-if="selected" value="zona">La zona</VBtn>
        </VBtnToggle>
        <div class="niches__canvas">
          <LoadError v-if="mapError" @retry="loadBoundaries" />
          <ClientOnly v-else>
            <ZoneMap
              v-if="boundaries"
              :boundaries="boundaries"
              :colors="colors"
              :labels="labels"
              :points="points"
              :pins="pins"
              :frame="frame"
              :selected-id="selected ? zoneMapId(selected) : null"
              @select="onMap"
            />
            <VSkeletonLoader v-else type="image" class="niches__wait" />
            <template #fallback><VSkeletonLoader type="image" class="niches__wait" /></template>
          </ClientOnly>
        </div>
        <div class="niches__legend">
          <strong v-if="rubro">Cómo está cada zona</strong>
          <strong v-else>En cuántos rubros falta alguno</strong>
          <ul class="cu-list-reset">
            <li v-for="item in legend" :key="item.label">
              <span class="niches__swatch" :style="{ background: item.color }" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </li>
          </ul>
        </div>
      </div>

      <SurfaceCard id="respuesta" stretch class="niches__side">
        <template v-if="selected">
          <h2 class="cu-section-title">
            <span translate="no">{{ selected.name }}</span>
          </h2>
          <p v-if="selected.name !== selected.department" class="cu-ink-soft" translate="no">
            {{ selected.department }}
          </p>
          <template v-if="rubro && chosen">
            <p class="niches__verdict">
              <strong>{{ rubro.title }}</strong>
              <NegocioNichosVerdict :cell="chosen" />
            </p>
            <BulletList>
              <li><NegocioNichosGapLine :cell="chosen" /></li>
              <li v-if="chosen.money && !chosen.blocked">
                Te quedarían cerca de
                <strong>{{ roughPesos(chosen.money.takesUyu) }}</strong> por mes, y abrir cuesta
                {{ roughDollars(chosen.money.totalUsd) }}.
              </li>
              <li v-if="chosen.far >= 5">
                {{ formatCount(chosen.far) }} de cada 100 vecinos viven a más de 1 km de donde hay.
              </li>
              <li v-if="chosen.verdict === 'vecinos'">
                Contando los de las zonas de al lado, hay más por vecino que en el promedio del
                país.
              </li>
              <li v-if="sunday !== null">
                <template v-if="sunday === 0">
                  De los {{ formatCount(chosen.hours.known) }} que publican su horario, ninguno abre
                  el domingo.
                </template>
                <template v-else>
                  De los {{ formatCount(chosen.hours.known) }} que publican su horario,
                  {{ formatCount(sunday) }} abren el domingo.
                </template>
              </li>
              <li v-if="chosen.rating !== null">
                Puntaje de los que hay en Google Maps:
                <span>{{ chosen.rating.toLocaleString('es-UY') }}</span>
              </li>
            </BulletList>
          </template>
          <template v-else>
            <h3 class="cu-block-title">Lo que más falta</h3>
            <RowList v-if="best.length" stack>
              <RowItem
                v-for="cell in best"
                :key="cell.rubro"
                :to="{ query: nichesQueryParams({ rubro: cell.rubro, zona: cell.zone }) }"
                :icon="rubroOfKey(cell.rubro).icon"
              >
                {{ rubroOfKey(cell.rubro).title }}
                <template #subtitle><NegocioNichosGapLine :cell="cell" /></template>
              </RowItem>
            </RowList>
            <p v-else>No vemos ningún faltante claro acá.</p>
          </template>
          <BulletList>
            <li>{{ formatCount(selected.population) }} habitantes.</li>
            <li>
              {{ formatCount(selected.commerce) }} negocios de los
              {{ formatCount(view.rubros.length) }} rubros que comparamos.
            </li>
            <li v-if="selected.premises.count === 1">1 local publicado en alquiler.</li>
            <li v-else-if="selected.premises.count">
              {{ formatCount(selected.premises.count) }} locales publicados en alquiler.
            </li>
            <li v-else>No encontramos locales publicados en alquiler.</li>
            <li v-if="selected.rent">
              Un local de {{ formatCount(MODEL_M2) }} m² pide cerca de
              <strong>{{ roughPesos(selected.rent.perM2 * MODEL_M2) }}</strong> por mes<template
                v-if="selected.sale"
              >
                y {{ roughDollars(selected.sale.perM2 * MODEL_M2) }} para comprarlo</template
              >.
            </li>
          </BulletList>
          <div class="niches__actions">
            <VBtn
              v-if="chosen?.money && !chosen.blocked"
              href="#cuentas"
              color="primary"
              variant="flat"
            >
              Ver las cuentas
            </VBtn>
            <VBtn
              v-if="rent"
              :to="{ ...rent.to, path: localePath(rent.to.path) }"
              color="primary"
              :variant="chosen?.money ? 'tonal' : 'flat'"
            >
              <span>Ver locales en</span>&nbsp;<span translate="no">{{ rent.place }}</span>
            </VBtn>
            <VBtn v-if="rubro" color="primary" variant="tonal" @click="pick({ rubro: '' })">
              Ver qué más falta acá
            </VBtn>
          </div>
        </template>

        <template v-else>
          <h2 class="cu-section-title">
            <template v-if="rubro">Dónde falta más</template>
            <template v-else>El hueco más claro de cada rubro</template>
          </h2>
          <RowList v-if="best.length" stack>
            <RowItem
              v-for="cell in best"
              :key="`${cell.rubro} ${cell.zone}`"
              :to="{ query: nichesQueryParams({ rubro: cell.rubro, zona: cell.zone }) }"
              :icon="rubro ? undefined : rubroOfKey(cell.rubro).icon"
            >
              <span v-if="!rubro">{{ rubroOfKey(cell.rubro).title }}</span>
              <template v-if="!rubro"> · </template>
              <span translate="no">{{ zones.get(cell.zone)?.name }}</span>
              <template #subtitle><NegocioNichosGapLine :cell="cell" /></template>
            </RowItem>
          </RowList>
          <p v-else>Hoy no hay ninguna zona con un faltante claro de este rubro.</p>
        </template>
      </SurfaceCard>
    </div>
  </section>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { formatCount } from '~/utils/apiKeys'
import {
  GAPS_LEGEND,
  gapsColor,
  isGap,
  type NicheZoneView,
  type NichesQuery,
  nichesQueryParams,
  type NichesView,
  premisesLink,
  roughDollars,
  roughPesos,
  rubroOfKey,
  sundayOf,
  topGaps,
  verdictColor,
  verdictLabel,
  verdictLegend,
  zoneFrame,
  zoneMapId,
} from '~/utils/negocioNichos'
import { negocioRubro } from '~/utils/negociosRubros'
import type { RentalZoneBoundaryCollection } from '~/utils/rentalZoneTypes'

/** El tamaño para el que se publica el precio por m² de cada zona. */
const MODEL_M2 = 50

const ZoneMap = defineAsyncComponent(() => import('~/components/rentals/zones/Map.client.vue'))

const props = defineProps<{
  view: NichesView
  /** Lo elegido en los dos campos. La respuesta se escribe con `view.query`, que llega después. */
  asked: NichesQuery
  zones: ReadonlyMap<string, NicheZoneView>
}>()
const emit = defineEmits<{ pick: [query: NichesQuery] }>()
const localePath = useLocalePath()
const pick = (next: Partial<NichesQuery>) => emit('pick', { ...props.asked, ...next })

const rubro = computed(() => negocioRubro(props.view.query.rubro))
const selected = computed(() => props.zones.get(props.view.query.zona) ?? null)
const cells = computed(() => new Map(props.view.rows.map(cell => [cell.zone, cell])))
const chosen = computed(() => (rubro.value ? cells.value.get(props.view.query.zona) : undefined))
const sunday = computed(() => (chosen.value ? sundayOf(chosen.value) : null))
const rent = computed(() => (selected.value ? premisesLink(selected.value) : null))
const best = computed(() => {
  const { rows } = props.view
  if (rubro.value) return rows.filter(isGap).slice(0, 8)
  // En una zona sola, también lo que podría faltar: son diez rubros y alcanza con tres.
  if (selected.value)
    return rows
      .filter(cell => isGap(cell) || (cell.verdict === 'posible' && !cell.blocked))
      .slice(0, 3)
  return topGaps(rows)
})

const rubroItems = computed(() =>
  props.view.rubros.map(one => ({ value: one.rubro, title: rubroOfKey(one.rubro).title }))
)
const zoneItems = computed(() =>
  props.view.zones
    .map(({ id, name, department }) => ({
      value: id,
      title: name === department ? name : `${name}, ${department}`,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'es'))
)

// ── El mapa ────────────────────────────────────────────────────────────────
const MONTEVIDEO = [
  [-34.94, -56.43],
  [-34.71, -56.02],
] as const
const COUNTRY = [
  [-35.0, -58.45],
  [-30.1, -53.2],
] as const
type Area = 'montevideo' | 'pais' | 'zona'
/** Con un rubro se comparan zonas. Una zona sola se mira de cerca: de lejos, sus puntos se pisan. */
function areaOf(): Area {
  if (selected.value && !rubro.value) return 'zona'
  return selected.value?.kind === 'ciudad' ? 'pais' : 'montevideo'
}
const area = ref(areaOf())
watch([selected, rubro], ([zone], [before]) => {
  if (zone) area.value = areaOf()
  else if (area.value === 'zona') area.value = before?.kind === 'ciudad' ? 'pais' : 'montevideo'
})
const frame = computed(() => {
  if (area.value === 'zona' && selected.value) return zoneFrame(selected.value, props.view.spots)
  return area.value === 'pais' ? COUNTRY : MONTEVIDEO
})

const legend = computed(() => (rubro.value ? verdictLegend(props.view.rows) : GAPS_LEGEND))
const colors = computed(() =>
  Object.fromEntries(
    props.view.zones.map(zone => {
      const cell = cells.value.get(zone.id)
      return [zoneMapId(zone), rubro.value && cell ? verdictColor(cell) : gapsColor(zone.gaps)]
    })
  )
)
const labels = computed(() =>
  Object.fromEntries(
    props.view.zones.map(zone => {
      const cell = rubro.value && cells.value.get(zone.id)
      return [zoneMapId(zone), `${zone.name}: ${cell ? verdictLabel(cell) : zone.gaps}`]
    })
  )
)
const points = computed(() =>
  props.view.zones
    .filter(zone => zone.barrio === null)
    .map(zone => ({
      id: zoneMapId(zone),
      lat: zone.lat,
      lng: zone.lng,
      radius: 6 + Math.sqrt(zone.population / 1500),
    }))
)
const pins = computed(() => props.view.spots.map(({ lat, lng }) => ({ lat, lng })))
function onMap(mapId: string) {
  const zone = props.view.zones.find(one => zoneMapId(one) === mapId)
  if (zone) pick({ zona: zone.id })
}

const boundaries = shallowRef<RentalZoneBoundaryCollection | null>(null)
const mapError = ref(false)
async function loadBoundaries() {
  mapError.value = false
  try {
    boundaries.value = await $fetch<RentalZoneBoundaryCollection>('/api/rentals/zone-boundaries')
  } catch {
    mapError.value = true
  }
}
onMounted(loadBoundaries)
</script>

<style scoped>
.niches,
.niches__controls,
.niches__halves {
  display: grid;
  gap: var(--cu-space-4);
}
.niches__map {
  display: flex;
  flex-direction: column;
  gap: var(--cu-space-3);
  min-width: 0;
}
.niches__area {
  max-width: 100%;
}
.niches__canvas {
  flex: 1;
  min-height: 320px;
}
.niches__canvas :deep(> div),
.niches__canvas :deep(.zone-map) {
  height: 100%;
}
.niches__canvas :deep(.zone-map) {
  min-height: 320px;
}
.niches__wait {
  height: 100%;
}
.niches__legend ul {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-1) var(--cu-space-4);
}
.niches__legend li {
  display: flex;
  gap: var(--cu-space-2);
  align-items: center;
}
.niches__swatch {
  width: 14px;
  height: 14px;
  border-radius: 4px;
}
.niches__side {
  min-width: 0;
}
.niches__verdict {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
  align-items: center;
}
.niches__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
}
@media (max-width: 599px) {
  .niches__area :deep(.v-btn) {
    min-width: 0;
    padding-inline: var(--cu-space-2);
  }
}
@media (min-width: 960px) {
  .niches__controls,
  .niches__halves {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
