<!--
THESIS: las piezas de PC publicadas hoy, nuevas y usadas, y cuáles piden menos que lo normal.
OWN-WORLD: la grilla de los directorios de avisos: columna de filtros, fichas `cu-listing-card` y
paginado. Cada precio se compara con la mediana de la misma pieza en el mismo estado.
Las ofertas las escribe sync_computadoras.ts (docs/app/COMPUTADORAS.md).
-->
<template>
  <VContainer class="pco">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Computadoras usadas', to: localePath(COMPUTADORAS_PATH) },
        { title: 'Componentes de PC', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <PageHead title="Componentes de PC en Uruguay" align="start">
      Placas de video, procesadores, motherboards, memorias, discos, fuentes, coolers y gabinetes,
      nuevos y usados, de tiendas, Mercado Libre y Facebook Marketplace. Cada precio va comparado
      con la mediana de esa misma pieza.
      <template #after>
        <div class="cu-actions">
          <VBtn
            :to="localePath(PC_BUILDER_PATH)"
            color="primary"
            variant="flat"
            prepend-icon="mdi-desktop-tower"
          >
            Armar una PC con estas piezas
          </VBtn>
          <PcPieceDialog v-if="showPieces" :pieces="pieces" href="#piezas" />
          <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
        </div>
      </template>
    </PageHead>

    <VAlert v-if="payload.status === 'preparing'" type="info" variant="tonal" class="my-6">
      Estamos juntando las ofertas de hoy. Mientras tanto, podés ver
      <NuxtLink :to="localePath(COMPUTER_COMPONENTS_PATH)">cuánto sale cada componente</NuxtLink>.
    </VAlert>
    <LoadError v-else-if="payload.status === 'unavailable'" class="my-6" @retry="refresh()" />

    <!-- El cajón del celular va fuera de la grilla: se teletransporta al body. -->
    <PcOfferFilters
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
        <PcOfferFilters
          v-if="!smAndDown"
          :query="query"
          :facets="payload.facets"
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
          @remove="chip => update(pcOffersWithout(query, chip.keys as string[]))"
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 id="componentes" class="cu-block-title my-0" data-testid="pc-offers-count">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          </h2>
          <div class="d-flex align-center ga-3">
            <DirectorySearchAlert kind="pcpart-search" :filters="pcOffersParams(query)" />
            <VSelect
              v-if="!smAndDown"
              :model-value="query.orden"
              :items="sortItems"
              label="Ordenar"
              density="compact"
              variant="outlined"
              hide-details
              max-width="320"
              @update:model-value="sortBy"
            />
          </div>
        </div>
        <p
          v-if="query.orden === 'rendimiento' || query.orden === 'relacion'"
          class="text-body-2 text-medium-emphasis mt-0 mb-3"
        >
          Primero los procesadores y las placas de video, que son los que tienen índice de
          rendimiento. Elegí una sola pieza para comparar: un procesador y una placa no compiten.
        </p>

        <EmptyResults
          v-if="!payload.items.length"
          art="computadoras"
          :title="chips.length ? 'Ningún aviso con estos filtros' : 'No hay avisos ahora'"
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          @remove="removeChip"
          @clear="clear"
        >
          <template #actions>
            <DirectorySearchAlert
              kind="pcpart-search"
              :filters="pcOffersParams(query)"
              when-found
            />
          </template>
        </EmptyResults>
        <DirectoryResultsLoading v-else :busy="pending" label="Buscando componentes…">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <template v-for="(item, index) in feed.items" :key="item.id">
              <FeedAd :index="index" :feed="feed" />
              <PcOfferCard :offer="item" :eager="index === 0 && feed.atStart" />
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

    <PageSection id="como-leer" class="cu-gap-above" title="Cómo leer un precio">
      <BulletList>
        <li>
          <strong>La mediana es de la misma pieza y el mismo estado.</strong> Una RTX 3060 usada se
          compara con las demás RTX 3060 usadas, nunca con las nuevas. Con menos de tres avisos no
          la calculamos y la ficha no la muestra.
        </li>
        <li>
          <strong>Muy barato no es ganga.</strong> Un precio muy lejos de los demás suele ser una
          seña, una pieza con falla o un aviso que en realidad vende otra cosa. Los marcamos y no
          los usamos en el armador.
        </li>
        <li>
          <strong>El modelo sale del título.</strong> Si el aviso no dice el modelo exacto, no
          entra: «placa de video gamer» no se puede comparar con nada.
        </li>
        <li>
          <strong>Los precios son los pedidos.</strong> Una tienda puede cobrar menos por
          transferencia o más en cuotas: el aviso manda.
        </li>
        <li v-if="readAt">Última lectura: {{ readAt }}.</li>
      </BulletList>
    </PageSection>

    <FaqSection :items="FAQ" heading="Preguntas frecuentes" :ad="false" />

    <!-- Los enlaces del popup, también en el HTML: un buscador no abre popups. -->
    <PageNextSteps
      v-if="showPieces"
      id="piezas"
      :links="pieceLinks"
      title="Modelos por pieza"
      class="cu-gap-above"
    />

    <RentalAlertDialogHost />

    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Cada fila dice cuántas ofertas de esa fuente están publicadas ahora. De los avisos usados sólo entran las piezas sueltas, no las PC armadas."
      :total="offersTotal.toLocaleString('es-UY')"
      total-label="Ofertas publicadas"
      :total-note="readAt ? `Última lectura el ${readAt}` : undefined"
      unavailable="No pudimos leer las ofertas en este momento."
      :sources="coverageRows"
      :notes="[
        'Hay tiendas que no permiten la lectura automática y no están: no es todo el mercado.',
      ]"
    />
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { COMPUTADORAS_PATH, COMPUTER_COMPONENTS_PATH, computerLongDate } from '~/utils/computadoras'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import type { FaqItem } from '~/utils/faqAnswers'
import { directoryPageCount } from '~/utils/pageWithinResults'
import { PC_BUILDER_PATH, PC_PARTS_PATH, PC_ROLE_TITLE, type PcOffer } from '~/utils/pcBuilder'
import { pcAdverts, pcPieceTiles } from '~/utils/pcModels'
import {
  PC_OFFER_SORT_ITEMS,
  PC_OFFER_SORTS,
  PC_OFFER_TRACKED_VALUES,
  pcEmptyOffers,
  pcOfferChips,
  pcOffersFiltered,
  pcOffersParams,
  pcOffersQuery,
  pcOffersWithout,
  type PcOfferSort,
  type PcOffersQuery,
  type PcOffersResponse,
} from '~/utils/pcOffers'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

definePageMeta({ wide: true })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})

const query = computed(() => pcOffersQuery(route.query as Record<string, unknown>))
const load = (next: PcOffersQuery, signal?: AbortSignal) =>
  $fetch<PcOffersResponse>('/api/computadoras/ofertas', { query: pcOffersParams(next), signal })
const { data, pending, refresh } = await useAsyncData('componentes-pc', () => load(query.value), {
  watch: [query],
})
const payload = computed(() => data.value ?? pcEmptyOffers(query.value, 'unavailable'))

/** Con filtros puestos las cifras serían las del filtro, no las de la página de cada pieza. */
const showPieces = computed(
  () => payload.value.status === 'ok' && !pcOffersFiltered(query.value) && pieces.value.length > 0
)
const pieces = computed(() => pcPieceTiles(payload.value.facets.pieza, payload.value.photos))
const pieceLinks = computed(() =>
  pieces.value.map(piece => ({
    to: piece.path,
    label: PC_ROLE_TITLE[piece.role],
    note: pcAdverts(piece.count),
  }))
)

const pageCount = computed(() => directoryPageCount(payload.value.total, payload.value.perPage))
usePageWithinResults({
  page: () => query.value.pagina,
  total: () => (data.value && !pending.value ? data.value.total : null),
  perPage: () => payload.value.perPage,
  param: 'pagina',
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<PcOffer>({
  id: 'componentes-pc',
  itemKey: item => item.id,
  list: resultsList,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => JSON.stringify(pcOffersParams({ ...query.value, pagina: 1 })),
  fetchPage: (page, signal) =>
    load({ ...query.value, pagina: page }, signal).then(response => response.items),
  enabled: () => payload.value.items.length > 0,
  goToPage: changePage,
  anchorId: 'componentes',
})

const sortItems = [...PC_OFFER_SORT_ITEMS]
const chips = computed(() => pcOfferChips(query.value, payload.value.facets))
const relaxSuggestions = useRelaxCounts({
  active: () => !!data.value && !payload.value.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(pcOffersWithout(query.value, keys), signal).then(response => response.total),
})

const track = useTrack()
/** La página no es un filtro: paginar no cuenta como «cambió un filtro». */
const tracked = (next: PcOffersQuery) => pcOffersParams({ ...next, pagina: 1 })
function update(next: PcOffersQuery) {
  filtersOpen.value = false
  trackFilterChanges(track, 'componentes', tracked(query.value), tracked(next), {
    values: PC_OFFER_TRACKED_VALUES,
  })
  trackSortChange(track, 'componentes', query.value.orden, next.orden, PC_OFFER_SORTS)
  router.replace({ query: pcOffersParams(next) })
}
const sortBy = (orden: string) => update({ ...query.value, orden: orden as PcOfferSort, pagina: 1 })
const clear = () => update(pcOffersQuery({ orden: query.value.orden }))
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) update(pcOffersWithout(query.value, chip.keys))
}
function changePage(page: number) {
  update({ ...query.value, pagina: page })
  scrollToPageTop('componentes')
}

const coverageOpen = ref(false)
const readAt = computed(() => computerLongDate(payload.value.generatedAt || null))
const offersTotal = computed(() => payload.value.sources.reduce((sum, row) => sum + row.count, 0))
const coverageRows = computed(() =>
  coverageRowsFromReads(
    payload.value.sources.map(({ id, name, count }) => ({ id, name, listings: count, ok: true })),
    { number: value => value.toLocaleString('es-UY'), date: computerLongDate }
  )
)

const FAQ: FaqItem[] = [
  {
    id: 'donde-comprar',
    question: '¿Dónde conviene comprar componentes de PC en Uruguay?',
    answer:
      'Lo nuevo, en una tienda con garantía escrita: compará el precio de la misma pieza acá antes de pagar. Lo usado, en Marketplace o Mercado Libre, viéndolo andar. El mismo modelo aparece a precios distintos según la tienda: filtrá por «Modelo» para verlos juntos.',
  },
  {
    id: 'zocalo',
    question: '¿Cómo sé si un procesador entra en mi motherboard?',
    answer:
      'Tienen que tener el mismo socket (AM4, AM5, LGA1700…) y además la motherboard tiene que reconocer esa generación, a veces con una actualización de BIOS. El armador hace esa comprobación por vos.',
    link: { label: 'Armar una PC', to: PC_BUILDER_PATH },
  },
  {
    id: 'ddr4-ddr5',
    question: '¿Puedo poner memoria DDR5 en una motherboard DDR4?',
    answer:
      'No. El encastre es distinto y la motherboard acepta un solo tipo. Mirá la etiqueta de tu memoria o el modelo de la motherboard antes de comprar, y si es una notebook buscá SO-DIMM.',
  },
]

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: PC_PARTS_PATH,
  title: 'Componentes de PC en Uruguay: nuevos y usados',
  description:
    'Placas de video, procesadores, RAM, discos y fuentes a la venta en Uruguay, nuevos y usados, con el precio de cada aviso contra la mediana.',
  crumb: 'Componentes de PC',
  parents: [
    { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
    { label: 'Computadoras usadas', path: COMPUTADORAS_PATH },
  ],
  type: 'website',
  card: { subtitle: 'De tiendas, Mercado Libre y Marketplace', tag: 'DIRECTORIO' },
  robots:
    payload.value.status !== 'ok' || pcOffersFiltered(query.value)
      ? 'noindex, follow'
      : ROBOTS_INDEXABLE,
}))
</script>
