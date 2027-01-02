<!-- Operate: extend the established rental search, navy/paper surfaces and Open Sans.
     The hierarchy starts with search, asking price and own advert evidence. Desktop uses
     a sidebar; mobile keeps filter access visible and applies drafts from a side drawer. -->
<template>
  <!-- En la página de lo que ya no se ofrece, el encabezado, las migas y el SEO son de ella
       (components/closed/Page.vue): acá queda sólo el directorio. -->
  <VContainer class="sales-directory" :class="{ 'is-closed': closed }">
    <VBreadcrumbs
      v-if="!closed"
      :items="[
        { title: t('home'), to: localePath('/') },
        { title: globalT('nav.directorios'), to: localePath(DIRECTORIOS_HUB.path) },
        ...(landing
          ? [
              { title: t('sales'), to: localePath(PROPERTY_SALES_PATH) },
              { title: landing.name, disabled: true },
            ]
          : [{ title: t('sales'), disabled: true }]),
      ]"
      density="compact"
      class="px-0 py-1"
    />
    <header v-if="!closed" class="sales-directory__header">
      <h1 class="cu-page-title">{{ landing?.name ?? t('title') }}</h1>
      <p>{{ landing?.lead ?? t(smAndDown ? 'introShort' : 'intro') }}</p>
      <!-- Alquileres, oportunidades, zonas y comprar o alquilar están en la barra "En esta sección". -->
      <!-- De dónde salen los avisos, en un popup: la sección queda debajo de una lista que crece
           al bajar, y el salto hasta ahí no llegaba. -->
      <div class="sales-directory__head-links">
        <DirectoryCoverageLink anchor="sales-coverage" @open="coverageOpen = true">{{
          t('coverage')
        }}</DirectoryCoverageLink>
        <DirectoryClosedLink page="viviendas" />
      </div>
    </header>
    <div class="sales-directory__workspace cu-listing">
      <aside class="sales-directory__sidebar" :aria-label="t('filters')">
        <PropertySalesSearchFilters
          v-model:open="filtersOpen"
          :query="query"
          :facets="facetOverride || data?.facets || emptyFacets"
          :pending="pending"
          :mobile="smAndDown || mapFullscreen"
          @search="applyFilters"
          @location="loadFacets"
          @closed="restoreFilterContext"
        />
      </aside>
      <div class="sales-directory__content">
        <div class="sales-directory__toolbar">
          <VBtn
            v-if="smAndDown"
            color="link"
            variant="tonal"
            prepend-icon="mdi-tune-variant"
            aria-haspopup="dialog"
            aria-controls="sale-filter-dialog"
            :aria-expanded="filtersOpen"
            data-testid="sale-filter-trigger"
            @click="openFilters"
          >
            {{ t('filters') }}
            <span v-if="filterCount">({{ filterCount }})</span>
          </VBtn>
          <VBtnToggle
            v-if="!smAndDown"
            density="default"
            :model-value="query.view"
            mandatory
            divided
            variant="outlined"
            :aria-label="t('view')"
            @update:model-value="setView"
          >
            <VBtn value="lista" class="sales-directory__view-button" :aria-label="t('list')">
              <VIcon icon="mdi-view-list-outline" />
              <span class="sales-directory__view-label">{{ t('list') }}</span>
            </VBtn>
            <VBtn value="mapa" class="sales-directory__view-button" :aria-label="t('map')">
              <VIcon icon="mdi-map-outline" />
              <span class="sales-directory__view-label">{{ t('map') }}</span>
            </VBtn>
          </VBtnToggle>
          <!-- Un botón como «Filtros» (mismo alto y radio), no un ícono redondo de 48 px que se le
               pegaba al lado. -->
          <VBtn
            v-else
            variant="outlined"
            class="sales-directory__view-trigger"
            :aria-label="t(query.view === 'lista' ? 'map' : 'list')"
            data-testid="sale-view-trigger"
            @click="setView(query.view === 'lista' ? 'mapa' : 'lista')"
          >
            <VIcon :icon="query.view === 'lista' ? 'mdi-map-outline' : 'mdi-view-list-outline'" />
          </VBtn>
          <VBtn
            :variant="savedOnly ? 'tonal' : 'text'"
            :color="savedOnly ? 'primary' : undefined"
            :prepend-icon="smAndDown ? undefined : 'mdi-heart-outline'"
            :aria-pressed="savedOnly"
            data-testid="sale-saved-trigger"
            class="sales-directory__saved-button"
            :aria-label="`${t('saved')} (${favorites.keys.value.length})`"
            @click="toggleSaved"
          >
            <VIcon v-if="smAndDown" icon="mdi-heart-outline" />
            <span v-if="!smAndDown" class="sales-directory__saved-label">{{ t('saved') }}</span>
            <span v-if="!smAndDown && favorites.ready.value"
              >({{ favorites.keys.value.length }})</span
            >
          </VBtn>
          <ShareButtons
            :url="shareUrl"
            :text="landing?.name ?? t('title')"
            :label="false"
            color="primary"
            variant="text"
            data-testid="sale-share-trigger"
          />
          <!-- Built from the URL query, never from the saved-only view: favourites are not a search.
               On mobile it sits next to the sort instead: at 320 px a fifth control wraps this bar. -->
          <RentalAlertButton
            v-if="!smAndDown && !closed"
            kind="sale-search"
            :filters="propertySalesQueryToParams(query)"
            notify
          />
        </div>
        <DirectoryFilterChips
          class="sales-directory__chips"
          :chips="chips"
          :group-label="t('activeFilters')"
          :clear-label="t('clear')"
          :remove-label="name => t('removeFilter', { name })"
          @remove="chip => removeFilter(chip.key)"
          @clear="clearFilters"
        />
        <PropertySalesRentLens
          v-if="!closed && !query.presale"
          :rent="query.rent"
          :min-yield="query.minYield"
          :rent-deal="query.rentDeal"
          :phone="smAndDown"
          @update:rent="setRent"
          @update:min-yield="setMinYield"
          @update:rent-deal="setRentDeal"
        />
        <div class="sales-directory__result-head" :class="{ 'is-ranked': query.rent }">
          <h2
            id="sales-results"
            ref="resultsHeading"
            tabindex="-1"
            aria-live="polite"
            class="cu-block-title"
          >
            {{
              savedEmpty
                ? t('savedEmpty')
                : pending
                  ? t('loading')
                  : error
                    ? t('error')
                    : t('results', { n: propertySaleNumber(data?.total || 0, locale) })
            }}
          </h2>
          <div class="sales-directory__result-actions">
            <RentalAlertButton
              v-if="smAndDown && !closed"
              kind="sale-search"
              :filters="propertySalesQueryToParams(query)"
              compact
              notify
            />
            <VSelect
              :model-value="sort.value.value"
              :items="sort.items.value"
              :label="t('sort')"
              variant="outlined"
              density="compact"
              hide-details
              class="sales-directory__sort"
              @update:model-value="sort.pick"
            />
          </div>
        </div>
        <p v-if="savedOnly && !closed" class="sales-directory__notice">
          {{ t('savedUnavailable') }}
        </p>
        <div v-if="savedOnly && !savedEmpty" class="sales-directory__compare">
          <p>{{ t('compareHint') }}</p>
          <VBtn
            prepend-icon="mdi-compare-horizontal"
            variant="tonal"
            :disabled="compared.length < 2 || pending"
            @click="compareOpen = true"
          >
            {{ t('compare') }} ({{ compared.length }}/4)
          </VBtn>
        </div>
        <DirectoryHiddenNotice
          v-if="query.view === 'lista' && data?.items.length"
          :items="review.hidden.items.value"
          @restore="review.hidden.remove"
          @restore-all="review.hidden.clear"
        />
        <div :aria-busy="pending" class="sales-directory__results">
          <div v-if="savedEmpty" class="sales-directory__empty">
            <VIcon icon="mdi-heart-outline" size="42" />
            <p>{{ t('savedHint') }}</p>
            <VBtn color="primary" @click="toggleSaved">{{ t('allListings') }}</VBtn>
          </div>
          <!-- El mapa va antes que el estado de la lista: tiene su propio pedido, y cambiarlo por
               el esqueleto en cada filtro lo desmontaba (se perdían la cámara y la pantalla
               completa). -->
          <PropertySalesMapBrowser
            v-else-if="query.view === 'mapa'"
            :query="effectiveQuery"
            :chips="[...(closed?.chips.value ?? []), ...chips]"
            :filters-open="filtersOpen"
            @list="setView('lista')"
            @zone="selectZone"
            @filters="openFilters"
            @remove="removeFilter"
            @fullscreen="mapFullscreen = $event"
          />
          <VAlert
            v-else-if="error"
            type="error"
            variant="tonal"
            class="sale-request-status-message"
          >
            {{ t('error') }}
            <VBtn variant="text" @click="refresh()">{{ t('retry') }}</VBtn>
          </VAlert>
          <!-- Sin avisos todavía: la forma de la tarjeta. Con avisos, se atenúan (ResultsLoading). -->
          <div
            v-else-if="pending && !data?.items.length && query.view !== 'mapa'"
            class="cu-listing-grid cu-listing-grid--homes"
          >
            <DirectoryListingSkeleton
              shape="property"
              photo-first
              :label="t('loading')"
              :count="4"
            />
          </div>
          <DirectoryResultsLoading
            v-else-if="data?.items.length"
            :busy="pending"
            :label="t('loading')"
          >
            <div ref="resultsList" class="cu-listing-grid cu-listing-grid--homes">
              <FeedEdge :feed="feed" edge="top" />
              <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
              <template v-for="(item, index) in feed.items" :key="item.key">
                <FeedAd :index="index" :feed="feed" />
                <div v-if="review.hidden.has(item.key)" class="d-none" aria-hidden="true" />
                <PropertySalesListingCard
                  v-else
                  :property="item"
                  :area-basis="query.areaBasis"
                  :compareable="savedOnly"
                  :compared="compared.includes(item.key)"
                  :rent="query.rent"
                  :deal-shown="query.rentDeal"
                  :presale-shown="query.presale"
                  photo-first
                  quick-view
                  @compare="toggleCompare"
                  @quick-view="review.open(item.key)"
                />
              </template>
              <FeedEdge :feed="feed" edge="bottom" />
            </div>
          </DirectoryResultsLoading>
          <div v-else class="sales-directory__empty">
            <VIcon icon="mdi-home-search-outline" size="42" />
            <h3>{{ t('empty') }}</h3>
            <p>{{ t('emptyHint') }}</p>
            <VBtn color="primary" @click="clearFilters">{{ t('clear') }}</VBtn>
          </div>
          <!-- Se descarga recién la primera vez que alguien toca una foto. -->
          <LazyPropertySalesQuickView
            v-if="review.used.value"
            :review="review"
            :offset="feed.offset"
            :area-basis="query.areaBasis"
          />
          <!-- Guardar desde la vista rápida: los mismos avisos que el corazón de la tarjeta. -->
          <VSnackbar v-model="favorites.limited.value" timeout="4000">{{
            t('savedLimit')
          }}</VSnackbar>
          <VSnackbar v-model="favorites.notStored.value" timeout="6000">{{
            t('savedTemporary')
          }}</VSnackbar>
        </div>
        <FeedControls v-if="!savedEmpty && query.view === 'lista'" :feed="feed">
          <template #pagination>
            <nav
              v-if="!pending && (data?.pages || 0) > 1"
              class="sales-directory__pagination"
              :aria-label="t('page', { page: data?.page, pages: data?.pages })"
            >
              <VBtn
                :disabled="query.page <= 1"
                variant="outlined"
                prepend-icon="mdi-chevron-left"
                @click="goPage(query.page - 1)"
              >
                {{ t('previous') }}
              </VBtn>
              <span>{{ t('page', { page: data?.page, pages: data?.pages }) }}</span>
              <VBtn
                :disabled="query.page >= (data?.pages || 1)"
                variant="outlined"
                append-icon="mdi-chevron-right"
                @click="goPage(query.page + 1)"
              >
                {{ t('next') }}
              </VBtn>
            </nav>
          </template>
        </FeedControls>
        <!-- Para quien compra, tasa o financia: la mesa de contactos de viviendas en venta. -->
        <LeadsCta
          v-if="locale === 'es' && !closed"
          vertical="viviendas"
          :filters="{ operation: 'sale', department: query.department }"
          :context="query.department ? `en venta en ${query.department}` : 'en venta'"
          placement="venta-viviendas"
          class="my-6"
        />
        <section v-if="!closed" id="sales-coverage" class="sales-directory__coverage">
          <h2 class="cu-block-title">{{ t('coverage') }}</h2>
          <p>{{ t('coverageText') }}</p>
          <p v-if="data?.coverage">
            {{ t('coverageCount', { n: propertySaleNumber(data.coverage.listings, locale) }) }}
          </p>
          <ul v-if="data?.coverage">
            <li v-for="source in data.coverage.sources" :key="source.key">
              <strong>
                {{ propertySaleSourceName(source.key) }} ·
                {{ propertySaleNumber(source.listings, locale) }}
              </strong>
              <time
                v-if="source.lastSeen"
                class="sales-directory__source-date"
                :datetime="source.lastSeen"
              >
                {{ t('read') }}: {{ date(source.lastSeen) }}
              </time>
            </li>
          </ul>
          <p>{{ t('coverageFresh') }}</p>
          <p>{{ t('disclaimer') }}</p>
        </section>
      </div>
    </div>
    <!-- Lo que explica una página de búsqueda debajo de su lista. -->
    <slot />
    <!-- Fuera del workspace: al lado de los filtros la columna mide ~400 px y la tabla no entra. -->
    <PropertySalesYieldZones v-if="!landing && !closed" />
    <SearchLandingsHousingPrices v-if="landing" :landing="landing" />
    <SearchLandingsLinks
      v-if="!closed"
      :landings="landingLinks"
      :current="landing?.path"
      :heading="landing ? 'Otras búsquedas de viviendas en venta' : undefined"
    />
    <PropertySalesComparison v-model:open="compareOpen" :items="compareItems" />
    <DirectoryCoverageDialog
      v-if="!closed"
      v-model:open="coverageOpen"
      anchor="sales-coverage"
      :title="t('coverage')"
      :lead="t('coverageText')"
      :total="data?.coverage ? propertySaleNumber(data.coverage.listings, locale) : ''"
      :total-label="t('coverageTotalLabel')"
      :total-note="
        data?.coverage?.computedAt
          ? t('coverageCounted', { date: date(data.coverage.computedAt) })
          : undefined
      "
      :unavailable="t('coverageUnavailable')"
      :sources="coverageRows"
      :notes="[t('coverageFresh'), t('disclaimer')]"
      :close-label="t('close')"
    />
    <VSnackbar v-model="toastOpen" timeout="4000">{{ toast }}</VSnackbar>
    <RentalAlertDialogHost v-if="!closed" />
  </VContainer>
</template>
<script setup lang="ts">
import { useDisplay } from 'vuetify'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import {
  normalizePropertySalesQuery,
  PROPERTY_SALE_RENT_SORTS,
  PROPERTY_SALES_PATH,
  PROPERTY_SALES_TRACKED_SORTS,
  PROPERTY_SALES_TRACKED_VALUES,
  propertySalesQueryToParams,
  propertySalesFiltered,
  propertySalesWithPresale,
  propertySalesWithRent,
  propertySalesWithRentDeal,
  propertySaleMoney,
  propertySaleNumber,
  propertySalePath,
  type PropertySalesQuery,
  type PropertySalesResponse,
} from '~/utils/propertySales'
import { advertClaimsLabel, advertEntryCapLabel } from '~/utils/advertFacts'
import { propertyMacroZone } from '~/utils/propertyMacroZones'
import type { PropertySalesSearch } from '~/composables/usePropertySalesDirectory'
import { landingLocation, type SearchLanding } from '~/utils/searchLandings/core'
import {
  APARTMENT_LANDINGS,
  HOUSE_LANDINGS,
  PRESALE_LANDING,
  RENT_DEALS_LANDING,
} from '~/utils/searchLandings/sales'
import { propertyCardPlace } from '~/utils/propertyCard'
import { propertySaleSourceName, propertySalesMessages } from '~/utils/propertySalesMessages'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import type { CoverageSource } from '~/utils/directoryCoverage'
/**
 * `landing`: this directory as a search page, with a preset (utils/searchLandings/).
 * `search`: on the page of what is no longer on offer, the search that page already read.
 */
const props = defineProps<{
  landing?: SearchLanding
  search?: PropertySalesSearch
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const { t: globalT } = useI18n({ useScope: 'global' })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
/** En la página de lo que ya no se ofrece (composables/useClosedMode.ts); null en lo publicado. */
const closed = useClosed()
const compared = ref<string[]>([])
const compareOpen = ref(false)
const filtersOpen = ref(false)
// Mapa a pantalla completa: los filtros pasan a ser popup en cualquier ancho (ver SearchFilters
// arriba) y el foco y el scroll de la página dejan de moverse.
const mapFullscreen = ref(false)
const resultsHeading = ref<HTMLElement | null>(null)
const facetOverride = ref<PropertySalesResponse['facets'] | null>(null)
const emptyFacets: PropertySalesResponse['facets'] = {
  departments: [],
  localities: [],
  neighborhoods: [],
  types: [],
  sellers: [],
  sources: [],
}
const {
  favorites,
  savedOnly,
  query,
  savedEmpty,
  effectiveQuery,
  params,
  paramsOf,
  load,
  data,
  pending,
  error,
  refresh,
} = props.search ?? (await usePropertySalesDirectory({ landing: props.landing }))
const agencyName = useAgencySelection(() => query.value.agency)
// "Cargar más al bajar" (composables/useInfiniteFeed.ts). No en "Guardadas": esa vista trae
// todas las guardadas en una sola página.
const resultsList = ref<HTMLElement | null>(null)
usePageWithinResults({
  page: () => query.value.page,
  total: () =>
    data.value && !pending.value && !error.value && !savedOnly.value ? data.value.total : null,
  perPage: () => data.value?.perPage ?? 24,
})
const feed = useInfiniteFeed<PropertySalesResponse['items'][number]>({
  id: closed ? 'venta-viviendas-cerradas' : 'venta-viviendas',
  itemKey: item => item.key,
  list: resultsList,
  items: () => data.value?.items ?? [],
  page: () => query.value.page,
  pageCount: () => data.value?.pages ?? 1,
  perPage: () => data.value?.perPage ?? 24,
  resetKey: () => {
    const filters = { ...params.value }
    delete filters.page
    return JSON.stringify(filters)
  },
  fetchPage: (page, signal) =>
    load({ ...params.value, page: String(page) }, signal).then(response => response.items),
  enabled: () => !savedOnly.value && query.value.view === 'lista' && !error.value,
  goToPage: page => void goPage(page),
  anchorId: 'sales-results',
})
/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre el aviso sin salir de la
 * lista, con anterior y siguiente; «Guardar» es el corazón de siempre y «Guardados» abre la vista
 * de guardados de esta misma lista.
 */
const review = useDirectoryReview<PropertySalesResponse['items'][number]>({
  feed: 'ventas',
  all: () => feed.items,
  total: () => data.value?.total,
  keyOf: item => item.key,
  snapshot: item => ({
    key: item.key,
    title: item.title,
    price: propertySaleMoney(item.price.amount, item.price.currency, locale.value),
    picture: item.image,
    meta: propertyCardPlace(item.neighborhood, item.locality || item.department),
  }),
  cardAttribute: 'data-sale-key',
  saved: {
    isSaved: key => favorites.has(key),
    setSaved: (item, value) => {
      if (favorites.has(item.key) !== value) favorites.toggle(item.key)
      return favorites.has(item.key) === value
    },
    count: () => favorites.keys.value.length,
    show: () => {
      if (!savedOnly.value) toggleSaved()
    },
  },
  resetOn: params,
})
const compareItems = computed(() =>
  (data.value?.items || []).filter(item => compared.value.includes(item.key))
)
/**
 * Con la rentabilidad encendida, los dos órdenes de ese alquiler, por porcentaje y por dólares, con
 * nombres cortos: el selector de arriba ya dice de qué alquiler se habla. Apagada quedan los dos por
 * porcentaje, uno de cada alquiler y con su nombre entero: elegir uno la enciende.
 */
const sortItems = computed(() => {
  const { rent } = query.value
  const item = (value: PropertySalesQuery['sort'], label: string) => ({ title: t(label), value })
  const own = [
    item('recent', 'recentSort'),
    item('price_asc', 'priceAsc'),
    item('price_desc', 'priceDesc'),
    item('area_desc', 'areaDesc'),
  ]
  // Oportunidades y rentabilidad se miden contra lo que se ofrece hoy.
  if (closed) return own
  const presaleSorts = [
    item('presale_gap', 'presaleGapSort'),
    item('presale_net', 'presaleNetSort'),
    item('presale_soon', 'presaleSoonSort'),
  ]
  // Lo demás se mide sobre viviendas terminadas.
  if (query.value.presale) return [...presaleSorts, ...own]
  return [
    item('opportunity', 'dealSort'),
    item('rent_deal', 'rentalDealSort'),
    ...own,
    ...(rent
      ? [
          item(
            PROPERTY_SALE_RENT_SORTS[rent].pct,
            rent === 'season' ? 'rankSeasonPct' : 'rankAnnualPct'
          ),
          item(PROPERTY_SALE_RENT_SORTS[rent].income, 'rankIncome'),
        ]
      : [
          item(PROPERTY_SALE_RENT_SORTS.annual.pct, 'yieldDesc'),
          item(PROPERTY_SALE_RENT_SORTS.season.pct, 'seasonDesc'),
        ]),
  ]
})
const sort = useClosedSort({
  items: () => sortItems.value,
  value: () => query.value.sort,
  pick: value => void setSort(value as PropertySalesQuery['sort']),
})
const filterLabels: Record<string, string> = {
  q: 'keywords',
  department: 'department',
  locality: 'locality',
  neighborhood: 'neighborhood',
  zone: 'zone',
  type: 'type',
  bedrooms: 'bedrooms',
  bathrooms: 'bathrooms',
  minPrice: 'minPrice',
  maxPrice: 'maxPrice',
  minArea: 'minArea',
  maxArea: 'maxArea',
  parking: 'parking',
  furnished: 'furnished',
  photos: 'photos',
  amenity: 'amenity',
  seller: 'seller',
  agency: 'selectedAgency',
  owner: 'owner',
  recent: 'recent',
  source: 'source',
  rent: 'rentLens',
  minYield: 'minYield',
  rentDeal: 'rentalDeals',
  presale: 'presale',
  dice: 'advertFacts',
  entregaMax: 'advertFacts',
}
/** Los filtros que son un sí: el nombre alcanza, sin valor al lado. */
const FLAG_FILTERS = ['agency', 'owner', 'parking', 'furnished', 'photos', 'rentDeal', 'presale']
/** Los que son una cifra: se escribe como en el resto de la página («400.000», no «400000»). */
const NUMBER_FILTERS = ['minPrice', 'maxPrice', 'minArea', 'maxArea']
/** Los que hablan del aviso publicado hoy: en lo que ya no se ofrece no filtran nada. */
const TODAY_FILTERS = ['rent', 'minYield', 'rentDeal', 'presale', 'recent']
/** Los que se explican solos: va el valor («Maldonado», no «Departamento: Maldonado»). */
const PLACE_FILTERS = ['department', 'locality', 'neighborhood']
function chipLabel(key: string, value: string): string {
  if (key === 'agency' && agencyName.value) return agencyName.value
  if (key === 'zone') return propertyMacroZone(value)?.name ?? value
  if (key === 'rent') return t(value === 'season' ? 'rentChipSeason' : 'rentChipAnnual')
  // Cortas, como en alquileres: en el teléfono cada palabra de más es un renglón de fichas.
  if (PLACE_FILTERS.includes(key)) return value
  if (key === 'type') return t(value)
  if (key === 'dice') return advertClaimsLabel(query.value.dice)
  if (key === 'entregaMax') return advertEntryCapLabel(Number(value))
  // Los dormitorios son exactos salvo el último escalón («8+»); los baños, un mínimo.
  if (key === 'bedrooms')
    return value === '0'
      ? t('studio')
      : t('bedroomCount', { n: value === '8' ? '8+' : value }, Number(value))
  if (key === 'bathrooms') return t('bathroomCount', { n: `${value}+` }, Number(value))
  // El piso es de la rentabilidad elegida: un 4 % al año no es un 4 % en un enero.
  const name = t(
    key === 'minYield' && query.value.rent === 'season' ? 'minSeason' : filterLabels[key]!
  )
  if (FLAG_FILTERS.includes(key)) return name
  const shown =
    key === 'amenity'
      ? t(value)
      : key === 'source'
        ? propertySaleSourceName(value)
        : key === 'minYield'
          ? `${value} %`
          : NUMBER_FILTERS.includes(key) && Number.isFinite(Number(value))
            ? propertySaleNumber(Number(value), locale.value)
            : value
  return `${name}: ${shown}`
}
const chips = computed(() =>
  Object.entries(propertySalesQueryToParams(query.value))
    .filter(([key]) => key in filterLabels && !(closed && TODAY_FILTERS.includes(key)))
    .map(([key, value]) => ({ key, label: chipLabel(key, value) }))
)
const filterCount = computed(() => chips.value.length + (closed?.chips.value.length ?? 0))
const toast = ref('')
const toastOpen = ref(false)
let filterTrigger: HTMLElement | null = null
let filterScroll = 0
let applied = false
let facetController: AbortController | null = null
function announce(message: string) {
  toast.value = message
  toastOpen.value = true
}
const track = useTrack()
/** On a search page: the page itself while its preset stands, the directory once it changes. */
function searchLocation(params: Record<string, string>) {
  if (!props.landing) return { path: route.path, query: params }
  const { path, query } = landingLocation(props.landing, PROPERTY_SALES_PATH, params)
  return { path: localePath(path), query }
}
/**
 * `confirmed`: con los filtros propios de lo cerrado que se acaban de elegir en el panel. Paginar u
 * ordenar no los confirma.
 */
function navigate(next: PropertySalesQuery, confirmed = false) {
  // Normalizada: un orden por rentabilidad elegido con ella apagada la enciende, y la URL lo dice.
  const normalized = normalizePropertySalesQuery(next as unknown as Record<string, unknown>)
  const params = propertySalesQueryToParams(normalized)
  // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
  // los menús (el alquiler, el piso). La carga de la página no pasa, así que no cuenta.
  trackFilterChanges(track, 'ventas', propertySalesQueryToParams(query.value), params, {
    values: PROPERTY_SALES_TRACKED_VALUES,
  })
  // Un orden que cambió con el alquiler o con las oportunidades lo eligió la página, no la persona.
  if (
    normalized.rent === query.value.rent &&
    normalized.rentDeal === query.value.rentDeal &&
    normalized.presale === query.value.presale
  )
    trackSortChange(
      track,
      'ventas',
      query.value.sort,
      normalized.sort,
      PROPERTY_SALES_TRACKED_SORTS
    )
  const { path, query: search } = searchLocation(params)
  return router.push({ path, query: { ...search, ...closed?.forNext(confirmed) } })
}
function openFilters(event: MouseEvent) {
  facetController?.abort()
  facetOverride.value = null
  filterTrigger = event.currentTarget as HTMLElement
  filterScroll = window.scrollY
  applied = false
  filtersOpen.value = true
}
function restoreFilterContext() {
  facetController?.abort()
  facetOverride.value = null
  if (!applied) closed?.reset()
  // A pantalla completa los resultados SON el mapa: el foco vuelve a su barra y nada se mueve.
  if (mapFullscreen.value) {
    filterTrigger?.focus({ preventScroll: true })
    return
  }
  if (applied) {
    resultsHeading.value?.focus({ preventScroll: true })
    resultsHeading.value?.scrollIntoView({ block: 'start' })
  } else {
    filterTrigger?.focus({ preventScroll: true })
    window.scrollTo({ top: filterScroll, behavior: 'instant' })
  }
}
async function applyFilters(next: PropertySalesQuery) {
  facetController?.abort()
  applied = true
  facetOverride.value = null
  await navigate(next, true)
  filtersOpen.value = false
  if (!smAndDown.value && !mapFullscreen.value)
    resultsHeading.value?.scrollIntoView({ block: 'start' })
}
function clearFilters() {
  facetController?.abort()
  facetOverride.value = null
  closed?.clear()
  return navigate(normalizePropertySalesQuery({ view: query.value.view }), true)
}
function removeFilter(key: string) {
  // Apagar la rentabilidad se lleva su orden y su piso: solos la volverían a encender.
  if (key === 'rent') return setRent('')
  if (key === 'rentDeal') return setRentDeal(false)
  if (key === 'presale') return navigate(propertySalesWithPresale(query.value, false))
  if (closed?.chips.value.some(chip => chip.key === key)) return closed.apply({ [key]: '' })
  const next = {
    ...query.value,
    [key]: normalizePropertySalesQuery({})[key as keyof PropertySalesQuery],
    page: 1,
  }
  if (key === 'department') {
    next.zone = ''
    next.locality = ''
    next.neighborhood = ''
  }
  if (key === 'locality') next.neighborhood = ''
  return navigate(next)
}
async function setView(view: 'lista' | 'mapa') {
  await navigate({ ...query.value, view, page: 1 })
  resultsHeading.value?.focus({ preventScroll: true })
  resultsHeading.value?.scrollIntoView({ block: 'start' })
}
function setSort(sort: PropertySalesQuery['sort']) {
  return navigate({ ...query.value, sort, page: 1 })
}
function setRent(rent: PropertySalesQuery['rent']) {
  return navigate(propertySalesWithRent(query.value, rent))
}
function setMinYield(minYield: number | null) {
  return navigate({ ...query.value, minYield, page: 1 })
}
function setRentDeal(value: boolean) {
  return navigate(propertySalesWithRentDeal(query.value, value))
}
function toggleSaved() {
  savedOnly.value = !savedOnly.value
  compared.value = []
  if (savedOnly.value) navigate({ ...query.value, page: 1 })
}
function toggleCompare(key: string) {
  if (compared.value.includes(key)) compared.value = compared.value.filter(value => value !== key)
  else if (compared.value.length < 4) compared.value.push(key)
  else announce(t('compareLimit'))
}
async function goPage(page: number) {
  await navigate({ ...query.value, page })
  resultsHeading.value?.focus({ preventScroll: true })
  resultsHeading.value?.scrollIntoView({ block: 'start' })
}
function selectZone(zone: { department: string; neighborhood: string }) {
  return applyFilters({
    ...query.value,
    department: zone.department,
    locality: '',
    neighborhood: zone.neighborhood,
    zone: '',
    view: 'lista',
    page: 1,
  })
}
async function loadFacets(next: PropertySalesQuery) {
  facetController?.abort()
  const current = new AbortController()
  facetController = current
  facetOverride.value = {
    ...(data.value?.facets || emptyFacets),
    localities: [],
    neighborhoods: [],
  }
  try {
    const result = await load(paramsOf({ ...next, page: 1 }), current.signal)
    if (!current.signal.aborted) facetOverride.value = result.facets
  } catch {
    /* Applying still fetches the selected filters; stale dependant options stay hidden. */
  }
}
const date = (value: string) =>
  new Intl.DateTimeFormat(dateLocale(locale.value), {
    dateStyle: 'medium',
    timeZone: 'America/Montevideo',
  }).format(new Date(value))
// «Fuentes y cobertura» (components/directory/CoverageDialog.vue): una fila por fuente leída, con
// cuántos avisos aporta y cuándo se la leyó por última vez.
const coverageOpen = ref(false)
const coverageRows = computed<CoverageSource[]>(() =>
  (data.value?.coverage?.sources ?? []).map(source => ({
    id: source.key,
    name: propertySaleSourceName(source.key),
    count: propertySaleNumber(source.listings, locale.value),
    amount: source.listings,
    note: source.lastSeen ? `${t('read')}: ${date(source.lastSeen)}` : undefined,
  }))
)
const shareUrl = computed(() => {
  const { path, query: shareQuery } = searchLocation(
    propertySalesQueryToParams(effectiveQuery.value)
  )
  const url = new URL(path, 'https://cambio-uruguay.com')
  Object.entries({ ...shareQuery, ...closed?.applied() }).forEach(([key, value]) =>
    url.searchParams.set(key, value)
  )
  return url.href
})
watch(
  () => favorites.keys.value,
  keys => {
    compared.value = compared.value.filter(key => keys.includes(key))
  }
)
watch(
  () => route.fullPath,
  () => {
    facetOverride.value = null
    if (import.meta.client)
      try {
        sessionStorage.setItem('cu_property_sale_search', route.fullPath)
      } catch {
        /* Search still works without storage. */
      }
  },
  { immediate: true }
)
// El mapa se fue (la lista, los guardados vacíos): con él su pantalla completa, y en escritorio
// los filtros que estaban abiertos encima vuelven a ser la columna.
watch(
  () => query.value.view === 'mapa' && !savedEmpty.value,
  shown => {
    if (shown) return
    mapFullscreen.value = false
    if (!smAndDown.value) filtersOpen.value = false
  }
)
watch(mapFullscreen, value => {
  if (!value && !smAndDown.value) filtersOpen.value = false
})
onBeforeUnmount(() => facetController?.abort())
/** The other pages of the family: on one of them, first the ones of the same kind of home. */
const landingLinks = computed(() => [
  RENT_DEALS_LANDING,
  PRESALE_LANDING,
  ...(props.landing?.filters.type === 'apartamento'
    ? [...APARTMENT_LANDINGS, ...HOUSE_LANDINGS]
    : [...HOUSE_LANDINGS, ...APARTMENT_LANDINGS]),
])
if (closed) {
  // El título, la canónica, las migas y los datos estructurados son de components/closed/Page.vue.
} else if (props.landing) {
  useSearchLandingSeo({
    landing: props.landing,
    directory: { label: t('sales'), path: PROPERTY_SALES_PATH },
    tag: 'VIVIENDAS EN VENTA',
    total: () => data.value?.total ?? 0,
    failed: () => !!error.value,
    items: () =>
      (data.value?.items ?? []).map(item => ({
        name: item.title,
        path: propertySalePath(item.key),
      })),
  })
} else {
  useSeoMeta({
    title: () => t('title'),
    description: () => t('seoDescription'),
    ogTitle: () => t('title'),
    ogDescription: () => t('seoDescription'),
    robots: () => (propertySalesFiltered(route.query) ? 'noindex,follow' : 'index,follow'),
  })
  useHead(() => ({
    link: [
      {
        rel: 'canonical',
        href: `https://cambio-uruguay.com${localePath('/venta-viviendas-uruguay')}`,
      },
    ],
    script: [
      {
        key: 'property-sales-collection-schema',
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              '@id': `https://cambio-uruguay.com${localePath('/venta-viviendas-uruguay')}#collection`,
              url: `https://cambio-uruguay.com${localePath('/venta-viviendas-uruguay')}`,
              name: t('title'),
              description: t('seoDescription'),
              mainEntity:
                data.value && !pending.value && !error.value
                  ? {
                      '@type': 'ItemList',
                      numberOfItems: data.value.items.length,
                      itemListElement: data.value.items.map((item, index) => ({
                        '@type': 'ListItem',
                        position: index + 1,
                        name: item.title,
                        url: `https://cambio-uruguay.com${localePath(propertySalePath(item.key))}`,
                      })),
                    }
                  : undefined,
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: t('home'),
                  item: `https://cambio-uruguay.com${localePath('/')}`,
                },
                directoriosHubListItem(
                  2,
                  globalT('nav.directorios'),
                  `https://cambio-uruguay.com${localePath(DIRECTORIOS_HUB.path)}`
                ),
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: t('sales'),
                  item: `https://cambio-uruguay.com${localePath('/venta-viviendas-uruguay')}`,
                },
              ],
            },
          ],
        }).replace(/</g, '\\u003c'),
      },
    ],
  }))
  defineOgImageComponent('Cambio', { title: t('title'), description: t('seoDescription') })
}
</script>
<style scoped>
.sales-directory {
  /* Sin tope propio: el ancho lo decide el marco del layout (`wide`, layouts/default.vue). 16px at the sides: the same x=28 edge as every page under the section bar (FamiliaNav). */
  padding: 12px 16px;
}
/* Adentro de components/closed/Page.vue, que ya trae el marco y el ancho. */
.sales-directory.is-closed {
  max-width: none;
  padding: 0;
}
@layer vuetify-overrides.cu-reset {
  :where(.sales-directory) :where(h1, h2, h3, p) {
    margin: 0;
  }
}
.sales-directory__header {
  padding: 12px 0 24px;
}
.sales-directory__header > p {
  margin-top: 12px;
  line-height: 1.65;
  color: rgba(var(--v-theme-on-surface), 0.75);
}
.sales-directory__head-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 16px;
  margin-top: 8px;
}
.sales-directory a {
  color: rgb(var(--v-theme-link));
}
.sales-directory__workspace {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 24px;
}
.sales-directory__sidebar {
  min-width: 0;
}
.sales-directory__sidebar > :first-child {
  position: sticky;
  top: 82px;
}
.sales-directory__content {
  min-width: 0;
}
.sales-directory__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  background: rgb(var(--v-theme-background));
  position: sticky;
  top: var(--cu-header-offset);
  transition: top var(--cu-header-motion);
  z-index: 5;
  padding: 8px 0;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
.sales-directory__toolbar .v-btn {
  min-height: 44px;
}
.sales-directory__toolbar .v-btn-toggle {
  flex-shrink: 0;
}
.sales-directory__toolbar .sales-directory__view-button {
  min-width: 44px;
}
.sales-directory__view-label {
  margin-left: 6px;
}
.sales-directory__chips {
  margin-top: 16px;
}
.sales-directory__result-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  padding: 20px 0 16px;
}
.sales-directory__result-head h2 {
  scroll-margin-top: 140px;
}
/* 280 px: a 230 «Publicaciones más recientes» y «Mayor rentabilidad anual (%)» salían cortados. */
.sales-directory__sort {
  max-width: 280px;
  min-width: 160px;
}
/* No auto margin: `space-between` on the head already sends the controls to the right while
   they share the line with the count, and when the head wraps (below 960px) they start on the
   left, under it. An auto margin kept them against the right edge one line below the heading. */
.sales-directory__result-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sales-directory__empty {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  text-align: center;
  gap: 16px;
  padding: 24px;
}
.sales-directory__empty p {
  max-width: 480px;
}
.sales-directory__pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px 0;
  flex-wrap: wrap;
  font-size: var(--cu-font-list);
}
.sales-directory__coverage {
  margin-top: var(--cu-block-gap);
  padding-top: var(--cu-block-gap);
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.15);
  scroll-margin-top: 140px;
}

.sales-directory__coverage p {
  font-size: 0.875rem;
  line-height: 1.7;
  margin-top: 12px;
  color: rgba(var(--v-theme-on-surface), 0.75);
}
.sales-directory__coverage ul {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
  list-style: none;
  padding: 0;
  margin: 16px 0;
}
.sales-directory__coverage li {
  display: grid;
  gap: 4px;
  font-size: var(--cu-font-list);
}
.sales-directory__coverage time {
  font-size: 0.75rem;
}
.sales-directory__notice {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
  margin-bottom: 12px !important;
}
.sales-directory__compare {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.sales-directory__compare p {
  font-size: 0.8rem;
}
.sales-directory a:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}
@media (max-width: 959px) {
  /* The alert bell joins the sort here; wrapping keeps the heading from being squeezed to a word. */
  .sales-directory__result-head {
    flex-wrap: wrap;
    row-gap: 8px;
  }
  .sales-directory__header {
    padding: 6px 0 12px;
  }
  .sales-directory__header > p {
    margin-top: 6px;
    line-height: 1.45;
  }
  .sales-directory__head-links {
    margin-top: 4px;
  }
  .sales-directory__workspace {
    display: block;
  }
  .sales-directory__sidebar {
    height: 0;
  }
  .sales-directory__toolbar {
    margin: 0;
    padding: 8px 0;
    gap: 8px;
    flex-wrap: wrap;
  }
  .sales-directory__toolbar > .v-btn:last-child {
    margin-left: auto;
  }
  .sales-directory__toolbar .v-btn-toggle {
    height: 44px;
  }
  .sales-directory__toolbar :deep(.v-btn) {
    padding-inline: 10px;
    min-width: 44px;
    height: 44px;
    letter-spacing: 0;
  }
  /* The one labelled button in the bar keeps Vuetify's default padding: its
     prepend icon sits in a negative margin and at 10px it was 6px from the edge. */
  .sales-directory__toolbar > [data-testid='sale-filter-trigger'] {
    padding-inline: 16px;
  }
  .sales-directory__toolbar .sales-directory__saved-button {
    padding-inline: 4px;
    width: 44px;
    flex: 0 0 44px;
  }
  .sales-directory__toolbar > [data-testid='sale-share-trigger'] {
    width: 44px;
    flex: 0 0 44px;
  }
  .sales-directory__toolbar .sales-directory__view-trigger {
    width: 44px;
    flex: 0 0 44px;
    padding-inline: 0;
  }
  .sales-directory__chips {
    margin-top: 8px;
  }
  .sales-directory__view-label {
    display: none;
  }
  .sales-directory__result-head {
    padding-top: 12px;
    gap: 12px;
  }
  .sales-directory__sort {
    max-width: 190px;
  }
  /* Con la rentabilidad encendida el orden baja a su renglón y toma lo que le deje la campana. */
  .sales-directory__result-head.is-ranked .sales-directory__result-actions {
    flex: 1 1 100%;
  }
  .sales-directory__result-head.is-ranked .sales-directory__sort {
    flex: 1 1 auto;
    width: auto;
    max-width: 360px;
  }
  .sales-directory__header > p {
    font-size: var(--cu-font-list);
  }
}
@media (max-width: 599px) {
  .sales-directory__saved-label {
    display: none;
  }
  .sales-directory__result-head h2 {
    font-size: 1rem;
  }
  /* El orden comparte renglón sólo con la campana: a 165 px «Publicaciones más recientes» no entraba
     y al lado sobraban 100. */
  .sales-directory__result-actions {
    flex: 1 1 100%;
  }
  .sales-directory__sort {
    flex: 1 1 auto;
    max-width: 360px;
    min-width: 145px;
  }
  /* El aire entre botones es el de 959 px (8 px): a 3 px el mapa quedaba pegado a «Filtros». */
  .sales-directory__toolbar > .v-btn {
    font-size: 0.75rem;
  }
  .sales-directory__toolbar :deep(.v-btn__prepend) {
    margin-inline-end: 4px;
  }
  .sales-directory__compare {
    align-items: flex-start;
    flex-direction: column;
  }
  .sales-directory__pagination {
    gap: 8px;
  }
  .sales-directory__pagination > span {
    width: 100%;
    text-align: center;
    order: 2;
  }
}
/* A 320 px, con 8 px, compartir bajaba a otro renglón por 1 px (medido: 109 + 3 × 44 + 3 × 8 = 265
   de 264). */
@media (max-width: 359px) {
  .sales-directory__toolbar {
    gap: 6px;
  }
}
</style>
