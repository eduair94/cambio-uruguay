<!--
La lista navegable de /residenciales-para-adultos-mayores-uruguay y de cada una de sus zonas: búsqueda,
filtros, orden y la página pedida a la API. El estado vive en la URL (un enlace compartido llega
filtrado) y lo lee `useResidencialesDirectory`.
-->
<template>
  <section :id="RESULTS_ID" class="rs-dir" :aria-labelledby="`${RESULTS_ID}-title`">
    <VTextField
      v-model="q"
      label="Buscar"
      placeholder="Nombre, calle o teléfono"
      prepend-inner-icon="mdi-magnify"
      variant="outlined"
      density="comfortable"
      clearable
      persistent-placeholder
      hide-details
      maxlength="60"
      class="rs-dir__search"
      data-testid="residenciales-q"
      @click:clear="search('')"
    />

    <DirectoryFilterPanel
      v-model:open="filtersOpen"
      mobile
      :total="payload.matched"
      noun="residencial"
      noun-plural="residenciales"
      @apply="applyDraft"
      @clear="Object.assign(draft, NO_FILTERS)"
    >
      <ResidencialesFilterFields
        :keys="filterKeys"
        :filters="draft"
        :facets="payload.facets"
        @update="patch => Object.assign(draft, patch)"
      />
    </DirectoryFilterPanel>
    <DirectoryToolbar
      phone-only
      :sort="query.orden"
      :items="SORTS"
      :active-count="chips.length"
      :open="filtersOpen"
      @open="openFilters"
      @update:sort="orden => update({ orden })"
    />
    <div class="rs-dir__filters">
      <ResidencialesFilterFields
        :keys="filterKeys"
        :filters="query"
        :facets="payload.facets"
        @update="update"
      />
      <VSelect
        :model-value="query.orden"
        :items="SORTS"
        label="Orden"
        variant="outlined"
        density="comfortable"
        hide-details
        @update:model-value="orden => update({ orden })"
      />
    </div>

    <DirectoryFilterChips :chips="chips" @remove="chip => without(chip.keys)" @clear="clear" />

    <h2
      :id="`${RESULTS_ID}-title`"
      class="cu-block-title rs-dir__count"
      aria-live="polite"
      data-testid="residenciales-count"
    >
      {{ payload.matched.toLocaleString('es-UY') }}
      {{ payload.matched === 1 ? 'residencial' : 'residenciales' }}
    </h2>

    <VAlert v-if="payload.unavailable" type="warning" variant="tonal">
      No pudimos cargar la lista en este momento. Probá de nuevo en unos minutos.
    </VAlert>
    <EmptyResults
      v-else-if="!payload.items.length"
      title="Ningún residencial con estos filtros"
      :suggestions="relaxSuggestions"
      :clearable="chips.length > 1"
      noun="residencial"
      noun-plural="residenciales"
      @remove="removeChip"
      @clear="clear"
    >
      Que no aparezca acá quiere decir que ninguna de las tres listas oficiales lo nombra con esas
      palabras. Buscalo también por la calle o el teléfono.
    </EmptyResults>
    <DirectoryResultsLoading v-else :busy="pending" label="Buscando residenciales…">
      <ul class="rs-dir__grid cu-list-reset">
        <li v-for="entry in payload.items" :key="entry.id">
          <ResidencialesCard :entry="entry" :editions="payload.editions!" />
        </li>
      </ul>
    </DirectoryResultsLoading>
    <VPagination
      v-if="payload.matched > payload.perPage"
      :model-value="payload.page"
      :length="directoryPageCount(payload.matched, payload.perPage)"
      :total-visible="3"
      class="mt-6"
      @update:model-value="changePage"
    />
  </section>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import type { ResidencialesDirectoryState } from '~/composables/useResidencialesDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  RESIDENCIALES_SORTS,
  RESIDENCIAL_STATUSES,
  type ResidencialesQuery,
  residencialesChips,
  residencialesFilterKeys,
  residencialesNormalizeQuery,
  residencialesQueryParams,
  residencialesQueryWithout,
} from '~/utils/residenciales'

/** El ancla de la lista: los atajos de la página llevan acá. */
const RESULTS_ID = 'lista'
const SORTS = [...RESIDENCIALES_SORTS]

const props = defineProps<{ directory: ResidencialesDirectoryState }>()
// El estado lo arma la página una vez y no cambia de lista: se desarma acá.
const { zone, query, payload, pending, fetchList } = props.directory

const router = useRouter()
const filterKeys = residencialesFilterKeys(zone)
const chips = computed(() => residencialesChips(query.value, payload.value.facets))

const track = useTrack()
const TRACKED = { estado: RESIDENCIAL_STATUSES.map(status => status.id) }
function update(patch: Partial<ResidencialesQuery>) {
  const next = { ...query.value, pagina: 1, ...patch }
  const filtersOf = ({ pagina: _page, orden: _sort, ...filters }: ResidencialesQuery) => filters
  trackFilterChanges(track, 'residenciales', filtersOf(query.value), filtersOf(next), {
    values: TRACKED,
  })
  trackSortChange(
    track,
    'residenciales',
    query.value.orden,
    next.orden,
    SORTS.map(item => item.value)
  )
  router.replace({ query: residencialesQueryParams(next) })
}
const without = (keys: readonly (keyof ResidencialesQuery)[]) =>
  update(residencialesQueryWithout(query.value, keys))
const clear = () => update({ ...residencialesNormalizeQuery(zone, {}), orden: query.value.orden })
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) without(chip.keys)
}
function changePage(pagina: number) {
  update({ pagina })
  scrollToPageTop(RESULTS_ID)
}

// La búsqueda llega a la URL 400 ms después de la última tecla.
const q = ref(query.value.q)
watch(
  () => query.value.q,
  value => {
    if (value !== (q.value ?? '').trim()) q.value = value
  }
)
let timer: ReturnType<typeof setTimeout> | undefined
watch(q, value => {
  clearTimeout(timer)
  timer = setTimeout(() => search(value ?? ''), 400)
})
function search(value: string) {
  clearTimeout(timer)
  const next = residencialesNormalizeQuery(zone, { q: value }).q
  if (next !== query.value.q) update({ q: next })
}
onBeforeUnmount(() => clearTimeout(timer))

// El cajón del celular junta los cambios y navega una sola vez.
const NO_FILTERS = { departamento: '', lugar: '', estado: '' }
const draft = reactive({ ...NO_FILTERS })
const filtersOpen = ref(false)
function openFilters() {
  const { departamento, lugar, estado } = query.value
  Object.assign(draft, { departamento, lugar, estado })
  filtersOpen.value = true
}
function applyDraft() {
  filtersOpen.value = false
  update({ ...draft })
}
const { mdAndUp } = useDisplay()
watch(mdAndUp, wide => {
  if (wide) filtersOpen.value = false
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
    fetchList(residencialesQueryWithout(query.value, keys), signal).then(
      response => response.matched
    ),
})
</script>

<style scoped>
.rs-dir {
  scroll-margin-top: var(--cu-anchor-offset);
}
.rs-dir__search {
  margin-bottom: var(--cu-space-3);
}
/* La fila del escritorio; en el teléfono y la tablet están la barra y el cajón. */
.rs-dir__filters {
  display: none;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr));
  gap: var(--cu-space-3);
  margin-bottom: var(--cu-space-3);
}
@media (min-width: 960px) {
  .rs-dir__filters {
    display: grid;
  }
}
.rs-dir__count {
  margin: var(--cu-space-4) 0 var(--cu-space-3);
}
.rs-dir__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.rs-dir__grid > li {
  min-width: 0;
}
@media (min-width: 600px) {
  .rs-dir__grid {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    gap: var(--cu-space-4);
  }
}
</style>
