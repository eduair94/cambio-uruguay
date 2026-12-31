<!--
  La lista de /donde-abrir-un-restaurante-uruguay: las tarjetas, el scroll infinito y la vista rápida que las recorre
  (docs/app/MODO_REPASO.md). La búsqueda y sus filtros son de `NegocioLocalesDirectory`.
-->
<template>
  <div>
    <DirectorySavedButton
      :count="review.savedCount.value"
      class="mb-3"
      @click="review.savedOpen.value = true"
    />
    <DirectoryHiddenNotice
      :items="review.hidden.items.value"
      @restore="review.hidden.remove"
      @restore-all="review.hidden.clear"
    />
    <DirectoryResultsLoading :busy="pending" label="Buscando locales…">
      <div ref="resultsList" class="cu-listing-grid cu-listing-grid--homes">
        <FeedEdge :feed="feed" edge="top" />
        <!-- Uno oculto deja un elemento vacío: la ventana del scroll cuenta uno por local. -->
        <template v-for="(item, index) in feed.items" :key="item.id">
          <div v-if="review.hidden.has(item.id)" class="d-none" aria-hidden="true" />
          <NegocioLocalesCard
            v-else
            :premise="item"
            :eager="index < 2 && feed.atStart"
            @quick-view="review.open(item.id)"
          />
        </template>
        <FeedEdge :feed="feed" edge="bottom" />
      </div>
    </DirectoryResultsLoading>
    <FeedControls :feed="feed">
      <template #pagination>
        <VPagination
          v-if="pageCount > 1"
          :model-value="payload.page"
          :length="pageCount"
          :total-visible="3"
          class="mt-6"
          @update:model-value="goToPage"
        />
      </template>
    </FeedControls>
    <NegocioLocalesQuickView :review="review" :offset="feed.offset" />
  </div>
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import type { PremisesDirectoryState } from '~/composables/usePremisesDirectory'
import { type PremiseCard, premisesQueryParams } from '~/utils/negocioLocales'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{
  directory: PremisesDirectoryState
  /** El `id` del comienzo de la lista. */
  anchor: string
  goToPage: (page: number) => void
}>()
const { query, payload, pending, fetchList } = props.directory

const pageCount = computed(() => directoryPageCount(payload.value.matched, payload.value.perPage))
/** La búsqueda sin su página ni su vista: otra es otra lista. */
const searchKey = computed(() => {
  const { pagina: _page, vista: _view, ...search } = premisesQueryParams(query.value)
  return JSON.stringify(search)
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<PremiseCard>({
  id: 'locales-comida',
  itemKey: ({ id }) => id,
  list: resultsList,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => searchKey.value,
  fetchPage: (pagina, signal) =>
    fetchList({ ...query.value, pagina }, signal).then(({ items }) => items),
  enabled: () => payload.value.items.length > 0,
  goToPage: page => props.goToPage(page),
  anchorId: props.anchor,
})
const review = usePremisesReview({
  all: () => feed.items,
  total: () => payload.value.matched,
  resetOn: searchKey,
  offset: () => feed.offset,
})
</script>
