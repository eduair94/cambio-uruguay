<!--
  La lista de contenedores con sus filtros, su orden y su vista rápida. La usan
  /casas-contenedor-uruguay y /contenedores-uruguay, cada una con su ámbito: el estado es de la página
  (composables/useContenedoresDirectory.ts), acá se dibuja y se avisa cada cambio.
-->
<template>
  <!-- `cu-listing`: en una página `wide` la lista toma el ancho del marco (layouts/default.vue). -->
  <div class="cu-listing">
    <!-- El cajón del celular va fuera de la grilla: se teletransporta al body. -->
    <ContenedoresFilters
      v-if="smAndDown"
      v-model:open="filtersOpen"
      :scope="scope"
      :query="query"
      :facets="payload.facets"
      :total="payload.total"
      mobile
      @apply="apply"
    />
    <CarsSidebarLayout>
      <template #filters>
        <ContenedoresFilters
          v-if="!smAndDown"
          :scope="scope"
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
          :items="sortItems"
          :active-count="chips.length"
          :open="filtersOpen"
          @open="filtersOpen = true"
          @update:sort="sortBy"
        />
        <DirectoryFilterChips
          :chips="chips"
          @remove="chip => removeChip(chip.key)"
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 :id="ANCHOR" class="cu-block-title my-0 results-title" data-testid="contenedor-count">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          </h2>
          <!-- Lo guardado desde la vista rápida (docs/app/MODO_REPASO.md). -->
          <div class="d-flex align-center ga-2 cu-trail">
            <DirectorySearchAlert kind="container-search" :filters="alertFilters" />
            <DirectorySavedButton
              :count="review.savedCount.value"
              @click="review.savedOpen.value = true"
            />
          </div>
          <VSelect
            v-if="!smAndDown"
            :model-value="query.orden"
            :items="sortItems"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            max-width="260"
            @update:model-value="sortBy"
          />
        </div>
        <p v-if="sortNote" class="text-body-2 text-medium-emphasis mt-0 mb-3">{{ sortNote }}</p>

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
          :title="chips.length ? 'Ningún aviso con estos filtros' : 'No hay avisos ahora'"
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          @remove="removeChip"
          @clear="clear"
        >
          <template v-if="chips.length">
            Sacá un filtro y mirá cuántos aparecen: el tamaño, los dormitorios y lo que incluye sólo
            los cumplen los avisos que lo dicen.
          </template>
          <template #actions>
            <DirectorySearchAlert kind="container-search" :filters="alertFilters" when-found />
          </template>
        </EmptyResults>
        <DirectoryResultsLoading v-else :busy="pending" label="Buscando avisos…">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
            <template v-for="(item, index) in feed.items" :key="item.listingId">
              <FeedAd :index="index" :feed="feed" />
              <div v-if="review.hidden.has(item.listingId)" class="d-none" aria-hidden="true" />
              <ContenedoresListingCard
                v-else
                :listing="item"
                :eager="index === 0 && feed.atStart"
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
      :model="contenedorQuickView"
      :offset="feed.offset"
      icon="mdi-truck-cargo-container"
    />
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import {
  CONTENEDOR_ANCHOR as ANCHOR,
  CONTENEDOR_SORT_ITEMS,
  type ContenedorListing,
  type ContenedorQuery,
  type ContenedorQueryKey,
  type ContenedorResponse,
  type ContenedorScope,
  type ContenedorSort,
  contenedorChips,
  contenedorNormalize,
  contenedorParams,
  contenedorWithout,
} from '~/utils/contenedores'
import { contenedorListingMark, contenedorQuickView } from '~/utils/contenedoresQuickView'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{
  scope: ContenedorScope
  query: ContenedorQuery
  payload: ContenedorResponse
  /** La respuesta llegó: sin ella no se corrige la página pedida ni se cuentan los filtros. */
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: ContenedorQuery] }>()

const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: ContenedorQuery) {
  filtersOpen.value = false
  emit('update', next)
}

const load = contenedorLoader(props.scope)
const sortItems = [...CONTENEDOR_SORT_ITEMS]
const sortBy = (orden: string) =>
  apply({ ...props.query, orden: orden as ContenedorSort, pagina: 1 })
/** Con ventas y alquileres en la misma lista, el orden necesita una explicación. */
const sortNote = computed(() => {
  if (props.query.orden === 'm2')
    return 'Precio por m² de lo que se vende, sin los avisos que incluyen o parecen incluir un terreno. Con «≈», la superficie es la de la caja: el aviso no la dice.'
  return props.payload.facets.op.length > 1 && !props.query.op && props.query.orden !== 'recientes'
    ? 'Primero lo que se vende y después lo que se alquila, que lleva el precio por mes.'
    : ''
})

const chips = computed(() => contenedorChips(props.query))
/** Las casas y los contenedores son dos páginas: la alerta guarda cuál. */
const alertFilters = computed(() => ({ ...contenedorParams(props.query), ambito: props.scope }))
const clear = () => apply(contenedorNormalize({ orden: props.query.orden }))
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(contenedorWithout(props.query, chip.keys))
}
const relaxSuggestions = useRelaxCounts({
  active: () => props.loaded && !props.payload.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(contenedorWithout(props.query, keys as ContenedorQueryKey[]), signal).then(
      response => response.total
    ),
})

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
  scrollToPageTop(ANCHOR)
}
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<ContenedorListing>({
  id: `contenedores-${props.scope}`,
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
  anchorId: ANCHOR,
})

/** Los guardados y los ocultos de cada página son listas aparte (utils/listingWatch.ts). */
const FEEDS = { casas: 'casas-contenedor', contenedores: 'contenedores' } as const
const review = useDirectoryReview<ContenedorListing>({
  feed: FEEDS[props.scope],
  all: () => feed.items,
  total: () => props.payload.total,
  keyOf: listing => listing.listingId,
  snapshot: contenedorListingMark,
  cardAttribute: 'data-listing-id',
  resetOn: () => load.key(props.query),
})
</script>

<style scoped>
.results-title {
  /* La barra del sitio es fixed: sin este margen el encabezado de la lista queda tapado. */
  scroll-margin-top: 84px;
}
</style>
