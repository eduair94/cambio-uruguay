<!--
THESIS: qué se vendió, se reservó o se retiró de cada directorio, y cuánto pedía.
OWN-WORLD: la grilla de los directorios de avisos: columna de filtros, fichas `cu-listing-card` y
paginado. La etiqueta de cada ficha dice lo que se sabe y nada más: «Ya no está publicado» no es vendido.
Las filas las escribe sync_closed_listings.ts (docs/app/AVISOS_VENDIDOS.md).
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Vendidos y retirados', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <PageHead title="Avisos vendidos y retirados en Uruguay" align="start">
      Lo que dejó de ofrecerse en los últimos {{ CLOSED_WINDOW_DAYS }} días en los directorios del
      sitio y cuánto pedía: computadoras, alquileres, viviendas, autos, motos y más.
      <template v-if="openLinks.length" #after>
        <div class="cu-actions">
          <VBtn
            v-for="link in openLinks"
            :key="link.to"
            :to="localePath(link.to)"
            variant="outlined"
            size="small"
            :prepend-icon="link.icon"
            >{{ link.open }}</VBtn
          >
        </div>
      </template>
    </PageHead>

    <VAlert v-if="payload.status === 'preparing'" type="info" variant="tonal" class="my-6">
      Estamos juntando los avisos que dejaron de ofrecerse. En unas horas vas a verlos acá.
    </VAlert>
    <LoadError v-else-if="payload.status === 'unavailable'" class="my-6" @retry="refresh()" />

    <!-- El cajón del celular va fuera de la grilla: se teletransporta al body. -->
    <ClosedFilters
      v-if="payload.status === 'ok' && smAndDown"
      v-model:open="filtersOpen"
      :query="query"
      :counts="payload.counts"
      :total="payload.total"
      mobile
      @apply="update"
    />
    <CarsSidebarLayout v-if="payload.status === 'ok'">
      <template #filters>
        <ClosedFilters
          v-if="!smAndDown"
          :query="query"
          :counts="payload.counts"
          :total="payload.total"
          @apply="update"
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
          @remove="chip => update(closedQueryWithout(query, chip.keys))"
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 id="avisos" class="cu-block-title my-0" data-testid="closed-count">
            {{ closedNumber(payload.total) }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          </h2>
          <VSelect
            v-if="!smAndDown"
            :model-value="query.orden"
            :items="sortItems"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            max-width="240"
            @update:model-value="sortBy"
          />
        </div>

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
        />
        <DirectoryResultsLoading v-else :busy="pending" label="Buscando avisos…">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <template v-for="(item, index) in feed.items" :key="item.id">
              <FeedAd :index="index" :feed="feed" />
              <ClosedListingCard :listing="item" :eager="index === 0 && feed.atStart" />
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
              :total-visible="3"
              class="mt-6"
              @update:model-value="changePage"
            />
          </template>
        </FeedControls>
      </template>
    </CarsSidebarLayout>

    <PageSection id="como-leer" class="cu-gap-above" title="Qué quiere decir cada estado">
      <ul class="cu-list cu-measure cl-list">
        <li>
          <strong>Vendido o alquilado, reservado, pausado.</strong> Lo marcó quien publicó el aviso.
          La fecha es el día que lo vimos así, no el de la venta.
        </li>
        <li>
          <strong>Ya no está publicado.</strong> Su portal lo dio de baja y nadie dijo por qué: pudo
          venderse, vencer o que lo hayan borrado. Si vimos que el mismo vendedor lo volvió a
          publicar, no aparece acá.
        </li>
        <li>
          <strong>El precio es el último que pedía.</strong> Por cuánto se cerró no lo publica
          nadie.
        </li>
        <li v-if="readAt">
          Última actualización: <b translate="no">{{ readAt }}</b>
        </li>
      </ul>
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import {
  CLOSED_ESTADOS,
  CLOSED_PATH,
  CLOSED_RUBRO,
  CLOSED_RUBROS,
  CLOSED_SORT_ITEMS,
  CLOSED_SORTS,
  CLOSED_WINDOW_DAYS,
  closedDay,
  closedEmptyList,
  closedFilterChips,
  closedFiltered,
  closedNormalizeQuery,
  closedNumber,
  closedQueryParams,
  closedQueryWithout,
  type ClosedListResponse,
  type ClosedPublicListing,
  type ClosedQuery,
  type ClosedRubro,
  type ClosedSort,
} from '~/utils/closedListings'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { multiFilterList } from '~/utils/multiFilter'
import { directoryPageCount } from '~/utils/pageWithinResults'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

definePageMeta({ wide: true })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { locale } = useI18n()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})

const query = computed(() => closedNormalizeQuery(route.query as Record<string, unknown>))
const load = (next: ClosedQuery, signal?: AbortSignal) =>
  $fetch<ClosedListResponse>('/api/avisos-cerrados', { query: closedQueryParams(next), signal })
const { data, pending, refresh } = await useAsyncData('avisos-cerrados', () => load(query.value), {
  watch: [query],
})
const payload = computed(() => data.value ?? closedEmptyList(query.value, 'unavailable'))

const pageCount = computed(() => directoryPageCount(payload.value.total, payload.value.perPage))
usePageWithinResults({
  page: () => query.value.pagina,
  total: () => (payload.value.status === 'ok' && !pending.value ? payload.value.total : null),
  perPage: () => payload.value.perPage,
  param: 'pagina',
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<ClosedPublicListing>({
  id: 'avisos-cerrados',
  itemKey: item => item.id,
  list: resultsList,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => JSON.stringify(closedQueryParams({ ...query.value, pagina: 1 })),
  fetchPage: (page, signal) =>
    load({ ...query.value, pagina: page }, signal).then(response => response.items),
  enabled: () => payload.value.items.length > 0,
  goToPage: changePage,
  anchorId: 'avisos',
})

const sortItems = [...CLOSED_SORT_ITEMS]
const chips = computed(() => closedFilterChips(query.value))
const relaxSuggestions = useRelaxCounts({
  active: () => payload.value.status === 'ok' && !payload.value.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(closedQueryWithout(query.value, keys), signal).then(response => response.total),
})
// Quien vino por un rubro quiere volver a lo que sí está a la venta.
const openLinks = computed(() =>
  multiFilterList(query.value.rubro)
    .slice(0, 3)
    .map(rubro => CLOSED_RUBRO[rubro as ClosedRubro])
)

const track = useTrack()
/** La página no es un filtro: paginar no cuenta como «cambió un filtro». */
const tracked = (next: ClosedQuery) => closedQueryParams({ ...next, pagina: 1 })
function update(next: ClosedQuery) {
  filtersOpen.value = false
  trackFilterChanges(track, 'cerrados', tracked(query.value), tracked(next), {
    values: { rubro: CLOSED_RUBROS, estado: CLOSED_ESTADOS },
  })
  trackSortChange(track, 'cerrados', query.value.orden, next.orden, CLOSED_SORTS)
  router.replace({ query: closedQueryParams(next) })
}
const sortBy = (orden: string) => update({ ...query.value, orden: orden as ClosedSort, pagina: 1 })
const clear = () => update(closedNormalizeQuery({ orden: query.value.orden }))
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) update(closedQueryWithout(query.value, chip.keys))
}
function changePage(page: number) {
  update({ ...query.value, pagina: page })
  scrollToPageTop('avisos')
}
const readAt = computed(() => closedDay(payload.value.generatedAt, locale.value))

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: CLOSED_PATH,
  title: 'Avisos vendidos y retirados en Uruguay',
  description:
    'Qué se vendió, se alquiló o se retiró en Uruguay en los últimos 60 días y cuánto pedía: autos, computadoras, alquileres, viviendas y motos.',
  crumb: 'Vendidos y retirados',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Cuánto pedía lo que ya no está a la venta', tag: 'DIRECTORIO' },
  robots:
    payload.value.status !== 'ok' || closedFiltered(query.value)
      ? 'noindex, follow'
      : ROBOTS_INDEXABLE,
}))
</script>

<style scoped>
.cl-list {
  display: grid;
  gap: var(--cu-space-2);
}
</style>
