<!--
  La lista de depósitos y galpones con sus filtros, su orden y su vista rápida. La usan las páginas de
  alquiler y de venta, cada una con su operación: el estado es de la página
  (composables/useDepositosDirectory.ts), acá se dibuja y se avisa cada cambio.
-->
<template>
  <!-- `cu-listing`: en una página `wide` la lista toma el ancho del marco (layouts/default.vue). -->
  <div class="cu-listing">
    <!-- El cajón del celular va fuera de la grilla: se teletransporta al body. -->
    <DepositosFilters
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
        <DepositosFilters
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
          <h2 :id="ANCHOR" class="cu-block-title my-0 results-title" data-testid="deposito-count">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          </h2>
          <!-- Lo guardado desde la vista rápida (docs/app/MODO_REPASO.md). -->
          <DirectorySavedButton
            :count="review.savedCount.value"
            class="cu-trail"
            @click="review.savedOpen.value = true"
          />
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
          art="busqueda"
          :title="chips.length ? 'Ningún aviso con estos filtros' : 'No hay avisos ahora'"
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          @remove="removeChip"
          @clear="clear"
        >
          <template v-if="chips.length">
            Sacá un filtro y mirá cuántos aparecen: la altura, los servicios y la seguridad sólo los
            cumplen los avisos que los dicen.
          </template>
        </EmptyResults>
        <DirectoryResultsLoading v-else :busy="pending" label="Buscando avisos…">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
            <template v-for="(item, index) in feed.items" :key="item.listingId">
              <FeedAd :index="index" :feed="feed" />
              <div v-if="review.hidden.has(item.listingId)" class="d-none" aria-hidden="true" />
              <DepositosListingCard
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
      :model="depositoQuickView"
      :offset="feed.offset"
      :icon="DEPOSITO_ICON"
    />
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import {
  DEPOSITO_ANCHOR as ANCHOR,
  DEPOSITO_ICON,
  DEPOSITO_SORT_ITEMS,
  type DepositoListing,
  type DepositoQuery,
  type DepositoQueryKey,
  type DepositoResponse,
  type DepositoOp,
  type DepositoSort,
  depositoChips,
  depositoNormalize,
  depositoWithout,
} from '~/utils/depositos'
import { depositoListingMark, depositoQuickView } from '~/utils/depositosQuickView'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{
  op: DepositoOp
  query: DepositoQuery
  payload: DepositoResponse
  /** La respuesta llegó: sin ella no se corrige la página pedida ni se cuentan los filtros. */
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: DepositoQuery] }>()

const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: DepositoQuery) {
  filtersOpen.value = false
  emit('update', next)
}

const load = depositoLoader(props.op)
const sortItems = [...DEPOSITO_SORT_ITEMS]
const sortBy = (orden: string) => apply({ ...props.query, orden: orden as DepositoSort, pagina: 1 })
/** Lo que no tiene el dato por el que se ordena va al final: se dice, para que no parezca un error. */
const sortNote = computed(
  () =>
    ({
      precio_asc: 'Los avisos sin precio publicado van al final.',
      precio_desc: 'Los avisos sin precio publicado van al final.',
      m2_asc: 'Los avisos sin precio o sin superficie van al final.',
      grande: 'Los avisos que no dicen la superficie van al final.',
      recientes: '',
    })[props.query.orden]
)

const chips = computed(() => depositoChips(props.query))
const clear = () => apply(depositoNormalize({ orden: props.query.orden }))
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(depositoWithout(props.query, chip.keys))
}
const relaxSuggestions = useRelaxCounts({
  active: () => props.loaded && !props.payload.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(depositoWithout(props.query, keys as DepositoQueryKey[]), signal).then(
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
const feed = useInfiniteFeed<DepositoListing>({
  id: `depositos-${props.op}`,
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

/** Los guardados y los ocultos de cada página son listas aparte. */
const review = useDirectoryReview<DepositoListing>({
  feed: `depositos-${props.op}`,
  all: () => feed.items,
  total: () => props.payload.total,
  keyOf: listing => listing.listingId,
  snapshot: depositoListingMark,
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
