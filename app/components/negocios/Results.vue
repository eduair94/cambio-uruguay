<!--
  La lista de un rubro de /negocios-uruguay: las tarjetas, el scroll infinito y la vista rápida que las recorre
  (docs/app/MODO_REPASO.md). La búsqueda y sus filtros son de `NegociosDirectory`.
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
    <DirectoryResultsLoading :busy="pending" :label="`Buscando ${nounPlural}…`">
      <div ref="resultsList" class="cu-listing-grid cu-listing-grid--homes">
        <FeedEdge :feed="feed" edge="top" />
        <!-- Uno oculto deja un elemento vacío: la ventana del scroll cuenta uno por negocio. -->
        <template v-for="(item, index) in feed.items" :key="item.id">
          <div v-if="review.hidden.has(item.id)" class="d-none" aria-hidden="true" />
          <NegociosCard
            v-else
            :rubro="rubro"
            :entry="item"
            :eager="index < 2 && feed.atStart"
            quick-view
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
    <DirectoryReviewDialogs
      :review="review"
      :model="item => negocioQuickView(rubro, item)"
      :offset="feed.offset"
      :item-to="key => negocioPath(rubro, key)"
      :icon="rubro.icon"
      :alert-host="false"
    >
      <template #actions="{ item }">
        <!-- En el celular, del alto de «Ver ficha». -->
        <NegociosContactButton
          :key="item.id"
          :rubro="rubro"
          :entry="item"
          :min-height="phone ? 48 : undefined"
        />
      </template>
    </DirectoryReviewDialogs>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import type { NegociosDirectoryState } from '~/composables/useNegociosDirectory'
import {
  type NegocioCard,
  negocioPath,
  negociosFeed,
  negociosNormalizeQuery,
  negociosQueryParams,
} from '~/utils/negocios'
import { negocioListingMark, negocioQuickView } from '~/utils/negociosQuickView'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{
  directory: NegociosDirectoryState
  /** El `id` del comienzo de la lista. */
  anchor: string
  goToPage: (page: number) => void
  nounPlural: string
}>()
const { rubro, zone, query, payload, pending, fetchList } = props.directory
const { smAndDown: phone } = useDisplay()

const pageCount = computed(() => directoryPageCount(payload.value.matched, payload.value.perPage))
/** La búsqueda sin su página ni su vista: otra es otra lista. */
const searchKey = computed(() => {
  const { pagina: _page, vista: _view, ...search } = negociosQueryParams(query.value)
  return JSON.stringify(search)
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<NegocioCard>({
  id: `${negociosFeed(rubro)}${zone ? `-${zone.slug}` : ''}`,
  itemKey: ({ id }) => id,
  list: resultsList,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => searchKey.value,
  fetchPage: (pagina, signal) =>
    fetchList(
      negociosNormalizeQuery(rubro, zone, { ...negociosQueryParams(query.value), pagina }),
      signal
    ).then(({ items }) => items),
  enabled: () => payload.value.items.length > 0,
  goToPage: page => props.goToPage(page),
  anchorId: props.anchor,
})
const review = useDirectoryReview<NegocioCard>({
  feed: negociosFeed(rubro),
  all: () => feed.items,
  total: () => payload.value.matched,
  keyOf: ({ id }) => id,
  snapshot: entry => negocioListingMark(rubro, entry),
  cardAttribute: 'data-negocio',
  resetOn: searchKey,
  offset: () => feed.offset,
})
</script>
