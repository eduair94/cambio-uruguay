<!--
  La lista del directorio de repuestos. La montan /repuestos-de-autos-uruguay, la página de cada marca
  y la de lo que ya no se ofrece (composables/useClosedMode.ts); el estado llega de `useCarPartsDirectory` y toda búsqueda sale por `update`.
-->
<template>
  <!-- Varias raíces a propósito: cada bloque queda como hijo directo del <VContainer> de la página,
       que es donde el layout decide el ancho (DESIGN.md, «The Directory Frame Rule»). Con un <div>
       que los envolviera, la grilla se cortaba a los 1224 px de la lectura. -->
  <header v-if="!closed" class="mb-6">
    <slot name="header" />
    <!-- De dónde salen los avisos y cuántos trajo cada fuente, en un popup: «Cómo leer estos datos»
         queda debajo de una lista que crece al bajar. -->
    <div class="d-flex flex-wrap gc-4 mt-2">
      <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
        Fuentes y cobertura
      </DirectoryCoverageLink>
      <DirectoryClosedLink page="repuestos" />
    </div>
    <!-- Lo guardado desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
    <DirectorySavedButton
      :count="review.savedCount.value"
      class="cr-saved"
      @click="review.savedOpen.value = true"
    />
  </header>

  <VAlert
    v-if="payload.status === 'preparing'"
    type="info"
    variant="tonal"
    density="comfortable"
    icon="mdi-progress-clock"
    class="mb-6"
  >
    <strong>El relevamiento está arrancando.</strong> Todavía no publicamos ningún repuesto.
    Mientras tanto, el directorio de
    <NuxtLink :to="localePath('/autos-usados-uruguay')">autos usados</NuxtLink> ya dice qué tan
    fácil es conseguir los de cada modelo.
  </VAlert>
  <VAlert
    v-else-if="payload.status === 'unavailable'"
    type="warning"
    variant="tonal"
    density="comfortable"
    icon="mdi-database-off-outline"
    class="mb-6"
  >
    No pudimos leer el directorio en este momento. No es que no haya repuestos: es que no los
    pudimos leer. Probá de nuevo en unos minutos.
  </VAlert>

  <!-- En el celular los filtros son un cajón que se teletransporta al body, así que vive FUERA de
         la grilla (la misma trampa que autos). Nunca hay dos: o el cajón, o la columna. -->
  <RepuestosFilters
    v-if="payload.status === 'ok' && smAndDown"
    v-model:open="filtersOpen"
    :query="query"
    :facets="payload.facets"
    :total="payload.total"
    mobile
    @apply="update"
  />

  <CarsSidebarLayout v-if="payload.status === 'ok'">
    <template #filters>
      <RepuestosFilters
        v-if="!smAndDown"
        :query="query"
        :facets="payload.facets"
        :total="payload.total"
        @apply="update"
      />
    </template>
    <template #default>
      <!-- Las dos cosas que se buscan acá no se comparan entre sí: una pieza, o el auto entero que
           alguien vende por partes. -->
      <div v-if="!closed" class="d-flex flex-wrap ga-2 mb-4 cu-actions" data-testid="cr-kinds">
        <VBtn
          v-for="kind in kinds"
          :key="kind.tipo"
          :variant="query.tipo === kind.tipo ? 'flat' : 'outlined'"
          :color="query.tipo === kind.tipo ? 'primary' : undefined"
          size="small"
          :prepend-icon="kind.icon"
          :aria-pressed="query.tipo === kind.tipo"
          @click="
            update(
              carPartsNormalizeQuery({ ...carPartsQueryParams(query), tipo: kind.tipo, pagina: '' })
            )
          "
        >
          {{ kind.label }}
        </VBtn>
      </div>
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
        @remove="chip => update(carPartsQueryWithout(query, chip.keys as CarPartsQueryKey[]))"
        @clear="clear"
      />
      <!-- Sin filtros puestos: volver a una búsqueda reciente con un toque, como en autos. -->
      <DirectoryRecentSearches
        v-if="!closed && !chips.length"
        :searches="recent"
        noun="aviso"
        noun-plural="avisos"
        @select="params => update(carPartsNormalizeQuery(params))"
      />
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-2">
        <h2 id="cr-resultados" class="cu-block-title mb-0 cr-anchor" aria-live="polite">
          {{ carPartsNumber(payload.total) }}
          {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          <span class="results-kind">· {{ listLabel }}</span>
        </h2>
        <div class="d-flex align-center ga-3">
          <!-- La pieza que hoy no está: avisar cuando aparece, como en autos y motos. -->
          <RentalAlertButton
            v-if="!closed"
            kind="part-search"
            :filters="carPartsQueryParams(query)"
            :compact="smAndDown"
            notify
          />
          <DirectorySavedButton
            v-else
            :count="review.savedCount.value"
            @click="review.savedOpen.value = true"
          />
          <VSelect
            v-if="!smAndDown && (closed || !query.tipo)"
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
      <p v-if="!closed" class="results-note">
        {{ CAR_PARTS_FIT_NOTE }}
        <template v-if="query.orden !== 'recientes'">
          Ordenado por precio: sólo entran los avisos que lo publican.
        </template>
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
        art="autos"
        :title="
          filterCount ? 'Ningún aviso con estos filtros' : 'No hay repuestos publicados ahora'
        "
        :suggestions="relaxSuggestions"
        :clearable="filterCount > 1"
        noun="aviso"
        noun-plural="avisos"
        class="mb-4"
        @remove="removeChip"
        @clear="clear"
      >
        <template v-if="closed">
          <template v-if="chips.length">Sacá un filtro y mirá cuántos aparecen.</template>
        </template>
        <template v-else-if="chips.length">
          Con «Avisarme» te escribimos cuando aparezca. También podés sacar un filtro y mirar
          cuántos hay. Que no haya un aviso no quiere decir que la pieza no se consiga: muchas casas
          venden sólo por teléfono.
        </template>
        <template v-if="!closed" #actions>
          <DirectorySearchAlert
            kind="part-search"
            :filters="carPartsQueryParams(query)"
            when-found
          />
        </template>
      </EmptyResults>

      <DirectoryResultsLoading v-else :busy="pending" label="Buscando repuestos…">
        <div ref="resultsList" class="cu-listing-grid">
          <FeedEdge :feed="feed" edge="top" />
          <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
          <template v-for="(item, index) in feed.items" :key="item.listingId">
            <FeedAd :index="index" :feed="feed" />
            <div v-if="review.hidden.has(item.listingId)" class="d-none" aria-hidden="true" />
            <RepuestosListingCard
              v-else
              :listing="item"
              :year-asked="query.anio !== null"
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
    :model="carPartsQuickView"
    :offset="feed.offset"
    icon="mdi-car-wrench"
  />

  <RentalAlertDialogHost v-if="!closed" />

  <slot />

  <section v-if="!closed" id="como-leer" class="cu-gap-above">
    <h2 class="cu-section-title mb-3">Cómo leer estos datos</h2>
    <BulletList class="mb-0">
      <li>
        Son precios <strong>pedidos</strong> en avisos vigentes, no precios de venta cerrados. «A
        consultar» es un aviso que no publica precio.
      </li>
      <li>
        <strong>Para qué auto sirve es lo que dice el aviso.</strong> Leemos la marca, el modelo y
        los años de su título; no los verificamos. Una misma pieza puede cambiar entre versiones,
        motores o años de un mismo modelo.
      </li>
      <li>
        Si filtrás por año, también salen los avisos que no declaran los años: la tarjeta lo dice.
      </li>
      <li>
        <strong>Usado y nuevo van siempre aparte.</strong> Los precios típicos son la mediana de lo
        que se pide, y sólo se publican con {{ CAR_PARTS_MEDIAN_MIN }} precios o más.
      </li>
      <li>
        Los autos por partes son avisos que ofrecen el auto entero para repuestos o por piezas. No
        publicamos el nombre ni el teléfono del vendedor particular: el enlace va al aviso original.
      </li>
      <li>{{ COVERAGE_LIMIT_NOTE }}</li>
    </BulletList>
  </section>

  <DirectoryCoverageDialog
    v-if="!closed"
    v-model:open="coverageOpen"
    anchor="como-leer"
    title="Fuentes y cobertura"
    lead="Cada fila dice cuántos avisos vigentes tiene esa fuente y cuándo la leímos por última vez."
    :total="payload.coverage ? carPartsNumber(payload.coverage.total) : ''"
    total-label="Avisos vigentes"
    :total-note="readAt ? `Última lectura el ${readAt}` : undefined"
    :unavailable="
      payload.status === 'preparing'
        ? 'El relevamiento está arrancando: todavía no publicamos ningún aviso.'
        : 'No pudimos leer el directorio en este momento. Probá de nuevo en unos minutos.'
    "
    :sources="coverageRows"
    :notes="[COVERAGE_LIMIT_NOTE]"
  />
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import {
  CAR_PARTS_MEDIAN_MIN,
  CAR_PARTS_SORT_ITEMS,
  CAR_PARTS_SOURCE_LABEL,
  carPartsFilterChips,
  carPartsListLabel,
  carPartsLongDate,
  carPartsNormalizeQuery,
  carPartsNumber,
  carPartsQueryParams,
  carPartsQueryWithout,
  type CarPartPublicListing,
  type CarPartsListResponse,
  type CarPartsQuery,
  type CarPartsQueryKey,
  type CarPartsSort,
} from '~/utils/carPartsDirectory'
import {
  CAR_PARTS_FIT_NOTE,
  carPartsListingMark,
  carPartsQuickView,
} from '~/utils/carPartsQuickView'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { directoryPageCount } from '~/utils/pageWithinResults'

const props = defineProps<{
  query: CarPartsQuery
  payload: CarPartsListResponse
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: CarPartsQuery] }>()

const closed = useClosed()
const load = carPartsLoader(closed)
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function update(next: CarPartsQuery) {
  filtersOpen.value = false
  emit('update', next)
}

// La invitación del final (experimento A/B `seguimiento`) ofrece la alerta de ESTA búsqueda.
if (!closed)
  declareFollowUpAlert(() => ({
    kind: 'part-search',
    filters: carPartsQueryParams(props.query),
    hasHost: true,
  }))

const pageCount = computed(() => directoryPageCount(props.payload.total, props.payload.perPage))
// Pasado el final (un enlace viejo, ?pagina=99999) va a la última página que existe.
usePageWithinResults({
  page: () => props.query.pagina,
  total: () => (props.payload.status === 'ok' && !props.pending ? props.payload.total : null),
  perPage: () => props.payload.perPage,
  param: 'pagina',
})

const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<CarPartPublicListing>({
  id: closed ? 'repuestos-cerrados' : 'repuestos',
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
  anchorId: 'cr-resultados',
})
function changePage(page: number) {
  update({ ...props.query, pagina: page })
  scrollToPageTop('cr-resultados')
}

/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre la pieza sin salir de la
 * lista. No hay ficha propia: los guardados llevan al aviso original.
 */
const review = useDirectoryReview<CarPartPublicListing>({
  feed: 'repuestos',
  all: () => feed.items,
  total: () => props.payload.total,
  keyOf: listing => listing.listingId,
  snapshot: carPartsListingMark,
  cardAttribute: 'data-listing-id',
  resetOn: () => props.query,
})

const kinds = computed(() => {
  const count = (kind: string) => {
    const row = props.payload.facets.kinds.find(facet => facet.value === kind)
    return row ? ` (${carPartsNumber(row.count)})` : ''
  }
  return [
    { tipo: '' as const, label: `Piezas sueltas${count('pieza')}`, icon: 'mdi-car-wrench' },
    {
      tipo: 'vehiculos' as const,
      label: `Autos por partes${count('vehiculo')}`,
      icon: 'mdi-car-outline',
    },
  ]
})
/** Un auto por partes no publica precio: de los órdenes del directorio le queda la fecha. */
const sortItems = CAR_PARTS_SORT_ITEMS.filter(item => !closed || item.value === 'recientes')
const sort = useClosedSort({
  items: () => sortItems,
  value: () => props.query.orden,
  pick: value => update({ ...props.query, orden: value as CarPartsSort, pagina: 1 }),
})
const listLabel = computed(() => carPartsListLabel(props.query, props.payload.facets))
const chips = computed(() => carPartsFilterChips(props.query, props.payload.facets))
const filterCount = computed(() => chips.value.length + (closed?.chips.value.length ?? 0))
function clear() {
  closed?.clear()
  update(carPartsNormalizeQuery({ tipo: props.query.tipo, orden: props.query.orden }))
}
/* Búsquedas recientes (utils/recentSearches.ts), como en autos: sólo las que tienen filtros. */
const recent = useRecentSearches('repuestos')
watch(
  () => [props.payload, props.pending] as const,
  () => {
    if (closed || props.payload.status !== 'ok' || props.pending || !chips.value.length) return
    recent.remember({
      params: carPartsQueryParams({ ...props.query, pagina: 1 }),
      label: chips.value.map(chip => chip.label).join(' · '),
      total: props.payload.total,
    })
  },
  { immediate: true }
)
const relaxSuggestions = useRelaxCounts({
  active: () => props.payload.status === 'ok' && !props.payload.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(carPartsQueryWithout(props.query, keys as CarPartsQueryKey[]), signal).then(
      response => response.total
    ),
})
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) update(carPartsQueryWithout(props.query, chip.keys))
}

const COVERAGE_LIMIT_NOTE =
  'Leemos las casas de repuestos que publican su catálogo en internet, Mercado Libre y Facebook Marketplace. No están todas las desarmadoras del país.'
const coverageOpen = ref(false)
const readAt = computed(() => carPartsLongDate(props.payload.coverage?.generatedAt))
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (props.payload.coverage?.sources ?? []).map(({ id, ...read }) => ({
      ...read,
      id,
      name: CAR_PARTS_SOURCE_LABEL[id],
    })),
    { number: carPartsNumber, date: value => carPartsLongDate(value) }
  )
)
</script>

<style scoped>
/* Como «Guardados» en el encabezado de autos: en su propia línea y sólo cuando hay algo. */
.cr-saved {
  display: grid;
  width: fit-content;
  margin-top: 8px;
}
.results-kind {
  font-size: 1rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.results-note {
  margin: 0 0 12px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sort-select {
  max-width: 240px;
}
.cr-anchor {
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista queda tapado. */
  scroll-margin-top: 84px;
}
</style>
