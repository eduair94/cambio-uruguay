<!--
  La lista de motos con sus filtros, su orden y su vista rápida. La usan /motos-usadas-uruguay y su
  página de las que ya no se ofrecen (composables/useClosedMode.ts): el estado es de la página
  (composables/useMotosDirectory.ts), acá se dibuja y se avisa cada cambio.
-->
<template>
  <!-- Varias raíces a propósito, como en autos: cada bloque queda como hijo directo del <VContainer> de
       la página, que es donde el layout decide el ancho (DESIGN.md, «The Directory Frame Rule»). -->
  <div v-if="!closed" class="d-flex flex-wrap ga-2 mb-4">
    <MotosCompareLink />
    <!-- Las motos guardadas desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
    <DirectorySavedButton :count="review.savedCount.value" @click="review.savedOpen.value = true" />
  </div>

  <!-- Por qué no hay lista: lo dice la página. -->
  <slot name="status" />

  <!--
    En el celular los filtros son un cajón que se teletransporta al body, así que vive FUERA de la
    grilla (la misma trampa que autos: adentro de la celda, Vue moría en `shouldUpdateComponent`).
    Nunca hay dos: o está el cajón, o está la columna.
  -->
  <MotosFilters
    v-if="payload.status === 'ok' && smAndDown"
    v-model:open="filtersOpen"
    :query="query"
    :facets="payload.facets"
    :total="payload.total"
    mobile
    @apply="apply"
  />

  <CarsSidebarLayout v-if="payload.status === 'ok'">
    <template #filters>
      <MotosFilters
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
        assistant="motos"
        :assistant-filters="chips.map(chip => chip.label)"
        @open="filtersOpen = true"
        @update:sort="sort.pick"
      />
      <DirectoryFilterChips
        :chips="chips"
        @remove="chip => apply(motoQueryWithout(query, chip.keys))"
        @clear="clear"
      />
      <!-- Sin filtros puestos: volver a una búsqueda reciente. Arriba del contador (comp aprobado). -->
      <DirectoryRecentSearches
        v-if="!closed && !chips.length"
        :searches="recent"
        noun="aviso"
        noun-plural="avisos"
        @select="params => apply(motoNormalizeQuery(params))"
      />
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
        <h2
          id="motos-resultados"
          class="cu-block-title results-title motos-anchor"
          aria-live="polite"
        >
          <template v-if="searching">Buscando avisos…</template>
          <template v-else>
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          </template>
        </h2>
        <div class="results-actions">
          <DirectorySavedButton
            v-if="closed"
            :count="review.savedCount.value"
            @click="review.savedOpen.value = true"
          />
          <RentalAlertButton
            v-else
            kind="moto-search"
            :filters="motoQueryParams(query)"
            :compact="smAndDown"
            notify
          />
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
      </div>
      <DirectoryUsdFilterNote />

      <!-- Lo de la búsqueda anterior se atenúa mientras llega la nueva (mismo arreglo que autos). -->
      <div v-if="searching && !payload.items.length" class="cu-listing-grid mb-4">
        <DirectoryListingSkeleton shape="listing" label="Buscando motos…" />
      </div>
      <EmptyResults
        v-else-if="!payload.items.length"
        art="motos"
        :title="filterCount ? 'Ninguna moto con estos filtros' : 'No hay motos publicadas ahora'"
        :suggestions="relaxSuggestions"
        :clearable="filterCount > 1"
        noun="aviso"
        noun-plural="avisos"
        class="mb-4"
        @remove="removeChip"
        @clear="clear"
      >
        <template v-if="chips.length">
          Sacá un filtro y mirá cuántas aparecen: el año, el precio y la cilindrada son los que más
          recortan.
        </template>
        <template v-if="!closed" #actions>
          <DirectorySearchAlert kind="moto-search" :filters="motoQueryParams(query)" when-found />
        </template>
      </EmptyResults>
      <AssistantCta
        v-if="!searching && !payload.items.length"
        topic="motos"
        :filters="chips.map(chip => chip.label)"
        class="mb-4"
      />

      <DirectoryUnavailableNotice :review="review" />
      <DirectoryHiddenNotice
        v-if="payload.items.length"
        :items="review.hidden.items.value"
        @restore="review.hidden.remove"
        @restore-all="review.hidden.clear"
      />
      <DirectoryResultsLoading
        v-if="payload.items.length"
        :busy="searching"
        label="Buscando motos…"
      >
        <div ref="resultsList" class="cu-listing-grid">
          <AssistantCta
            topic="motos"
            :filters="chips.map(chip => chip.label)"
            class="cu-feed-aside"
          />
          <FeedEdge :feed="feed" edge="top" />
          <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
          <template v-for="(item, index) in feed.items" :key="item.key">
            <FeedAd :index="index" :feed="feed" />
            <div v-if="review.hidden.has(item.key)" class="d-none" aria-hidden="true" />
            <MotosListingCard
              v-else
              :class="{ 'cu-feed-lead': index === 0 && feed.atStart }"
              :moto="item"
              :eager="index === 0 && feed.atStart"
              quick-view
              @quick-view="review.open(item.key)"
            />
          </template>
          <FeedEdge :feed="feed" edge="bottom" />
        </div>
      </DirectoryResultsLoading>

      <FeedControls :feed="feed">
        <template #pagination>
          <VPagination
            v-if="payload.total > payload.perPage"
            :model-value="query.page"
            :length="pageCount"
            :total-visible="smAndDown ? 1 : 3"
            class="mt-6"
            @update:model-value="changePage"
          />
        </template>
      </FeedControls>
      <!-- Para quien compra, repara o revende motos: la mesa de contactos. -->
      <LeadsCta
        vertical="productos"
        :filters="{ category: 'moto', department: query.departamento }"
        context="de motos"
        placement="motos-usadas"
        class="mt-6"
      />
    </template>
  </CarsSidebarLayout>
  <DirectoryReviewDialogs
    :review="review"
    :model="motoModel"
    :offset="feed.offset"
    :item-to="motoAvisoPath"
    icon="mdi-motorbike"
    :compare="motoCompare"
    :alert-host="false"
  >
    <template #details="{ item }">
      <DirectoryAdvertFacts
        :facts="item.advert"
        :closed="!!item.closed"
        :hidden="item.specs?.uniqueOwner ? ['unico_dueno'] : []"
      />
    </template>
  </DirectoryReviewDialogs>
  <RentalAlertDialogHost />
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  MOTO_COMPARE_MAX,
  MOTO_SORT_ITEMS,
  motoAvisoPath,
  motoCompareSelection,
  motoFilterChips,
  motoNormalizeQuery,
  motoQueryParams,
  motoQueryWithout,
  type MotoListResponse,
  type MotoQuery,
  type MotoSort,
} from '~/utils/motos'
import { motoListingMark, motoQuickView } from '~/utils/motoQuickView'

const props = defineProps<{
  query: MotoQuery
  payload: MotoListResponse
  /** La respuesta llegó: sin ella no se corrige la página pedida ni se cuentan los filtros. */
  loaded: boolean
  /** Lo que está en pantalla es de otra búsqueda. */
  searching: boolean
}>()
const emit = defineEmits<{ update: [query: MotoQuery] }>()

const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
// El cajón es sólo del celular: si la ventana crece con él abierto, la columna ya está a la vista.
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: MotoQuery) {
  filtersOpen.value = false
  emit('update', next)
}

const closed = useClosed()
const load = motosLoader(closed)
const sort = useClosedSort({
  items: () => MOTO_SORT_ITEMS,
  value: () => props.query.sort,
  pick: value => apply({ ...props.query, sort: value as MotoSort, page: 1 }),
})
const chips = computed(() => motoFilterChips(props.query, props.payload.facets))
const filterCount = computed(() => chips.value.length + (closed?.chips.value.length ?? 0))
function clear() {
  closed?.clear()
  apply(motoNormalizeQuery({ sort: props.query.sort }))
}

const pageCount = computed(() => directoryPageCount(props.payload.total, props.payload.perPage))
usePageWithinResults({
  page: () => props.query.page,
  // Sólo el total de la búsqueda de AHORA (ni el de la anterior mientras llega, ni el de un error).
  total: () => (props.loaded && !props.searching ? props.payload.total : null),
  perPage: () => props.payload.perPage,
})
function changePage(page: number) {
  apply({ ...props.query, page })
  scrollToPageTop('motos-resultados')
}
// "Cargar más al bajar" (composables/useInfiniteFeed.ts): las filas recorren `feed.items`.
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<MotoListResponse['items'][number]>({
  id: closed ? 'motos-cerradas' : 'motos',
  itemKey: item => item.key,
  list: resultsList,
  items: () => props.payload.items,
  page: () => props.query.page,
  pageCount: () => pageCount.value,
  perPage: () => props.payload.perPage,
  resetKey: () => load.list(props.query),
  fetchPage: (page, signal) =>
    load({ ...props.query, page }, signal).then(response => response.items),
  enabled: () => props.payload.items.length > 0,
  goToPage: changePage,
  anchorId: 'motos-resultados',
})

/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre la moto sin salir de la
 * lista, con anterior y siguiente, Ocultar y Guardar.
 */
const review = useDirectoryReview<MotoListResponse['items'][number]>({
  feed: 'motos',
  all: () => feed.items,
  total: () => props.payload.total,
  keyOf: moto => moto.key,
  snapshot: motoListingMark,
  cardAttribute: 'data-moto-key',
  // Otra búsqueda es otra lista.
  resetOn: () => load.key(props.query),
})
const motoModel = (moto: MotoListResponse['items'][number]) =>
  motoQuickView(moto, localePath(motoAvisoPath(moto.key)))
/** Las guardadas se comparan en /motos-usadas-uruguay/comparar, de a tres. */
const motoCompare = closed ? null : { limit: MOTO_COMPARE_MAX, location: motoCompareSelection }

/** Sin resultados: cuántos avisos vuelven sacando cada filtro (sólo se cuenta en ese caso). */
const relaxSuggestions = useRelaxCounts({
  active: () => props.loaded && !props.payload.items.length && !props.searching,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(motoQueryWithout(props.query, keys), signal).then(response => response.total),
})
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(motoQueryWithout(props.query, chip.keys))
}

/* Búsquedas recientes (utils/recentSearches.ts), como en autos. */
const recent = useRecentSearches('motos')
watch(
  () => [props.payload, props.searching, chips.value] as const,
  () => {
    if (closed || !props.loaded || props.searching || !chips.value.length) return
    recent.remember({
      params: motoQueryParams({ ...props.query, page: 1 }),
      label: chips.value.map(chip => chip.label).join(' · '),
      total: props.payload.total,
    })
  },
  { immediate: true }
)
</script>

<style scoped>
.results-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.results-title {
  margin: 0;
}
.sort-select {
  max-width: 240px;
}
.motos-anchor {
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista queda tapado
     justo después de paginar. */
  scroll-margin-top: 84px;
}
</style>
