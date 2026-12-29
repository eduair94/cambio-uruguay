<!--
  The list of a technology directory (/consolas-uruguay, /monitores-uruguay…) and of its search pages,
  with its filters, order and quick view. The state belongs to the page
  (composables/useTecnologiaDirectory.ts): this draws it and says every change.
-->
<template>
  <!-- `cu-listing`: on a `wide` page the list takes the width of the frame (layouts/default.vue). -->
  <div class="cu-listing">
    <!-- On a phone the filters are a drawer teleported to the body, so it lives OUTSIDE the grid. -->
    <TecnologiaFilters
      v-if="smAndDown"
      v-model:open="filtersOpen"
      :query="query"
      :facets="payload.facets"
      :total="payload.total"
      mobile
      @apply="apply"
    />

    <CarsSidebarLayout>
      <template #filters>
        <TecnologiaFilters
          v-if="!smAndDown"
          :query="query"
          :facets="payload.facets"
          :total="payload.total"
          @apply="apply"
        />
      </template>
      <template #default>
        <DirectoryToolbar
          v-if="smAndDown"
          :sort="query.orden"
          :items="TECNOLOGIA_SORT_ITEMS"
          :active-count="chips.length"
          :open="filtersOpen"
          @open="filtersOpen = true"
          @update:sort="pickSort"
        />
        <DirectoryFilterChips
          :chips="chips"
          @remove="chip => emit('update', tecnologiaQueryWithout(query, chip.keys))"
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 id="tec-resultados" class="cu-block-title results-title">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
            <span class="results-kind">· {{ config.name }}</span>
          </h2>
          <div class="d-flex align-center ga-2 cu-trail">
            <DirectorySearchAlert kind="tech-search" :filters="alertFilters" />
            <DirectorySavedButton
              :count="review.savedCount.value"
              @click="review.savedOpen.value = true"
            />
          </div>
          <VSelect
            v-if="!smAndDown"
            :model-value="query.orden"
            :items="[...TECNOLOGIA_SORT_ITEMS]"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            class="sort-select"
            @update:model-value="pickSort"
          />
        </div>
        <p v-if="query.orden === 'descuento'" class="text-body-2 text-medium-emphasis mb-3">
          Ordenado por descuento: sólo entran los avisos con un precio anterior tachado.
        </p>

        <DirectoryUnavailableNotice :review="review" />
        <DirectoryHiddenNotice
          v-if="payload.items.length"
          :items="review.hidden.items.value"
          @restore="review.hidden.remove"
          @restore-all="review.hidden.clear"
        />
        <EmptyResults
          v-if="!payload.items.length"
          art="computadoras"
          :title="
            chips.length ? 'Ningún aviso con estos filtros' : 'No hay avisos publicados ahora'
          "
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          class="mb-4"
          @remove="removeChip"
          @clear="clear"
        >
          <template v-if="chips.length">
            Sacá un filtro y mirá cuántos aparecen: la memoria, la pantalla y el modelo sólo los
            cumplen los avisos que los dicen en el título.
          </template>
          <template #actions>
            <DirectorySearchAlert kind="tech-search" :filters="alertFilters" when-found />
          </template>
        </EmptyResults>

        <DirectoryResultsLoading v-else :busy="pending" :label="`Buscando ${config.many}…`">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <!-- A hidden advert leaves an empty element: the scroll window counts one per advert. -->
            <template v-for="(item, index) in feed.items" :key="item.listingId">
              <FeedAd :index="index" :feed="feed" />
              <div v-if="review.hidden.has(item.listingId)" class="d-none" aria-hidden="true" />
              <TecnologiaListingCard
                v-else
                :listing="item"
                :eager="index === 0 && feed.atStart"
                quick-view
                @quick-view="review.open(item.listingId)"
              />
            </template>
            <FeedEdge :feed="feed" edge="bottom" />
          </div>
        </DirectoryResultsLoading>

        <FeedControls :feed="feed">
          <template #pagination>
            <VPagination
              v-if="payload.total > payload.perPage"
              :model-value="query.pagina"
              :length="pageCount"
              :total-visible="smAndDown ? 1 : 3"
              class="mt-6"
              @update:model-value="changePage"
            />
          </template>
        </FeedControls>
      </template>
    </CarsSidebarLayout>
    <DirectoryReviewDialogs
      :review="review"
      :model="tecnologiaQuickView"
      :offset="feed.offset"
      :icon="config.icon"
    />
  </div>
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  TECNOLOGIA_ANCHOR,
  TECNOLOGIA_PAGES,
  TECNOLOGIA_SORT_ITEMS,
  tecnologiaFilterChips,
  tecnologiaNormalizeQuery,
  tecnologiaQueryParams,
  tecnologiaQueryWithout,
  type TecnologiaListResponse,
  type TecnologiaQuery,
  type TecnologiaSort,
} from '~/utils/tecnologia'
import { tecnologiaListingMark, tecnologiaQuickView } from '~/utils/tecnologiaQuickView'

const props = defineProps<{
  query: TecnologiaQuery
  payload: TecnologiaListResponse
  /** The answer arrived: without it the page asked for is not corrected. */
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: TecnologiaQuery] }>()

const config = computed(() => TECNOLOGIA_PAGES[props.query.categoria])
/** What an alert saves: the search and which of the six directories it belongs to. */
const alertFilters = computed(() => ({
  categoria: props.query.categoria,
  ...tecnologiaQueryParams(props.query),
}))

const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: TecnologiaQuery) {
  filtersOpen.value = false
  emit('update', next)
}
const pickSort = (value: string) =>
  apply({ ...props.query, orden: value as TecnologiaSort, pagina: 1 })
const chips = computed(() => tecnologiaFilterChips(props.query, props.payload.facets))
const clear = () =>
  apply(tecnologiaNormalizeQuery({ orden: props.query.orden }, props.query.categoria))

const pageCount = computed(() => directoryPageCount(props.payload.total, props.payload.perPage))
// Past the end (an old link, ?pagina=99999) it goes to the last page there is.
usePageWithinResults({
  page: () => props.query.pagina,
  total: () => (props.loaded && !props.pending ? props.payload.total : null),
  perPage: () => props.payload.perPage,
  param: 'pagina',
})
function changePage(page: number) {
  apply({ ...props.query, pagina: page })
  scrollToPageTop(TECNOLOGIA_ANCHOR)
}
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<TecnologiaListResponse['items'][number]>({
  id: `tecnologia-${props.query.categoria}`,
  itemKey: item => item.listingId,
  list: resultsList,
  items: () => props.payload.items,
  page: () => props.query.pagina,
  pageCount: () => pageCount.value,
  perPage: () => props.payload.perPage,
  resetKey: () => tecnologiaSearchKey(props.query),
  fetchPage: (page, signal) =>
    tecnologiaLoad({ ...props.query, pagina: page }, signal).then(response => response.items),
  enabled: () => props.payload.items.length > 0,
  goToPage: changePage,
  anchorId: TECNOLOGIA_ANCHOR,
})

// Quick view with previous, next, hide and save (docs/app/MODO_REPASO.md).
const review = useDirectoryReview<TecnologiaListResponse['items'][number]>({
  feed: `tecnologia-${props.query.categoria}`,
  all: () => feed.items,
  total: () => props.payload.total,
  keyOf: listing => listing.listingId,
  snapshot: tecnologiaListingMark,
  cardAttribute: 'data-listing-id',
  resetOn: () => tecnologiaSearchKey(props.query),
})

const relaxSuggestions = useRelaxCounts({
  active: () => props.loaded && !props.payload.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    tecnologiaLoad(tecnologiaQueryWithout(props.query, keys), signal).then(
      response => response.total
    ),
})
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(tecnologiaQueryWithout(props.query, chip.keys))
}
</script>

<style scoped>
.results-title {
  margin: 0;
  /* The site bar is fixed: without this it covers the heading. */
  scroll-margin-top: 84px;
}
.results-kind {
  font-size: 1rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sort-select {
  max-width: 260px;
}
@media (max-width: 599px) {
  /* The H1 already says it. */
  .results-kind {
    display: none;
  }
}
</style>
