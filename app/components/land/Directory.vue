<!--
  Land for sale, with its filters, its map and its quick view. Three kinds of page mount it:
  /terrenos-en-venta-uruguay, its search pages (`landing`: a place or a kind already picked,
  utils/searchLandings/land.ts) and /oportunidades-terrenos-uruguay (`deals`: only the adverts with a
  reason to look at them, docs/app/TERRENOS.md). The state lives in the address (useLandDirectory); the
  default slot goes under the list.
-->
<template>
  <VContainer class="land-dir py-6 py-md-10">
    <VBreadcrumbs :items="trail" density="compact" class="px-0 pt-0 pb-2" />
    <header class="mb-6">
      <h1 class="cu-page-title mb-2">{{ landing?.name ?? (deals ? DEALS.title : ALL.name) }}</h1>
      <DirectoryLead>
        <template v-if="landing">{{ landing.lead }}</template>
        <template v-else-if="deals">
          Terrenos y chacras que piden bastante menos que otros parecidos de la zona, o donde queda
          margen para construir una casa y alquilarla. Cada uno muestra la cuenta. No es una
          tasación ni una promesa de suba.
        </template>
        <template v-else>
          Lo que piden hoy los avisos de InfoCasas y Casasweb, con la superficie, el precio por m²
          y, cuando hay con qué comparar, cuánto más o menos piden otros terrenos parecidos de la
          zona.
        </template>
        <template #links>
          <DirectoryCoverageLink anchor="cobertura" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
        </template>
      </DirectoryLead>
    </header>

    <VAlert v-if="!ready" type="warning" variant="tonal" icon="mdi-database-off-outline">
      No pudimos cargar los avisos en este momento. Probá de nuevo en unos minutos.
      <VBtn variant="text" :loading="pending" @click="refresh()">Reintentar</VBtn>
    </VAlert>
    <template v-else>
      <!-- The drawer is teleported to the body, so it lives OUT of the grid. Over the map in
           full screen the filters are the drawer at any width: the column stays, covered. -->
      <LandFilters
        v-if="drawer"
        v-model:open="filtersOpen"
        mobile
        :query="query"
        :facets="facets"
        :deals="deals"
        :total="total"
        @apply="apply"
      />
      <CarsSidebarLayout>
        <template #filters>
          <LandFilters
            v-if="!smAndDown"
            :query="query"
            :facets="facets"
            :deals="deals"
            :total="total"
            @apply="apply"
          />
        </template>
        <DirectoryToolbar
          v-if="smAndDown"
          :sort="query.orden"
          :items="SORTS"
          :active-count="chips.length"
          :open="filtersOpen"
          @open="filtersOpen = true"
          @update:sort="setSort"
        />
        <div class="land-dir__quick" role="group" aria-label="Filtros rápidos">
          <DirectoryQuickChip
            v-for="choice in choices"
            :key="choice.id"
            :active="choice.active"
            :icon="choice.icon"
            :class="{ 'd-none d-md-inline-flex': choice.wide }"
            :data-testid="`land-quick-${choice.id}`"
            @click="apply(choice.next)"
          >
            <span>{{ choice.label }}</span
            >&nbsp;<span>({{ formatNumber(choice.count) }})</span>
          </DirectoryQuickChip>
        </div>
        <DirectoryFilterChips :chips="chips" @remove="removeChip" @clear="clear" />

        <div class="land-dir__head">
          <h2 :id="RESULTS_ID" class="cu-block-title" aria-live="polite" data-testid="land-count">
            <span>{{ formatNumber(total) }}</span
            >&nbsp;<span>{{ noun }}</span>
          </h2>
          <div class="land-dir__actions">
            <DirectorySavedButton
              :count="review.savedCount.value"
              @click="review.savedOpen.value = true"
            />
            <VBtnToggle
              :model-value="query.vista"
              mandatory
              divided
              density="comfortable"
              variant="outlined"
              aria-label="Cómo ver los avisos"
              data-testid="land-view"
              @update:model-value="setView"
            >
              <VBtn value="lista" prepend-icon="mdi-view-list-outline">Lista</VBtn>
              <VBtn value="mapa" prepend-icon="mdi-map-outline">Mapa</VBtn>
            </VBtnToggle>
            <ShareButtons compact variant="tonal" color="link" :url="shareUrl" />
            <VSelect
              v-if="!smAndDown"
              :model-value="query.orden"
              :items="SORTS"
              label="Ordenar"
              density="compact"
              variant="outlined"
              hide-details
              class="land-dir__sort"
              @update:model-value="setSort"
            />
          </div>
        </div>
        <p v-if="zone?.lots" class="land-dir__note" data-testid="land-zone-line">
          Lotes vacíos en <b translate="no">{{ zone.place }}</b
          >: la mitad pide entre <b>{{ landUnitPrice(zone.lots.p25UsdM2, 'terreno') }}</b> y
          <b>{{ landUnitPrice(zone.lots.p75UsdM2, 'terreno') }}</b
          >, y el del medio, <b>{{ landUnitPrice(zone.lots.medianUsdM2, 'terreno') }}</b
          >.
        </p>

        <DirectoryHiddenNotice
          v-if="query.vista === 'lista' && items.length"
          :items="review.hidden.items.value"
          @restore="review.hidden.remove"
          @restore-all="review.hidden.clear"
        />
        <!-- Before the states of the list: the map asks for its own data, and swapping it for them on
             each filter would lose the camera and the full screen. -->
        <LandMapBrowser
          v-if="query.vista === 'mapa'"
          :query="query"
          :chips="chips"
          :filters-open="filtersOpen"
          @list="setView('lista')"
          @zone="zona => showList({ zona })"
          @filters="filtersOpen = true"
          @remove="removeChip"
          @fullscreen="mapFullscreen = $event"
        />
        <EmptyResults
          v-else-if="!items.length"
          :title="
            deals ? 'Ninguna oportunidad con estos filtros' : 'Ningún aviso con estos filtros'
          "
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          @remove="removeChip"
          @clear="clear"
        >
          Sacá un filtro y mirá cuántos aparecen: la zona, el precio y la superficie son los que más
          recortan.
        </EmptyResults>
        <template v-else>
          <DirectoryResultsLoading :busy="pending" label="Buscando terrenos…">
            <div ref="resultsList" class="cu-listing-grid cu-listing-grid--homes">
              <FeedEdge :feed="feed" edge="top" />
              <!-- A hidden advert leaves an empty element: the window of the scroll counts one each. -->
              <template v-for="(item, index) in feed.items" :key="item.key">
                <FeedAd :index="index" :feed="feed" />
                <div v-if="review.hidden.has(item.key)" class="d-none" aria-hidden="true" />
                <LandListingCard
                  v-else
                  :land="item"
                  photo-first
                  quick-view
                  savable
                  :saved="review.isSaved(item.key)"
                  @quick-view="photo => openAdvert(item.key, photo)"
                  @save="review.setSaved(item, !review.isSaved(item.key))"
                />
              </template>
              <FeedEdge :feed="feed" edge="bottom" />
            </div>
          </DirectoryResultsLoading>
          <FeedControls :feed="feed">
            <template #pagination>
              <VPagination
                v-if="total > perPage"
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
    </template>

    <!-- Downloaded the first time somebody opens an advert. -->
    <LazyLandQuickView
      v-if="review.used.value"
      :review="review"
      :offset="feed.offset"
      :photo="openedPhoto"
    />
    <DirectorySavedPanel
      v-if="review.marks"
      :open="review.savedOpen.value"
      :marks="review.marks"
      :item-to="landPath"
      icon="mdi-terrain"
      @update:open="review.setSavedOpen"
    />

    <SearchLandingsLinks
      class="cu-gap-below"
      :landings="LAND_LANDINGS"
      :current="landing?.path"
      :heading="landing ? 'Otras búsquedas de terrenos' : undefined"
    />
    <PageSection
      id="cobertura"
      title="De dónde salen los avisos"
      intro="Contamos avisos, no terrenos: el mismo lote puede estar publicado más de una vez."
    >
      <BulletList>
        <li v-for="source in coverageRows" :key="source.id">
          <b translate="no">{{ source.name }}</b
          >: <span>{{ source.count }}</span> avisos. <span>{{ source.note }}</span>
        </li>
        <li v-for="note in COVERAGE_NOTES" :key="note">{{ note }}</li>
      </BulletList>
    </PageSection>

    <slot />

    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="cobertura"
      title="Fuentes y cobertura"
      lead="Contamos avisos, no terrenos: el mismo lote puede estar publicado más de una vez."
      :total="coverage ? formatNumber(coverage.total) : ''"
      total-label="Avisos vigentes"
      :total-note="coverage ? `Última lectura: ${formatIsoDay(coverage.generatedAt)}` : undefined"
      unavailable="No pudimos leer los avisos en este momento. Probá de nuevo en unos minutos."
      :sources="coverageRows"
      :notes="COVERAGE_NOTES"
    />
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { formatIsoDay } from '~/utils/format'
import {
  LAND_DEALS_PATH,
  LAND_KINDS,
  LAND_PATH,
  LAND_PER_PAGE,
  LAND_REASONS,
  LAND_SORTS,
  landNormalizeQuery,
  landPath,
  landSourceName,
  landWithout,
  type LandCard,
  type LandFacetKey,
  type LandKind,
  type LandQuery,
} from '~/utils/land'
import { landFilterChips, landNoun, type LandChip } from '~/utils/landFilters'
import { landListingMark } from '~/utils/landQuickView'
import { landEmptyFacets } from '~/utils/landSearch'
import {
  LAND_DEAL_ICON,
  LAND_REASON_TEXT,
  landNumber as formatNumber,
  landUnitPrice,
} from '~/utils/landText'
import { multiFilterList, multiFilterToggle } from '~/utils/multiFilter'
import { directoryPageCount } from '~/utils/pageWithinResults'
import { pageUrl } from '~/utils/pageSeo'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import type { SearchLanding } from '~/utils/searchLandings/core'
import { LAND_LANDINGS } from '~/utils/searchLandings/land'

const props = withDefaults(defineProps<{ landing?: SearchLanding; deals?: boolean }>(), {
  landing: undefined,
  deals: false,
})
const RESULTS_ID = 'terrenos-resultados'
const SORTS = [...LAND_SORTS]
const ALL = {
  name: 'Terrenos, chacras y campos en venta en Uruguay',
  title: 'Terrenos en venta en Uruguay',
  crumb: 'Terrenos en venta',
  description:
    'Terrenos, chacras y campos en venta en Uruguay, en lista y en mapa: cuánto piden por m² y cuáles piden menos que otros parecidos de la zona.',
}
const DEALS = {
  title: 'Oportunidades de terrenos en Uruguay',
  crumb: 'Oportunidades de terrenos',
  description:
    'Terrenos que piden menos que otros parecidos de la zona o que dan para construir y alquilar, cada uno con la cuenta a la vista y lo que falta saber.',
}
const KIND_ICONS: Record<LandKind, string> = {
  terreno: 'mdi-terrain',
  chacra: 'mdi-barn',
  campo: 'mdi-grass',
}
const COVERAGE_NOTES = [
  'Un aviso que no volvemos a ver en 10 días sale de la lista.',
  'No están los avisos de Mercado Libre, que pide que los programas no recorran sus páginas de resultados.',
  'Tampoco los de El Gallito, que prohíbe la lectura automática.',
  'Son precios pedidos: no son ventas cerradas ni tasaciones.',
]

const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const { query, searchKey, data, pending, error, refresh, location, update } =
  await useLandDirectory({ landing: props.landing, deals: props.deals })

const ready = computed(() => data.value?.status === 'ok' && !error.value)
const items = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const perPage = computed(() => data.value?.perPage ?? LAND_PER_PAGE)
const pageCount = computed(() => directoryPageCount(total.value, perPage.value))
const facets = computed(() => data.value?.facets ?? landEmptyFacets())
const coverage = computed(() => data.value?.coverage ?? null)
/** What the place asks, when the search is of one place. */
const zone = computed(() => data.value?.zone ?? null)
const chips = computed(() => landFilterChips(query.value, facets.value, { deals: props.deals }))
const noun = computed(() =>
  props.deals
    ? total.value === 1
      ? 'oportunidad'
      : 'oportunidades'
    : landNoun(query.value, total.value)
)
const trail = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
  ...(props.landing || props.deals
    ? [
        { title: ALL.crumb, to: localePath(LAND_PATH) },
        { title: props.landing?.name ?? DEALS.crumb, disabled: true },
      ]
    : [{ title: ALL.crumb, disabled: true }]),
])

// --- The filters -----------------------------------------------------------------------------------
const filtersOpen = ref(false)
const mapFullscreen = ref(false)
const drawer = computed(() => smAndDown.value || mapFullscreen.value)
watch(drawer, on => {
  if (!on) filtersOpen.value = false
})
function apply(next: LandQuery) {
  filtersOpen.value = false
  update(next)
}
const clear = () => {
  const { orden, vista } = query.value
  apply(landNormalizeQuery({ orden, vista }))
}
const removeChip = (chip: Pick<LandChip, 'key'>) => {
  const placed = chips.value.find(({ key }) => key === chip.key)
  if (placed) apply(landWithout(query.value, placed.keys))
}
const setSort = (orden: string) => apply(landNormalizeQuery({ ...query.value, orden, pagina: 1 }))
const setView = (vista: LandQuery['vista']) => apply({ ...query.value, vista, pagina: 1 })
function showList(patch: Partial<LandQuery>) {
  apply({ ...query.value, ...patch, vista: 'lista', pagina: 1 })
  scrollToPageTop(RESULTS_ID)
}
function changePage(pagina: number) {
  update({ ...query.value, pagina })
  scrollToPageTop(RESULTS_ID)
}

/** One tap for what most people want first: the reason on the opportunities page, the kind elsewhere. */
const choices = computed(() => {
  const count = (key: LandFacetKey, value: string) =>
    facets.value[key].find(option => option.value === value)?.count ?? 0
  const toggled = (key: 'motivo' | 'tipo', value: string) =>
    landNormalizeQuery({
      ...query.value,
      [key]: multiFilterToggle(query.value[key], value),
      pagina: 1,
    })
  if (props.deals)
    return [
      ...LAND_REASONS.map(({ id, reason, short }) => ({
        id: id as string,
        label: short as string,
        icon: LAND_REASON_TEXT[reason].icon,
        count: count('motivo', id),
        active: multiFilterList(query.value.motivo).includes(id),
        wide: false,
        next: toggled('motivo', id),
      })),
      {
        id: 'firmes',
        label: 'Comparación firme',
        icon: 'mdi-scale-balance',
        count: count('oportunidades', 'solid'),
        active: query.value.firmes,
        wide: false,
        next: { ...query.value, firmes: !query.value.firmes, pagina: 1 },
      },
    ]
  return [
    {
      id: 'oportunidades',
      label: 'Sólo oportunidades',
      icon: LAND_DEAL_ICON,
      count: count('oportunidades', 'solid') + count('oportunidades', 'exploratory'),
      active: query.value.oportunidades,
      wide: false,
      next: query.value.oportunidades
        ? landWithout(query.value, ['oportunidades'])
        : { ...query.value, oportunidades: true, pagina: 1 },
    },
    // On the phone they are in the drawer: a second line of chips would push the first advert down.
    ...LAND_KINDS.map(({ id, plural }) => ({
      id: id as string,
      label: plural as string,
      icon: KIND_ICONS[id],
      count: count('tipo', id),
      active: multiFilterList(query.value.tipo).includes(id),
      wide: true,
      next: toggled('tipo', id),
    })),
  ]
})

// --- The list --------------------------------------------------------------------------------------
usePageWithinResults({
  page: () => query.value.pagina,
  total: () => (ready.value && !pending.value ? total.value : null),
  perPage: () => perPage.value,
  param: 'pagina',
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<LandCard>({
  id: props.deals ? 'terrenos-oportunidades' : 'terrenos',
  itemKey: ({ key }) => key,
  list: resultsList,
  items: () => items.value,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => perPage.value,
  resetKey: () => searchKey.value,
  fetchPage: (pagina, signal) =>
    loadLand({ ...query.value, pagina }, signal).then(answer => answer.items),
  enabled: () => ready.value && query.value.vista === 'lista' && items.value.length > 0,
  goToPage: changePage,
  anchorId: RESULTS_ID,
})
const review = useDirectoryReview<LandCard>({
  feed: 'terrenos',
  all: () => feed.items,
  total: () => total.value,
  keyOf: ({ key }) => key,
  snapshot: landListingMark,
  cardAttribute: 'data-land-key',
  resetOn: searchKey,
})
/** The photo of the card that was touched: the quick view opens on it. */
const openedPhoto = ref(0)
function openAdvert(key: string, photo: number) {
  openedPhoto.value = photo
  review.open(key)
}
// The next advert of the quick view starts on its first photo.
watch(review.current, (next, previous) => {
  if (next !== null && previous !== null) openedPhoto.value = 0
})
const relaxSuggestions = useRelaxCounts({
  active: () =>
    ready.value && !pending.value && query.value.vista === 'lista' && !items.value.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    loadLand(landWithout(query.value, keys), signal).then(answer => answer.total),
})

// --- Where it comes from ---------------------------------------------------------------------------
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (coverage.value?.sources ?? []).map(({ source, adverts, readAt }) => ({
      id: source,
      name: landSourceName(source),
      listings: adverts,
      ok: true,
      lastReadAt: readAt,
    })),
    { number: value => formatNumber(value), date: iso => formatIsoDay(iso) }
  )
)
const shareUrl = computed(() => {
  const { path, query: search } = location(query.value)
  const url = new URL(pageUrl(localePath(path)))
  for (const [name, value] of Object.entries(search)) url.searchParams.set(name, value)
  return url.href
})

// --- The head --------------------------------------------------------------------------------------
const listed = () => items.value.map(({ title, key }) => ({ name: title, path: landPath(key) }))
if (props.landing)
  useSearchLandingSeo({
    landing: props.landing,
    directory: { label: ALL.crumb, path: LAND_PATH },
    tag: 'TERRENOS EN VENTA',
    total: () => total.value,
    failed: () => !ready.value,
    items: listed,
  })
else {
  const page = props.deals ? DEALS : ALL
  const path = props.deals ? LAND_DEALS_PATH : LAND_PATH
  usePageUnavailable(!ready.value)
  usePageSeo(() => ({
    path,
    title: page.title,
    description: page.description,
    crumb: page.crumb,
    parents: [
      { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
      ...(props.deals ? [{ label: ALL.crumb, path: LAND_PATH }] : []),
    ],
    type: 'website',
    card: { tag: 'TERRENOS EN VENTA' },
    // Each search is a thin copy of this page: only the bare address is indexed.
    robots: Object.keys(location(query.value).query).length ? 'noindex, follow' : ROBOTS_INDEXABLE,
    graph: [
      {
        '@type': 'CollectionPage',
        name: page.title,
        description: page.description,
        url: pageUrl(path),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.value.length,
          itemListElement: listed().map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            url: pageUrl(item.path),
          })),
        },
      },
    ],
  }))
}
</script>

<style scoped>
.land-dir__quick {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
  margin-bottom: var(--cu-space-3);
}
.land-dir__head {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2) var(--cu-space-4);
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--cu-space-3);
}
.land-dir__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
  align-items: center;
}
.land-dir__sort {
  width: 230px;
}
.land-dir__note {
  margin-bottom: var(--cu-space-3);
}
</style>
