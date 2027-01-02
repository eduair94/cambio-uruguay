<!--
  La lista navegable de /videos-de-tiktok-uruguay. La dibuja `DirectoryBrowser`, común a los directorios;
  acá están su tarjeta y qué hace cada cambio con la URL (la lee `useTiktokUyDirectory`).
-->
<template>
  <DirectoryBrowser
    testid="tiktok"
    noun="video"
    noun-plural="videos"
    narrow
    search-placeholder="Ej.: alquiler, Colonia, aguinaldo"
    :fields="TIKTOK_UY_FILTERS"
    :sorts="TIKTOK_UY_SORTS"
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
    <template #item="{ item }"><VideosCard :video="item" /></template>
    <template #empty>La búsqueda mira el título, la leyenda y la cuenta de cada video.</template>
  </DirectoryBrowser>
</template>

<script setup lang="ts">
import type { TiktokUyDirectoryState } from '~/composables/useTiktokUyDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  TIKTOK_UY_FILTERS,
  TIKTOK_UY_SORTS,
  type TiktokUyFilterKey,
  type TiktokUyQuery,
  tiktokUyChips,
  tiktokUyNormalizeQuery,
  tiktokUyQueryParams,
  tiktokUyQueryWithout,
} from '~/utils/tiktokUy'
import { TIKTOK_UY_SECTIONS } from '~/utils/tiktokUySections'

const props = defineProps<{ directory: TiktokUyDirectoryState }>()
// El estado lo arma la página una vez y no cambia de lista: se desarma acá.
const { query, payload, pending, fetchList } = props.directory

const router = useRouter()
const track = useTrack()
const chips = computed(() => tiktokUyChips(query.value, payload.value.facets))
const TRACKED = { seccion: TIKTOK_UY_SECTIONS.map(({ key }) => key) }

function update(patch: Partial<Record<keyof TiktokUyQuery, unknown>>) {
  const next = { ...query.value, pagina: 1, ...patch } as TiktokUyQuery
  const filtersOf = ({ q, seccion, cuenta }: TiktokUyQuery) => ({ q, seccion, cuenta })
  trackFilterChanges(track, 'tiktok', filtersOf(query.value), filtersOf(next), { values: TRACKED })
  trackSortChange(
    track,
    'tiktok',
    query.value.orden,
    next.orden,
    TIKTOK_UY_SORTS.map(item => item.value)
  )
  router.replace({ query: tiktokUyQueryParams(next) })
}
const without = (keys: readonly string[]) =>
  update(tiktokUyQueryWithout(query.value, keys as TiktokUyFilterKey[]))
const clear = () => update({ ...tiktokUyNormalizeQuery({}), orden: query.value.orden })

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
    fetchList(tiktokUyQueryWithout(query.value, keys), signal).then(response => response.matched),
})
</script>
