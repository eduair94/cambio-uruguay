<!--
  La búsqueda de /donde-abrir-un-restaurante-uruguay, sobre el `DirectoryBrowser` común a los directorios: qué hace cada
  cambio con la URL. La lista es `NegocioLocalesResults` y el mapa, `NegocioLocalesMap`.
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
      <template #list="{ changePage, anchor }">
        <NegocioLocalesResults :directory="directory" :anchor="anchor" :go-to-page="changePage" />
      </template>
      <template #map="{ filtersOpen, openFilters, remove, showList }">
        <NegocioLocalesMap
          :directory="directory"
          :chips="chips"
          :filters-open="filtersOpen"
          @list="showList"
          @filters="openFilters"
          @remove="remove"
        />
      </template>
      <template #empty>Sacá un filtro, o probá con más plata o con otra zona.</template>
    </DirectoryBrowser>
  </div>
</template>

<script setup lang="ts">
import type { PremisesDirectoryState } from '~/composables/usePremisesDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import {
  PREMISES_FILTERS,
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
