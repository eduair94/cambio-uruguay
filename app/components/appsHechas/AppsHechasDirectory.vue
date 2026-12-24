<!--
La lista navegable de /apps-hechas-en-uruguay y de /juegos-hechos-en-uruguay: búsqueda, filtros,
orden, la página pedida a la API y el resto al bajar. El estado vive en la URL (un enlace compartido
llega filtrado) y lo lee `useAppsHechasDirectory`. Al pie, el índice de la A a la Z enlaza todas las
fichas desde el HTML del servidor: la paginación son botones y un buscador no los toca.
-->
<template>
  <section :id="RESULTS_ID" class="ah-dir" :aria-labelledby="`${RESULTS_ID}-title`">
    <VTextField
      v-model="q"
      label="Buscar"
      :placeholder="words.placeholder"
      prepend-inner-icon="mdi-magnify"
      variant="outlined"
      density="comfortable"
      clearable
      persistent-placeholder
      hide-details
      maxlength="60"
      class="ah-dir__search"
      @click:clear="search('')"
    />

    <DirectoryFilterPanel
      v-model:open="filtersOpen"
      mobile
      :total="payload.matched"
      :noun="words.one"
      :noun-plural="words.many"
      @apply="applyDraft"
      @clear="Object.assign(draft, NO_FILTERS)"
    >
      <AppsHechasFilterFields
        :scope="scope"
        :filters="draft"
        :facets="payload.facets"
        @update="patch => Object.assign(draft, patch)"
      />
    </DirectoryFilterPanel>
    <DirectoryToolbar
      phone-only
      :sort="query.orden"
      :items="sortItems"
      :active-count="chips.length"
      :open="filtersOpen"
      @open="openFilters"
      @update:sort="orden => update({ orden })"
    />
    <div class="ah-dir__filters">
      <AppsHechasFilterFields
        :scope="scope"
        :filters="query"
        :facets="payload.facets"
        @update="update"
      />
      <VSelect
        :model-value="query.orden"
        :items="sortItems"
        label="Orden"
        variant="outlined"
        density="comfortable"
        hide-details
        @update:model-value="orden => update({ orden })"
      />
    </div>

    <DirectoryFilterChips :chips="chips" @remove="chip => without(chip.keys)" @clear="clear" />

    <h2 :id="`${RESULTS_ID}-title`" class="cu-block-title ah-dir__count" aria-live="polite">
      {{ payload.matched.toLocaleString('es-UY') }}
      {{ payload.matched === 1 ? words.one : words.many }}
    </h2>

    <VAlert v-if="payload.unavailable" type="warning" variant="tonal">
      No pudimos cargar la lista en este momento. Probá de nuevo en unos minutos.
    </VAlert>
    <EmptyResults
      v-else-if="!payload.items.length"
      :title="words.empty"
      :suggestions="relaxSuggestions"
      :clearable="chips.length > 1"
      :noun="words.one"
      :noun-plural="words.many"
      @remove="removeChip"
      @clear="clear"
    />
    <DirectoryResultsLoading v-else :busy="pending" :label="words.loading">
      <ul ref="list" class="ah-dir__grid cu-list-reset">
        <FeedEdge :feed="feed" edge="top" tag="li" />
        <li v-for="(app, index) in feed.items" :key="app.id">
          <AppsHechasCard :app="app" :eager="index === 0 && feed.atStart" />
        </li>
        <FeedEdge :feed="feed" edge="bottom" tag="li" />
      </ul>
    </DirectoryResultsLoading>
    <FeedControls :feed="feed">
      <template #pagination>
        <VPagination
          v-if="payload.matched > payload.perPage"
          :model-value="query.pagina"
          :length="pageCount"
          :total-visible="3"
          class="mt-6"
          @update:model-value="changePage"
        />
      </template>
    </FeedControls>

    <CollapsibleSection
      v-if="payload.summary.index.length"
      :title="words.index"
      icon="mdi-format-list-bulleted"
      class="ah-dir__index"
    >
      <ul class="ah-dir__names cu-list-reset cu-links" translate="no">
        <li v-for="app in payload.summary.index" :key="app.id">
          <NuxtLink :to="localePath(`${HECHAS_EN_UY_PATH}/${app.id}`)">{{ app.name }}</NuxtLink>
        </li>
      </ul>
    </CollapsibleSection>
  </section>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import type { AppsHechasDirectoryState } from '~/composables/useAppsHechasDirectory'
import {
  APPS_HECHAS_FILTERS,
  APPS_HECHAS_SORTS,
  type AppsHechasCard,
  type AppsHechasFilters,
  type AppsHechasQuery,
  type AppsHechasResponse,
  appsHechasChips,
  appsHechasNormalizeQuery,
  appsHechasPageCount,
  appsHechasQueryParams,
  appsHechasQueryWithout,
} from '~/utils/appsHechasDirectory'
import { HECHAS_EN_UY_PATH } from '~/utils/appsHechasEnUruguay'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'

/** El ancla de la lista: los atajos de la página llevan acá. */
const RESULTS_ID = 'lista'

const WORDS = {
  apps: {
    one: 'app',
    many: 'apps',
    placeholder: 'Ómnibus, gastos, cine…',
    empty: 'Ninguna app con estos filtros',
    loading: 'Buscando apps…',
    index: 'Todas las apps, de la A a la Z',
  },
  juegos: {
    one: 'juego',
    many: 'juegos',
    placeholder: 'Truco, fútbol, un estudio…',
    empty: 'Ningún juego con estos filtros',
    loading: 'Buscando juegos…',
    index: 'Todos los juegos, de la A a la Z',
  },
} as const

const props = defineProps<{ directory: AppsHechasDirectoryState }>()
// El estado lo arma la página una vez y no cambia de lista: se desarma acá.
const { scope, query, payload, pending } = props.directory

const localePath = useLocalePath()
const router = useRouter()
const words = WORDS[scope]
const sortItems = [...APPS_HECHAS_SORTS[scope]]
const chips = computed(() => appsHechasChips(scope, query.value))
const pageCount = computed(() => appsHechasPageCount(payload.value))

const paramsOf = (next: AppsHechasQuery) => appsHechasQueryParams(scope, next)
const request = (next: AppsHechasQuery, signal?: AbortSignal) =>
  $fetch<AppsHechasResponse>('/api/apps-hechas', {
    query: { coleccion: scope, ...paramsOf(next) },
    signal,
  })

const track = useTrack()
const trackedValues = Object.fromEntries(
  APPS_HECHAS_FILTERS[scope].map(({ key, options }) => [key, options.map(option => option.id)])
)
function update(patch: Partial<AppsHechasQuery>) {
  const next = { ...query.value, pagina: 1, ...patch }
  const filtersOf = ({ pagina: _page, orden: _sort, ...filters }: AppsHechasQuery) => filters
  trackFilterChanges(track, scope, filtersOf(query.value), filtersOf(next), {
    values: trackedValues,
  })
  trackSortChange(
    track,
    scope,
    query.value.orden,
    next.orden,
    sortItems.map(item => item.value)
  )
  router.replace({ query: paramsOf(next) })
}
const without = (keys: readonly (keyof AppsHechasQuery)[]) =>
  update(appsHechasQueryWithout(query.value, keys))
const clear = () => update({ ...appsHechasNormalizeQuery(scope, {}), orden: query.value.orden })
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
  const next = appsHechasNormalizeQuery(scope, { q: value }).q
  if (next !== query.value.q) update({ q: next })
}
onBeforeUnmount(() => clearTimeout(timer))

// El cajón del celular junta los cambios y navega una sola vez.
const NO_FILTERS: AppsHechasFilters = { tema: '', plataforma: '', precio: '', estado: '' }
const draft = reactive<AppsHechasFilters>({ ...NO_FILTERS })
const filtersOpen = ref(false)
function openFilters() {
  const { tema, plataforma, precio, estado } = query.value
  Object.assign(draft, { tema, plataforma, precio, estado })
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
const list = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<AppsHechasCard>({
  id: scope === 'juegos' ? 'juegos-hechos' : 'apps-hechas',
  itemKey: app => app.id,
  list,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => JSON.stringify(paramsOf({ ...query.value, pagina: 1 })),
  fetchPage: (pagina, signal) =>
    request({ ...query.value, pagina }, signal).then(response => response.items),
  enabled: () => payload.value.items.length > 0,
  goToPage: changePage,
  anchorId: RESULTS_ID,
})
const relaxSuggestions = useRelaxCounts({
  active: () => !payload.value.unavailable && !pending.value && !payload.value.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    request(appsHechasQueryWithout(query.value, keys), signal).then(response => response.matched),
})
</script>

<style scoped>
.ah-dir {
  scroll-margin-top: var(--cu-anchor-offset);
}
.ah-dir__search {
  margin-bottom: var(--cu-space-3);
}
/* La fila del escritorio; en el teléfono y la tablet están la barra y el cajón. */
.ah-dir__filters {
  display: none;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr));
  gap: var(--cu-space-3);
  margin-bottom: var(--cu-space-3);
}
@media (min-width: 960px) {
  .ah-dir__filters {
    display: grid;
  }
}
.ah-dir__count {
  margin: var(--cu-space-4) 0 var(--cu-space-3);
}
.ah-dir__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.ah-dir__grid > li {
  min-width: 0;
}
@media (min-width: 600px) {
  .ah-dir__grid {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 264px), 1fr));
    gap: var(--cu-space-4);
  }
}
.ah-dir__index {
  margin-top: var(--cu-space-5);
}
.ah-dir__names {
  columns: 220px;
  column-gap: var(--cu-space-5);
}
.ah-dir__names li {
  padding-block: var(--cu-space-2);
  break-inside: avoid;
  line-height: 1.5;
}
</style>
