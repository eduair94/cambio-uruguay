<!--
La lista navegable de /residenciales-para-adultos-mayores-uruguay y de cada una de sus zonas. La dibuja
`DirectoryBrowser`, común a los directorios de negocios; acá están su tarjeta, su mapa y qué hace cada
cambio con la URL (un enlace compartido llega filtrado, y lo lee `useResidencialesDirectory`).
-->
<template>
  <DirectoryBrowser
    testid="residenciales"
    noun="residencial"
    noun-plural="residenciales"
    search-placeholder="Nombre, calle o teléfono"
    :fields="fields"
    :sorts="RESIDENCIALES_SORTS"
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
      <ResidencialesCard :entry="item" :editions="payload.editions!" />
    </template>
    <template #map="{ filtersOpen, openFilters, remove, showList }">
      <ResidencialesMapBrowser
        :zone="zone"
        :query="query"
        :editions="payload.editions!"
        :chips="chips"
        :filters-open="filtersOpen"
        @list="showList"
        @filters="openFilters"
        @remove="remove"
      />
    </template>
    <template #empty>
      Las listas oficiales a veces usan otro nombre: buscalo también por la calle o el teléfono.
    </template>
  </DirectoryBrowser>
</template>

<script setup lang="ts">
import type { ResidencialesDirectoryState } from '~/composables/useResidencialesDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  RESIDENCIALES_FILTERS,
  RESIDENCIALES_SORTS,
  RESIDENCIAL_FEATURE_KEYS,
  RESIDENCIAL_STATUSES,
  type ResidencialesChipKey,
  type ResidencialesQuery,
  residencialesChips,
  residencialesFilterKeys,
  residencialesNormalizeQuery,
  residencialesQueryParams,
  residencialesQueryWithout,
} from '~/utils/residenciales'

const props = defineProps<{ directory: ResidencialesDirectoryState }>()
// El estado lo arma la página una vez y no cambia de lista: se desarma acá.
const { zone, query, payload, pending, fetchList } = props.directory

const router = useRouter()
const fields = RESIDENCIALES_FILTERS.filter(({ key }) =>
  residencialesFilterKeys(zone).includes(key)
)
const chips = computed(() => residencialesChips(query.value, payload.value.facets))

const track = useTrack()
const TRACKED = {
  estado: RESIDENCIAL_STATUSES.map(status => status.id),
  tiene: RESIDENCIAL_FEATURE_KEYS,
}
function update(patch: Partial<Record<keyof ResidencialesQuery, unknown>>) {
  const next = { ...query.value, pagina: 1, ...patch } as ResidencialesQuery
  const filtersOf = ({
    pagina: _page,
    orden: _sort,
    vista: _view,
    ...filters
  }: ResidencialesQuery) => filters
  trackFilterChanges(track, 'residenciales', filtersOf(query.value), filtersOf(next), {
    values: TRACKED,
  })
  trackSortChange(
    track,
    'residenciales',
    query.value.orden,
    next.orden,
    RESIDENCIALES_SORTS.map(item => item.value)
  )
  router.replace({ query: residencialesQueryParams(next) })
}
const without = (keys: readonly string[]) =>
  update(residencialesQueryWithout(query.value, keys as ResidencialesChipKey[]))
const clear = () => {
  const { orden, vista } = query.value
  update({ ...residencialesNormalizeQuery(zone, {}), orden, vista })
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
    fetchList(residencialesQueryWithout(query.value, keys), signal).then(
      response => response.matched
    ),
})
</script>
