<!--
  La lista de cortadoras con sus filtros, su orden y su vista rápida. La usan /cortadoras-de-cesped-uruguay
  y su página de lo que ya no se ofrece (composables/useClosedMode.ts): el estado es de la página
  (composables/useCortacespedDirectory.ts), acá se dibuja y se avisa cada cambio.
-->
<template>
  <!-- `cu-listing`: en una página `wide` la lista toma el ancho del marco (layouts/default.vue). -->
  <div class="cu-listing">
    <!-- En el celular los filtros son un cajón que se teletransporta al body, así que vive FUERA de
       la grilla (la misma trampa que autos). Nunca hay dos: o el cajón, o la columna. -->
    <CortacespedFilters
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
        <CortacespedFilters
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
          :sort="sort.value.value"
          :items="sort.items.value"
          :active-count="chips.length"
          :open="filtersOpen"
          @open="filtersOpen = true"
          @update:sort="sort.pick"
        />
        <DirectoryFilterChips
          :chips="chips"
          @remove="chip => emit('update', cortacespedQueryWithout(query, chip.keys))"
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 id="cc-resultados" class="cu-block-title results-title">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
            <span class="results-kind">· {{ cortacespedListLabel(query) }}</span>
          </h2>
          <!-- Lo guardado desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
          <div class="d-flex align-center ga-2 cu-trail">
            <DirectorySearchAlert
              v-if="!closed"
              kind="mower-search"
              :filters="cortacespedQueryParams(query)"
            />
            <DirectorySavedButton
              :count="review.savedCount.value"
              @click="review.savedOpen.value = true"
            />
          </div>
          <VSelect
            v-if="!smAndDown"
            :model-value="sort.value.value"
            :items="[...sort.items.value]"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            class="sort-select"
            @update:model-value="sort.pick"
          />
        </div>
        <DirectoryUsdFilterNote
          ><template v-if="sortNote">{{ sortNote }}</template></DirectoryUsdFilterNote
        >

        <DirectoryUnavailableNotice :review="review" />
        <DirectoryHiddenNotice
          v-if="payload.items.length"
          :items="review.hidden.items.value"
          @restore="review.hidden.remove"
          @restore-all="review.hidden.clear"
        />
        <EmptyResults
          v-if="!payload.items.length"
          art="casa"
          :title="
            filterCount ? 'Ninguna máquina con estos filtros' : 'No hay cortadoras publicadas ahora'
          "
          :suggestions="relaxSuggestions"
          :clearable="filterCount > 1"
          noun="aviso"
          noun-plural="avisos"
          class="mb-4"
          @remove="removeChip"
          @clear="clear"
        >
          <template v-if="chips.length">
            Sacá un filtro y mirá cuántas aparecen: el ancho de corte y la potencia sólo los cumplen
            los avisos que los declaran.
          </template>
          <template v-if="!closed" #actions>
            <DirectorySearchAlert
              kind="mower-search"
              :filters="cortacespedQueryParams(query)"
              when-found
            />
          </template>
        </EmptyResults>

        <DirectoryResultsLoading v-else :busy="pending" label="Buscando cortadoras…">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
            <template v-for="(item, index) in feed.items" :key="item.listingId">
              <FeedAd :index="index" :feed="feed" />
              <div v-if="review.hidden.has(item.listingId)" class="d-none" aria-hidden="true" />
              <CortacespedListingCard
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
      :model="cortacespedQuickView"
      :offset="feed.offset"
      icon="mdi-mower"
    />
  </div>
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  CORTACESPED_ANCHOR,
  CORTACESPED_SORT_ITEMS,
  cortacespedFilterChips,
  cortacespedListLabel,
  cortacespedNormalizeQuery,
  cortacespedQueryParams,
  cortacespedQueryWithout,
  type CortacespedListResponse,
  type CortacespedQuery,
  type CortacespedSort,
} from '~/utils/cortacesped'
import { cortacespedListingMark, cortacespedQuickView } from '~/utils/cortacespedQuickView'

const props = defineProps<{
  query: CortacespedQuery
  payload: CortacespedListResponse
  /** La respuesta llegó: sin ella no se corrige la página pedida ni se cuentan los filtros. */
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: CortacespedQuery] }>()

const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: CortacespedQuery) {
  filtersOpen.value = false
  emit('update', next)
}

const closed = useClosed()
const load = cortacespedLoader(closed)
const sort = useClosedSort({
  items: () => CORTACESPED_SORT_ITEMS,
  value: () => props.query.orden,
  pick: value => apply({ ...props.query, orden: value as CortacespedSort, pagina: 1 }),
})
const chips = computed(() => cortacespedFilterChips(props.query, props.payload.facets))
const filterCount = computed(() => chips.value.length + (closed?.chips.value.length ?? 0))
function clear() {
  closed?.clear()
  apply(cortacespedNormalizeQuery({ orden: props.query.orden }))
}

const pageCount = computed(() => directoryPageCount(props.payload.total, props.payload.perPage))
// Pasado el final (un enlace viejo, ?pagina=99999) va a la última página que existe.
usePageWithinResults({
  page: () => props.query.pagina,
  total: () => (props.loaded && !props.pending ? props.payload.total : null),
  perPage: () => props.payload.perPage,
  param: 'pagina',
})
function changePage(page: number) {
  apply({ ...props.query, pagina: page })
  scrollToPageTop(CORTACESPED_ANCHOR)
}
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<CortacespedListResponse['items'][number]>({
  id: closed ? 'cortacesped-cerrados' : 'cortacesped',
  itemKey: item => item.listingId,
  list: resultsList,
  items: () => props.payload.items,
  page: () => props.query.pagina,
  pageCount: () => pageCount.value,
  perPage: () => props.payload.perPage,
  resetKey: () => load.key(props.query),
  fetchPage: (page, signal) =>
    load({ ...props.query, pagina: page }, signal).then(response => response.items),
  enabled: () => props.payload.items.length > 0,
  goToPage: changePage,
  anchorId: CORTACESPED_ANCHOR,
})

/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre la máquina sin salir de la
 * lista, con anterior y siguiente, Ocultar y Guardar. No hay ficha propia: los guardados llevan al
 * aviso original.
 */
const review = useDirectoryReview<CortacespedListResponse['items'][number]>({
  feed: 'cortadoras',
  all: () => feed.items,
  total: () => props.payload.total,
  keyOf: listing => listing.listingId,
  snapshot: cortacespedListingMark,
  cardAttribute: 'data-listing-id',
  resetOn: () => load.key(props.query),
})

const relaxSuggestions = useRelaxCounts({
  active: () => props.loaded && !props.payload.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(cortacespedQueryWithout(props.query, keys), signal).then(response => response.total),
})
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(cortacespedQueryWithout(props.query, chip.keys))
}

const SORT_NOTES: Partial<Record<CortacespedSort, string>> = {
  corte: 'Ordenado por ancho de corte: sólo entran los avisos que lo declaran.',
  potencia: 'Ordenado por potencia: sólo entran los avisos que la declaran.',
  descuento: 'Ordenado por descuento: sólo entran los avisos con un precio anterior tachado.',
}
const sortNote = computed(() => SORT_NOTES[sort.value.value as CortacespedSort] ?? '')
</script>

<style scoped>
.results-title {
  margin: 0;
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista queda tapado. */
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
  /* El H1, los botones y los filtros puestos ya lo dicen. */
  .results-kind {
    display: none;
  }
}
</style>
