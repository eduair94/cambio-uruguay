<!--
La lista navegable de un rubro de /negocios-uruguay y de cada una de sus zonas. La dibujan
`DirectoryBrowser` y `DirectoryMapBrowser`, comunes a los directorios de negocios; acá están la tarjeta y
qué hace cada cambio con la URL (la lee `useNegociosDirectory`).
-->
<template>
  <DirectoryBrowser
    testid="negocios"
    :noun="rubro.singular"
    :noun-plural="plural"
    :feminine="rubro.feminine"
    search-placeholder="Nombre, calle o barrio"
    :fields="fields"
    :sorts="NEGOCIOS_SORTS"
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
      <NegociosResults
        :directory="directory"
        :anchor="anchor"
        :go-to-page="changePage"
        :noun-plural="plural"
      />
    </template>
    <template #map="{ filtersOpen, openFilters, remove, showList }">
      <DirectoryMapBrowser
        testid="negocios"
        :noun="rubro.singular"
        :noun-plural="plural"
        :feminine="rubro.feminine"
        missing-in="en Google Maps"
        nearest-note="En línea recta. Para mirar cerca de otro lugar, escribí la dirección arriba del mapa."
        :endpoint="`/api/negocios/${rubro.key}/mapa`"
        :async-key="`negocios-mapa-${rubro.key}-${zone?.slug ?? 'todos'}`"
        :params="mapParams"
        :fit-key="`${query.departamento}|${query.lugar}|${query.q}`"
        :department="negociosDepartment(zone, query)"
        :pin="pin"
        :skip-nearest="closed"
        :chips="chips"
        :filters-open="filtersOpen"
        @list="showList"
        @filters="openFilters"
        @remove="remove"
      >
        <template #card="{ item, km, bare }">
          <NegociosCard :rubro="rubro" :entry="item" :km="km" :bare="bare" />
        </template>
      </DirectoryMapBrowser>
    </template>
    <template #empty>
      Un servicio cuenta sólo si está escrito en el nombre del negocio o en su sitio web. Sacá ese
      filtro para ver los demás.
    </template>
  </DirectoryBrowser>
</template>

<script setup lang="ts">
import type { NegociosDirectoryState } from '~/composables/useNegociosDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import {
  NEGOCIOS_FILTERS,
  NEGOCIOS_SORTS,
  NEGOCIO_FEATURES,
  NEGOCIO_OPENINGS,
  type NegocioCard,
  type NegociosChipKey,
  type NegociosQuery,
  negocioPin,
  negociosChips,
  negociosDepartment,
  negociosFilterKeys,
  negociosNormalizeQuery,
  negociosQueryParams,
  negociosQueryWithout,
} from '~/utils/negocios'
import { OPINION_TOPICS } from '~/utils/negocioQuality'
import { negocioPlural } from '~/utils/negociosRubros'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{ directory: NegociosDirectoryState }>()
// El estado lo arma la página una vez y no cambia de lista: se desarma acá.
const { rubro, zone, query, payload, pending, fetchList } = props.directory

const router = useRouter()
const plural = negocioPlural(rubro)
const fields = NEGOCIOS_FILTERS.filter(({ key }) => negociosFilterKeys(rubro, zone).includes(key))
const chips = computed(() => negociosChips(rubro, query.value, payload.value.facets))

const track = useTrack()
const TRACKED = {
  servicio: rubro.services.map(service => service.key),
  opinan: Object.keys(OPINION_TOPICS),
  abre: Object.keys(NEGOCIO_OPENINGS),
  tiene: Object.keys(NEGOCIO_FEATURES),
}
function update(patch: Partial<Record<keyof NegociosQuery, unknown>>) {
  const next = { ...query.value, pagina: 1, ...patch } as NegociosQuery
  const filtersOf = ({ pagina: _page, orden: _sort, vista: _view, ...filters }: NegociosQuery) =>
    filters
  trackFilterChanges(track, 'negocios', filtersOf(query.value), filtersOf(next), {
    values: TRACKED,
  })
  trackSortChange(
    track,
    'negocios',
    query.value.orden,
    next.orden,
    NEGOCIOS_SORTS.map(item => item.value)
  )
  router.replace({ query: negociosQueryParams(next) })
}
const without = (keys: readonly string[]) =>
  update(negociosQueryWithout(query.value, keys as NegociosChipKey[]))
const clear = () => {
  const { orden, vista } = query.value
  update({ ...negociosNormalizeQuery(rubro, zone, {}), orden, vista })
}

const pin = negocioPin(rubro)
const closed = (entry: NegocioCard) => Boolean(entry.closed)
const mapParams = computed(() => {
  // La página, el orden y la vista son de la lista: no cambian qué puntos hay.
  const { pagina: _page, vista: _view, orden: _sort, ...search } = negociosQueryParams(query.value)
  return { ...(zone ? { zona: zone.slug } : {}), ...search }
})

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
    fetchList(negociosQueryWithout(query.value, keys), signal).then(response => response.matched),
})
</script>
