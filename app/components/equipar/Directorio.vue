<template>
  <div class="cu-listing">
    <!-- `cu-listing`: on a `wide` page the directory takes the frame's width (layouts/default.vue). -->
    <!--
      On mobile the filters are a drawer that teleports to the body, so it lives OUTSIDE the grid:
      inside the layout cell, the dialog's vnode patched against a cell that mobile does not
      render and Vue died in `shouldUpdateComponent` (measured on /autos-usados-uruguay). There
      are never two: either the drawer or the column.
    -->
    <EquiparProductosFilters
      v-if="smAndDown"
      v-model:open="filtersOpen"
      :query="query"
      :facets="facets"
      :fixed-categoria="fixedCategoria"
      :fixed-marca="fixedMarca"
      :vertical="vertical"
      mobile
      :total="data?.total ?? null"
      @apply="apply"
    />

    <CarsSidebarLayout>
      <template #filters>
        <EquiparProductosFilters
          v-if="!smAndDown"
          :query="query"
          :facets="facets"
          :fixed-categoria="fixedCategoria"
          :fixed-marca="fixedMarca"
          :vertical="vertical"
          :total="data?.total ?? null"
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
          :assistant="assistant"
          :assistant-filters="assistantFilters"
          @open="filtersOpen = true"
          @update:sort="sort.pick"
        />
        <DirectoryFilterChips
          :chips="chips"
          @remove="chip => emit('remove', chip.keys)"
          @clear="emit('clear')"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
          <!-- El conteo y, a su lado, de dónde sale: «Fuentes y cobertura» abre un popup porque
               la sección que lo explica queda debajo de una lista que crece al bajar. -->
          <div class="eq-toolbar__title d-flex flex-wrap align-center gc-4 gr-0">
            <h2 :id="anchorId" class="cu-block-title mb-0 eq-anchor">
              {{ data ? `${data.total.toLocaleString('es-UY')} avisos` : 'Avisos'
              }}{{ subject && ` de ${subject}` }}
            </h2>
            <DirectoryCoverageLink :anchor="coverageAnchor" @open="coverageOpen = true">
              Fuentes y cobertura
            </DirectoryCoverageLink>
            <DirectoryClosedLink
              v-if="!closed"
              :page="closedPageKey"
              :query="
                closedPageKey === 'equipar' && fixedCategoria ? { categoria: fixedCategoria } : {}
              "
            />
            <!-- Los que publican «$ 1» o un precio muy por debajo de los parecidos no se mezclan con
                 el resto: se miran aparte, cada uno con su etiqueta. -->
            <VBtn
              v-if="doubtfulToggle"
              variant="text"
              size="small"
              class="cu-btn-flush"
              data-testid="equipar-doubtful-toggle"
              @click="emit('update', { ...query, precio: doubtfulToggle.precio, page: 1 })"
            >
              {{ doubtfulToggle.label }}
            </VBtn>
          </div>
          <!-- Guardados y orden juntos, a la derecha del título (y debajo cuando no entran). -->
          <div class="d-flex align-center ga-2">
            <DirectorySearchAlert v-if="alert" :kind="alert.kind" :filters="alert.filters" />
            <!-- Lo guardado desde la vista rápida (modo repaso). En equipar es «Mi lista», que ya
                 tiene su página y su barra. -->
            <DirectorySavedButton
              v-if="hideList"
              :count="review.savedCount.value"
              @click="review.setSavedOpen(true)"
            />
            <VSelect
              v-if="!smAndDown"
              :model-value="sort.value.value"
              :items="[...sort.items.value]"
              label="Ordenar"
              density="compact"
              variant="outlined"
              hide-details
              class="eq-sort"
              @update:model-value="sort.pick"
            />
          </div>
        </div>

        <VAlert v-if="error" type="warning" variant="outlined" class="mb-4">
          {{ UPDATING_NOTE }}
        </VAlert>
        <VAlert
          v-if="query.precio === 'dudoso' && data?.items.length"
          type="info"
          variant="tonal"
          density="compact"
          class="mb-4"
        >
          Estos avisos publican un precio que no se puede tomar como tal: «$ 1» en vez del real, o
          un monto muy por debajo de los parecidos. No entran en la lista, en los filtros ni en las
          medianas. Preguntale al vendedor cuánto pide antes de ir.
        </VAlert>
        <EmptyResults
          v-if="!error && data && !data.items.length"
          :art="vertical === 'movilidad' ? 'busqueda' : 'casa'"
          :title="filterCount ? 'Ningún aviso con estos filtros' : 'No hay avisos publicados ahora'"
          :suggestions="relaxSuggestions"
          :clearable="filterCount > 1"
          noun="aviso"
          noun-plural="avisos"
          class="mb-4"
          @remove="removeChip"
          @clear="emit('clear')"
        >
          <template v-if="chips.length">
            Sacá un filtro y mirá cuántos aparecen: la marca, el precio y nuevo o usado son los que
            más recortan.
          </template>
          <template v-if="alert" #actions>
            <DirectorySearchAlert :kind="alert.kind" :filters="alert.filters" when-found />
          </template>
        </EmptyResults>
        <AssistantCta
          v-if="data && !data.items.length"
          :topic="assistant"
          :filters="assistantFilters"
          class="mb-4"
        />

        <DirectoryUnavailableNotice :review="review" />
        <DirectoryHiddenNotice
          v-if="data?.items.length"
          :items="review.hidden.items.value"
          @restore="review.hidden.remove"
          @restore-all="review.hidden.clear"
        />
        <DirectoryResultsLoading
          v-if="data?.items.length"
          :busy="pending"
          :label="vertical === 'movilidad' ? 'Buscando vehículos…' : 'Buscando productos…'"
        >
          <div ref="resultsList" class="cu-listing-grid">
            <AssistantCta :topic="assistant" :filters="assistantFilters" class="cu-feed-aside" />
            <FeedEdge :feed="feed" edge="top" />
            <template v-for="(producto, index) in feed.items" :key="producto.listingId">
              <FeedAd :index="index" :feed="feed" />
              <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
              <div v-if="review.hidden.has(producto.listingId)" class="d-none" aria-hidden="true" />
              <EquiparListingCard
                v-else
                :class="{ 'cu-feed-lead': index === 0 && feed.atStart }"
                :producto="producto"
                :in-list="!hideList && lista.has(producto.listingId)"
                :hide-category="Boolean(fixedCategoria) || hideCategory"
                :hide-list="hideList"
                :eager="index === 0 && feed.atStart"
                quick-view
                @toggle="toggle"
                @quick-view="review.open(producto.listingId)"
              />
            </template>
            <FeedEdge :feed="feed" edge="bottom" />
          </div>
        </DirectoryResultsLoading>
        <p
          v-if="!hideList && lista.limited.value"
          class="text-caption text-medium-emphasis mt-2"
          role="status"
        >
          La lista llegó a {{ EQUIPAR_LISTA_MAX }} ítems. Sacá alguno para agregar otro.
        </p>

        <FeedControls v-if="data" :feed="feed">
          <template #pagination>
            <VPagination
              v-if="data.total > data.perPage"
              :model-value="query.page"
              :length="pageCount"
              :total-visible="smAndDown ? 1 : 3"
              class="mt-6"
              @update:model-value="page => changePage(page)"
            />
          </template>
        </FeedControls>
      </template>
    </CarsSidebarLayout>
    <DirectoryReviewDialogs
      :review="review"
      :model="equiparQuickView"
      :offset="feed.offset"
      :icon="reviewIcon"
    />
    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      :anchor="coverageAnchor"
      title="Fuentes y cobertura"
      lead="Son precios pedidos en avisos, no precios de venta cerrados. Sólo se publica lo visto en los últimos cuatro días."
      :total="data ? data.total.toLocaleString('es-UY') : ''"
      :total-label="chips.length ? 'Avisos con estos filtros' : 'Avisos vigentes'"
      :total-note="coverageReadAt ? `Última lectura el ${coverageReadAt}` : undefined"
      :unavailable="UPDATING_NOTE"
      :sources="coverageRows"
      :notes="coverageNotes"
    />
  </div>
</template>

<script setup lang="ts">
import { directoryPageCount } from '~/utils/pageWithinResults'
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import type { AssistantTopic } from '~/utils/assistantPrompt'
import type { ClosedPageKey } from '~/utils/closedPages'
import type { CoverageSource } from '~/utils/directoryCoverage'
import { equiparListingMark, equiparQuickView } from '~/utils/equiparQuickView'
import { movilidadLongDate } from '~/utils/movilidad'
import {
  EQUIPAR_LISTA_MAX,
  EQUIPAR_LISTA_PATH,
  EQUIPAR_PRODUCTOS_SORT_ITEMS,
  MOVILIDAD_PRODUCTOS_SORT_ITEMS,
  equiparListaFromProducto,
  equiparProductosParams,
  equiparProductosWithout,
  type EquiparFilterChip,
  type EquiparProductoPublic,
  type EquiparProductosFacets,
  type EquiparProductosQuery,
  type EquiparProductosResponse,
  type EquiparProductosSort,
  type EquiparQueryKey,
  type RetailProductosVertical,
} from '~/utils/equiparProductos'

const props = withDefaults(
  defineProps<{
    query: EquiparProductosQuery
    data: EquiparProductosResponse | null
    error: unknown
    /** A new search is loading (the results on screen are the previous one). */
    pending?: boolean
    facets: EquiparProductosFacets
    chips: EquiparFilterChip[]
    fixedCategoria?: string
    /** The page is about one brand: its filter is not offered. */
    fixedMarca?: string
    /** What the list is of, for a page that says other things before it: «lavarropas James». */
    subject?: string
    /** The results heading's id: paginating scrolls back to it. */
    anchorId?: string
    /**
     * "Mi lista" es de equipar una casa: el directorio de movilidad usa esta misma grilla sin ella
     * (ver `ListingCard.hideList`), así que tampoco muestra el aviso de tope de la lista.
     */
    hideList?: boolean
    /** La etiqueta de categoría no agrega nada cuando la página entera ES la categoría. */
    hideCategory?: boolean
    /** Contra qué vocabulario valida la categoría el panel de filtros (equipar o movilidad). */
    vertical?: RetailProductosVertical
    /** El tema del asistente con IA: el botón «IA» de la barra y la tarjeta tras el primer aviso. */
    assistant?: AssistantTopic
  }>(),
  {
    fixedCategoria: '',
    fixedMarca: '',
    subject: '',
    pending: false,
    anchorId: 'equipar-resultados',
    hideList: false,
    hideCategory: false,
    vertical: 'equipar',
    assistant: 'equipar',
  }
)
const emit = defineEmits<{
  update: [query: EquiparProductosQuery]
  remove: [keys: ReadonlyArray<EquiparQueryKey>]
  clear: []
}>()

const { smAndDown } = useDisplay()
const assistantFilters = computed(() => props.chips.map(chip => chip.label))
// Los órdenes por ficha técnica sólo existen donde hay ficha leída: monopatines y, desde el
// 4/11/2026, bicicletas.
const sortItems = computed(() =>
  props.vertical === 'movilidad' &&
  (props.fixedCategoria === 'monopatin-electrico' || props.fixedCategoria === 'bicicleta-electrica')
    ? MOVILIDAD_PRODUCTOS_SORT_ITEMS
    : EQUIPAR_PRODUCTOS_SORT_ITEMS
)
/** La página de lo que ya no se ofrece usa este mismo directorio (composables/useClosedMode.ts). */
const closed = useClosed()
const sort = useClosedSort({
  items: () => sortItems.value,
  value: () => props.query.orden,
  pick: value => emit('update', { ...props.query, orden: value as EquiparProductosSort, page: 1 }),
})
/** La alerta de esta búsqueda. Ni lo que ya no se ofrece ni los precios dudosos se esperan. */
const alert = computed(() =>
  closed || props.query.precio
    ? null
    : {
        kind:
          props.vertical === 'movilidad' ? ('mobility-search' as const) : ('home-search' as const),
        filters: equiparProductosParams(props.query),
      }
)
const filterCount = computed(() => props.chips.length + (closed?.chips.value.length ?? 0))
const apiPath = `/api/${props.vertical}/productos${closed ? '/vendidos' : ''}`
const load = (query: EquiparProductosQuery, signal?: AbortSignal) =>
  $fetch<EquiparProductosResponse>(apiPath, {
    query: { ...equiparProductosParams(query), ...closed?.applied() },
    signal,
  })
const searchKey = () =>
  JSON.stringify([equiparProductosParams({ ...props.query, page: 1 }), closed?.applied()])

const UPDATING_NOTE = 'El directorio se está actualizando. Probá de nuevo en unos minutos.'

/*
 * «Fuentes y cobertura» (components/directory/CoverageDialog.vue): de dónde salen los avisos de
 * la lista y cuántos aporta cada fuente. Todo sale de la respuesta que la grilla ya tiene: el
 * total, la fecha de la lectura y la faceta de fuentes, que el servidor cuenta con los demás
 * filtros puestos y sin el de fuente.
 */
const coverageOpen = ref(false)
// La sección del pie que el popup resume. Cada página que monta esta grilla tiene la de su
// vertical (tests/unit/coveragePopup.test.ts lo vigila).
const coverageAnchor = props.vertical === 'movilidad' ? 'metodo-title' : 'como-leer-title'
const coverageReadAt = computed(() => movilidadLongDate(props.data?.generatedAt))
const coverageRows = computed<CoverageSource[]>(() =>
  (props.facets.fuentes ?? []).map(fuente => ({
    id: fuente.slug,
    name: fuente.name,
    count: fuente.count.toLocaleString('es-UY'),
    amount: fuente.count,
  }))
)
const coverageNotes = computed(() => {
  const notes: string[] = []
  if (props.query.fuente) {
    notes.push('Cada fuente muestra cuántos avisos tiene con los demás filtros puestos.')
  } else if (props.chips.length) {
    notes.push('Las cifras cuentan sólo los avisos que cumplen los filtros puestos.')
  }
  const suspect = props.query.precio ? 0 : (props.data?.suspect ?? 0)
  if (suspect === 1) {
    notes.push('Un aviso con precio dudoso quedó fuera de la lista.')
  } else if (suspect > 1) {
    notes.push(
      `${suspect.toLocaleString('es-UY')} avisos con precio dudoso quedaron fuera de la lista.`
    )
  }
  return notes
})

/** Pasar a los avisos apartados por su precio, y volver. Sin ninguno apartado no hay botón. */
const doubtfulToggle = computed<{ precio?: 'dudoso'; label: string } | null>(() => {
  if (closed) return null
  if (props.query.precio) return { label: 'Volver a la lista' }
  const suspect = props.data?.suspect ?? 0
  if (!suspect) return null
  const label =
    suspect === 1
      ? 'Ver el aviso con precio dudoso'
      : `Ver ${suspect.toLocaleString('es-UY')} con precio dudoso`
  return { precio: 'dudoso', label }
})

const filtersOpen = ref(false)
// The drawer is mobile-only: if the window grows with it open, the column already shows the filters.
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})

const lista = useEquiparLista()
const toggle = (producto: EquiparProductoPublic) => {
  if (props.hideList) return
  lista.toggle(equiparListaFromProducto(producto))
}

function apply(next: EquiparProductosQuery) {
  filtersOpen.value = false
  emit('update', next)
}

/** Changing page also scrolls back to the top of the list; see utils/paginationScroll.ts. */
function changePage(page: number) {
  emit('update', { ...props.query, page })
  scrollToPageTop(props.anchorId)
}

/** Sin resultados: cuántos avisos vuelven sacando cada filtro (sólo se cuenta en ese caso). */
const relaxSuggestions = useRelaxCounts({
  active: () => !!props.data && !props.data.items.length && !props.error,
  chips: () => props.chips,
  count: (keys, signal) =>
    load(equiparProductosWithout(props.query, keys), signal).then(response => response.total),
})
function removeChip(key: string) {
  const chip = props.chips.find(item => item.key === key)
  if (chip) emit('remove', chip.keys)
}

const pageCount = computed(() =>
  props.data ? directoryPageCount(props.data.total, props.data.perPage) : 1
)
// Pasado el final (un enlace viejo, ?page=99999) va a la última página que existe.
usePageWithinResults({
  page: () => props.query.page,
  total: () => (props.data && !props.pending && !props.error ? props.data.total : null),
  perPage: () => props.data?.perPage ?? 24,
  go: page => emit('update', { ...props.query, page }),
})
// "Cargar más al bajar" (composables/useInfiniteFeed.ts). Las dos verticales contestan la misma
// forma en rutas distintas (`server/utils/retailProductos.ts`), igual que en el composable que
// pide la primera página.
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<EquiparProductoPublic>({
  id: closed ? `${props.vertical}-cerrados` : props.vertical,
  itemKey: producto => producto.listingId,
  list: resultsList,
  items: () => props.data?.items ?? [],
  page: () => props.query.page,
  pageCount: () => pageCount.value,
  perPage: () => props.data?.perPage ?? 24,
  resetKey: searchKey,
  fetchPage: (page, signal) =>
    load({ ...props.query, page }, signal).then(response => response.items),
  enabled: () => !props.error,
  goToPage: changePage,
  anchorId: props.anchorId,
})

/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre el aviso sin salir de la
 * lista, con anterior y siguiente, Ocultar y Guardar. No hay ficha propia: el botón principal es el
 * aviso original. En equipar, Guardar es «Agregar a mi lista»; monopatines y bicicletas, que no
 * tienen lista, guardan en una propia por página.
 */
const reviewFeed =
  props.vertical !== 'movilidad'
    ? 'equipar'
    : props.fixedCategoria === 'bicicleta-electrica'
      ? 'bicicletas'
      : props.fixedCategoria === 'monopatin-electrico'
        ? 'monopatines'
        : 'movilidad'
const reviewIcon =
  reviewFeed === 'bicicletas'
    ? 'mdi-bicycle-electric'
    : reviewFeed === 'equipar'
      ? 'mdi-sofa-outline'
      : 'mdi-scooter-electric'
const closedPageKey =
  reviewFeed === 'movilidad' ? 'monopatines' : (reviewFeed satisfies ClosedPageKey)
const localePath = useLocalePath()
const review = useDirectoryReview<EquiparProductoPublic>({
  feed: reviewFeed,
  all: () => feed.items,
  total: () => props.data?.total,
  keyOf: producto => producto.listingId,
  snapshot: equiparListingMark,
  cardAttribute: 'data-listing-id',
  resetOn: searchKey,
  saved: props.hideList
    ? undefined
    : {
        isSaved: key => lista.has(key),
        setSaved: (producto, value) => {
          if (!value) {
            lista.remove(producto.listingId)
            return true
          }
          lista.add(equiparListaFromProducto(producto))
          return lista.has(producto.listingId)
        },
        count: () => lista.lines.value.length,
        show: () => void navigateTo(localePath(EQUIPAR_LISTA_PATH)),
      },
})
</script>

<style scoped>
/* The count wraps inside its own column, so «Ordenar» stays on the title's line. */
@media (min-width: 960px) {
  .eq-toolbar__title {
    flex: 1 1 0;
    min-width: 0;
  }
}
.eq-sort {
  max-width: 240px;
}
.eq-anchor {
  /* The site bar is fixed (65 px): without this the list heading hides right after paginating. */
  scroll-margin-top: 84px;
}
</style>
