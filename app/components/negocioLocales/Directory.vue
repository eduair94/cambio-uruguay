<!--
  La lista de /donde-abrir-un-restaurante-uruguay: la dibujan `DirectoryBrowser` y `DirectoryMapBrowser`, comunes a los
  directorios; acá están la tarjeta, el popup con las cuentas y qué hace cada cambio con la URL.
-->
<template>
  <div class="lc-directory">
    <DirectoryBrowser
      testid="locales"
      noun="local"
      noun-plural="locales"
      search-placeholder="Por ejemplo, Pocitos o esquina"
      :fields="PREMISES_FILTERS"
      :sorts="PREMISES_SORTS"
      :query="query"
      :chips="chips"
      :payload="payload"
      :pages="directoryPageCount(payload.matched, payload.perPage)"
      :pending="pending"
      :suggestions="relaxSuggestions"
      @update="update"
      @remove="without"
      @clear="clear"
    >
      <template #item="{ item }">
        <NegocioLocalesCard :premise="item" @open="rubro => open(item, rubro)" />
      </template>
      <template #map="{ filtersOpen, openFilters, remove, showList }">
        <DirectoryMapBrowser
          testid="locales"
          noun="local"
          noun-plural="locales"
          missing-in="en el aviso"
          nearest-note="En línea recta. Para mirar cerca de otro lugar, escribí la dirección arriba del mapa."
          endpoint="/api/negocio-locales/mapa"
          async-key="negocio-locales-mapa"
          :params="mapParams"
          :fit-key="`${query.departamento}|${query.zona}|${query.q}`"
          :department="
            payload.facets.departamento.find(one => one.value === query.departamento)?.label ?? null
          "
          :legend="PREMISES_LEGEND"
          :pin="premisePin"
          :chips="chips"
          :filters-open="filtersOpen"
          @list="showList"
          @filters="openFilters"
          @remove="remove"
        >
          <template #card="{ item, km, bare }">
            <NegocioLocalesCard
              :premise="item"
              :km="km"
              :bare="bare"
              @open="rubro => open(item, rubro)"
            />
          </template>
        </DirectoryMapBrowser>
        <p class="cu-note mt-2">
          El color dice cuántos de cada 100 locales así cubrirían los costos y el sueldo del dueño.
          Muchos portales marcan el punto de la cuadra y no el de la puerta.
        </p>
      </template>
      <template #empty>Sacá un filtro, o probá con más plata o con otra zona.</template>
    </DirectoryBrowser>
    <NegocioLocalesDialog v-if="shown" v-model:open="dialog" :premise="shown" :rubro="rubro" />
  </div>
</template>

<script setup lang="ts">
import type { PremisesDirectoryState } from '~/composables/usePremisesDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import {
  type PremiseCard,
  premisePin,
  PREMISES_FILTERS,
  PREMISES_LEGEND,
  PREMISES_SORTS,
  premisesChips,
  type PremisesChipKey,
  type PremisesQuery,
  premisesQuery,
  premisesQueryParams,
  premisesQueryWithout,
} from '~/utils/negocioLocales'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{ directory: PremisesDirectoryState }>()
// El estado lo arma la página una vez y no cambia de lista: se desarma acá.
const { query, payload, pending, fetchList } = props.directory

const router = useRouter()
const chips = computed(() => premisesChips(query.value, payload.value.facets))

const track = useTrack()
function update(patch: Partial<Record<keyof PremisesQuery, unknown>>) {
  const next = { ...query.value, pagina: 1, ...patch } as PremisesQuery
  const filtersOf = ({ pagina: _page, orden: _sort, vista: _view, ...filters }: PremisesQuery) =>
    filters
  trackFilterChanges(track, 'negocio-locales', filtersOf(query.value), filtersOf(next), {
    values: {},
  })
  trackSortChange(
    track,
    'negocio-locales',
    query.value.orden,
    next.orden,
    PREMISES_SORTS.map(item => item.value)
  )
  router.replace({ query: premisesQueryParams(next) })
}
const without = (keys: readonly string[]) =>
  update(premisesQueryWithout(query.value, keys as PremisesChipKey[]))
const clear = () => {
  const { orden, vista } = query.value
  update({ ...premisesQuery({}), orden, vista })
}
const mapParams = computed(() => {
  // La página y la vista son de la lista: no cambian qué puntos hay.
  const { pagina: _page, vista: _view, ...search } = premisesQueryParams(query.value)
  return search
})

const shown = shallowRef<PremiseCard | null>(null)
const rubro = ref('')
const dialog = ref(false)
function open(premise: PremiseCard, kind: string) {
  shown.value = premise
  rubro.value = kind
  dialog.value = true
}

usePageWithinResults({
  page: () => query.value.pagina,
  total: () => (payload.value.unavailable || pending.value ? null : payload.value.matched),
  perPage: () => payload.value.perPage,
  param: 'pagina',
})
const relaxSuggestions = useRelaxCounts({
  active: () => !payload.value.unavailable && !pending.value && !payload.value.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    fetchList(premisesQueryWithout(query.value, keys), signal).then(response => response.matched),
})
</script>

<style scoped>
/* Siete filtros y el orden: dos filas de cuatro. */
.lc-directory {
  --filter-min: 240px;
}
</style>
