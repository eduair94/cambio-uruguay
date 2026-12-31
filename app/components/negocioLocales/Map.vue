<!-- El mapa de los locales. Desde un punto, la vista rápida sigue por los que quedan más cerca. -->
<template>
  <div>
    <DirectoryMapBrowser
      testid="locales"
      noun="local"
      noun-plural="locales"
      missing-in="en el aviso"
      nearest-note="En línea recta. Para mirar cerca de otro lugar, escribí la dirección arriba del mapa."
      endpoint="/api/negocio-locales/mapa"
      async-key="negocio-locales-mapa"
      :params="params"
      :fit-key="`${query.departamento}|${query.zona}|${query.q}`"
      :department="department"
      :legend="PREMISES_LEGEND"
      :pin="premisePin"
      :chips="chips"
      :filters-open="filtersOpen"
      @list="emit('list')"
      @filters="emit('filters')"
      @remove="key => emit('remove', key)"
    >
      <template #card="{ item, km, bare, list }">
        <NegocioLocalesCard
          :premise="item"
          :km="km"
          :bare="bare"
          @quick-view="openFrom(list(), item.id)"
        />
      </template>
    </DirectoryMapBrowser>
    <p class="cu-note mt-2">
      El color dice cuántos de cada 100 locales así cubrirían los costos y el sueldo del dueño.
      Muchos portales marcan el punto de la cuadra y no el de la puerta.
    </p>
    <NegocioLocalesQuickView :review="review" />
  </div>
</template>

<script setup lang="ts">
import type { PremisesDirectoryState } from '~/composables/usePremisesDirectory'
import type { ListChip } from '~/utils/listSearch'
import {
  type PremiseCard,
  premisePin,
  PREMISES_LEGEND,
  premisesQueryParams,
} from '~/utils/negocioLocales'

const props = defineProps<{
  directory: PremisesDirectoryState
  chips: readonly ListChip<string>[]
  filtersOpen: boolean
}>()
const emit = defineEmits<{ list: []; filters: []; remove: [key: string] }>()
const { query, payload } = props.directory

const params = computed(() => {
  // La página y la vista son de la lista: no cambian qué puntos hay.
  const { pagina: _page, vista: _view, ...search } = premisesQueryParams(query.value)
  return search
})
const department = computed(
  () =>
    payload.value.facets.departamento.find(({ value }) => value === query.value.departamento)
      ?.label ?? null
)

/** La lista de la que salió la tarjeta que se tocó. */
const around = shallowRef<readonly PremiseCard[]>([])
const review = usePremisesReview({
  all: () => around.value,
  total: () => around.value.length,
  resetOn: () => JSON.stringify(params.value),
})
function openFrom(list: readonly PremiseCard[], id: string) {
  around.value = list
  // Ocultarlo lo saca de la lista, no del mapa: tocar su punto es querer verlo.
  if (review.hidden.has(id)) review.hidden.remove(id)
  review.open(id)
}
</script>
