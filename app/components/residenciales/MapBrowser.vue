<!--
  El mapa de residenciales: el común de los directorios (`DirectoryMapBrowser`) con los colores que dicen si
  cada uno está habilitado y la tarjeta de acá.
-->
<template>
  <DirectoryMapBrowser
    class="rs-map"
    testid="residenciales"
    noun="residencial"
    noun-plural="residenciales"
    missing-in="en las listas"
    nearest-note="En línea recta. Para mirar cerca de otra casa, escribí su dirección arriba del mapa."
    endpoint="/api/residenciales/mapa"
    :async-key="`residenciales-mapa-${zone?.slug ?? 'todos'}`"
    :params="params"
    :fit-key="`${query.departamento}|${query.lugar}|${query.q}`"
    :department="residencialesDepartment(zone, query)"
    :legend="Object.values(RESIDENCIAL_PINS)"
    :pin="residencialPin"
    :skip-nearest="closed"
    :chips="chips"
    :filters-open="filtersOpen"
    @list="emit('list')"
    @filters="emit('filters')"
    @remove="key => emit('remove', key)"
  >
    <template #card="{ item, km, bare }">
      <ResidencialesCard :bare="bare" :entry="item" :editions="editions" :km="km" />
    </template>
  </DirectoryMapBrowser>
</template>

<script setup lang="ts">
import {
  type LocatedResidencial,
  type ResidencialZone,
  type ResidencialesEditions,
  type ResidencialesQuery,
  RESIDENCIAL_PINS,
  residencialPin,
  residencialesDepartment,
  residencialesQueryParams,
} from '~/utils/residenciales'

const props = defineProps<{
  zone: ResidencialZone | null
  query: ResidencialesQuery
  editions: ResidencialesEditions
  /** Los filtros puestos, como los chips de la página. */
  chips: ReadonlyArray<{ key: string; label: string }>
  filtersOpen: boolean
}>()
const emit = defineEmits<{ list: []; filters: []; remove: [key: string] }>()

const params = computed(() => {
  // La página y la vista son de la lista: no cambian qué puntos hay.
  const { pagina: _page, vista: _view, ...search } = residencialesQueryParams(props.query)
  return { ...(props.zone ? { zona: props.zone.slug } : {}), ...search }
})
const closed = (entry: LocatedResidencial) => Boolean(entry.google?.closed)
</script>
