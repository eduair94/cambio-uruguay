<!--
  La lista de computadoras con sus filtros, su orden y su vista rápida. La usan el directorio
  (components/computadoras/Directory.vue) y su página de lo que ya no se ofrece
  (composables/useClosedMode.ts): el estado es de la página (composables/useComputerDirectory.ts), acá
  se dibuja y se avisa cada cambio.
-->
<template>
  <!-- Varias raíces a propósito: cada bloque queda como hijo directo del <VContainer> de la página,
       que es donde el layout decide el ancho (DESIGN.md, «The Directory Frame Rule»). -->
  <slot name="actions" :saved-count="review.savedCount.value" :open-saved="openSaved">
    <!-- Lo guardado desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
    <DirectorySavedButton :count="review.savedCount.value" class="mb-4" @click="openSaved" />
  </slot>

  <!-- El relevamiento arranca: la página existe antes que el primer dato y lo dice, en vez de
       parecer un mercado vacío. -->
  <VAlert
    v-if="payload.status === 'preparing'"
    type="info"
    variant="tonal"
    density="comfortable"
    icon="mdi-progress-clock"
    class="mb-6"
  >
    <strong>El relevamiento está arrancando.</strong> Todavía no publicamos ningún aviso de
    computadoras usadas: el catálogo se arma con el primer barrido diario. Mientras tanto ya está
    publicado el directorio de
    <NuxtLink :to="localePath('/celulares-uruguay')">celulares</NuxtLink>.
  </VAlert>
  <VAlert
    v-else-if="payload.status === 'unavailable'"
    type="warning"
    variant="tonal"
    density="comfortable"
    icon="mdi-database-off-outline"
    class="mb-6"
  >
    No pudimos leer el catálogo en este momento. No es que no haya computadoras: es que no las
    pudimos leer. Probá de nuevo en unos minutos.
  </VAlert>

  <!--
    En el celular los filtros son un cajón que se teletransporta al body, así que vive FUERA de la
    grilla (la misma trampa que autos: adentro de la celda, Vue moría en `shouldUpdateComponent`).
    Nunca hay dos: o está el cajón, o está la columna.
  -->
  <ComputadorasFilters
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
      <ComputadorasFilters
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
        assistant="computadoras"
        :assistant-filters="chips.map(chip => chip.label)"
        @open="filtersOpen = true"
        @update:sort="sort.pick"
      />
      <DirectoryFilterChips
        :chips="chips"
        @remove="chip => apply(computerQueryWithout(query, chip.keys))"
        @clear="clear"
      />
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
        <h2 id="pc-resultados" class="cu-block-title results-title pc-anchor">
          {{ payload.total.toLocaleString('es-UY') }}
          {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          <span class="results-kind">· {{ computerTipoLabel(query.tipo) }}</span>
        </h2>
        <div class="d-flex align-center ga-3">
          <DirectorySearchAlert v-if="!closed" kind="computer-search" :filters="alertFilters" />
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
      <DirectoryUsdFilterNote>
        <template v-if="sort.value.value === 'relacion'">
          Ordenado por lo que pide contra lo que vale: sólo entran los avisos que se pudieron
          comparar (contra sus piezas o contra máquinas iguales, sin fallas declaradas y con la
          moneda escrita).
        </template>
        <template v-else-if="sort.value.value === 'ahorro'">
          Ordenado por ahorro: sólo entran las oportunidades, los avisos que piden bastante menos
          que su referencia (ver
          <NuxtLink :to="localePath(COMPUTER_OPPORTUNITIES_PATH)">cómo se eligen</NuxtLink>).
        </template>
        <template v-else-if="sort.value.value === 'cpu_nuevo'">
          Ordenado por el año del procesador: sólo entran los avisos que dicen el modelo exacto, que
          es lo que deja saber de qué año es la serie.
        </template>
        <template v-else-if="sort.value.value === 'rendimiento'">
          Ordenado por rendimiento estimado, de mejor a peor: un índice propio de 0 a 100 según las
          piezas que declara el aviso (el procesador y los gráficos pesan casi todo; la memoria y el
          disco, poco). No es un benchmark. «≈» es un procesador del que el aviso sólo dice la
          familia, y los avisos sin procesador ni placa identificados van al final.
        </template>
        <template v-else-if="showServer">
          <template v-if="sort.value.value === 'servidor'">
            Ordenado para usarla de servidor en casa: pesan el procesador (40 %), la memoria (30 %),
            el bajo consumo (20 %) y el disco (10 %).
          </template>
          <template v-else-if="sort.value.value === 'servidor_costo'">
            Ordenado por cuánto rinde contra lo que cuesta comprarla y tenerla prendida tres años.
            Sólo entran las que sirven de servidor.
          </template>
          <template v-else-if="sort.value.value === 'eficiencia'">
            Ordenado por rendimiento del procesador por cada watt.
          </template>
          El gasto de luz es una estimación nuestra, no una medición: 24 horas por día, con el
          procesador al 15 % en promedio, a $ {{ kwhAmount }} el kWh (tarifa residencial de
          <NuxtLink :to="localePath('/factura-de-ute-uruguay')">UTE</NuxtLink>).
        </template>
      </DirectoryUsdFilterNote>

      <DirectoryUnavailableNotice :review="review" />
      <DirectoryHiddenNotice
        v-if="payload.items.length"
        :items="review.hidden.items.value"
        @restore="review.hidden.remove"
        @restore-all="review.hidden.clear"
      />
      <EmptyResults
        v-if="!payload.items.length"
        art="computadoras"
        :title="
          filterCount
            ? 'Ninguna computadora con estos filtros'
            : 'No hay computadoras publicadas ahora'
        "
        :suggestions="relaxSuggestions"
        :clearable="filterCount > 1"
        noun="aviso"
        noun-plural="avisos"
        class="mb-4"
        @remove="removeChip"
        @clear="clear"
      >
        <template v-if="chips.length">
          Sacá un filtro y mirá cuántas aparecen: el precio, la RAM y el tipo son los que más
          recortan.
        </template>
        <template v-if="!closed" #actions>
          <DirectorySearchAlert kind="computer-search" :filters="alertFilters" when-found />
        </template>
      </EmptyResults>
      <AssistantCta
        v-if="!payload.items.length"
        topic="computadoras"
        :filters="chips.map(chip => chip.label)"
        class="mb-4"
      />

      <DirectoryResultsLoading
        v-if="payload.items.length"
        :busy="pending"
        label="Buscando computadoras…"
      >
        <div ref="resultsList" class="cu-listing-grid">
          <AssistantCta
            topic="computadoras"
            :filters="chips.map(chip => chip.label)"
            class="cu-feed-aside"
          />
          <FeedEdge :feed="feed" edge="top" />
          <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
          <template v-for="(item, index) in feed.items" :key="item.slug">
            <FeedAd :index="index" :feed="feed" />
            <div v-if="review.hidden.has(item.slug)" class="d-none" aria-hidden="true" />
            <ComputadorasListingCard
              v-else
              :class="{ 'cu-feed-lead': index === 0 && feed.atStart }"
              :computer="item"
              :show-performance="sort.value.value === 'rendimiento'"
              :show-server="showServer"
              :eager="index === 0 && feed.atStart"
              quick-view
              @quick-view="review.open(item.slug)"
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
      <!-- Para quien compra, repara o revende equipos: la mesa de contactos. -->
      <LeadsCta
        vertical="productos"
        :filters="{
          category: 'computadora,componente-pc',
          department: query.departamento,
        }"
        context="de computación"
        placement="computadoras-usadas"
        class="mt-6"
      />
    </template>
  </CarsSidebarLayout>
  <DirectoryReviewDialogs
    :review="review"
    :model="model"
    :offset="feed.offset"
    :item-to="computerAvisoPath"
    icon="mdi-laptop"
  />
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  COMPUTER_OPPORTUNITIES_PATH,
  COMPUTER_SORT_ITEMS,
  computerAvisoPath,
  computerFilterChips,
  computerNormalizeQuery,
  computerQueryParams,
  computerQueryWithout,
  computerTipoLabel,
  type ComputerListResponse,
  type ComputerQuery,
  type ComputerSort,
} from '~/utils/computadoras'
import { COMPUTER_KWH_UYU } from '~/utils/computerServer'

const props = defineProps<{
  query: ComputerQuery
  payload: ComputerListResponse
  /** La respuesta llegó: sin ella no se corrige la página pedida ni se cuentan los filtros. */
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: ComputerQuery] }>()

const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
// El cajón es sólo del celular: si la ventana crece con él abierto, la columna ya está a la vista.
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})
function apply(next: ComputerQuery) {
  filtersOpen.value = false
  emit('update', next)
}

const closed = useClosed()
const load = computerLoader(closed)
/** Lo que ya no se ofrece no es una oportunidad: esos dos órdenes son sólo de lo publicado. */
const sortItems = COMPUTER_SORT_ITEMS.filter(
  item => !closed || (item.value !== 'oportunidad' && item.value !== 'ahorro')
)
const sort = useClosedSort({
  items: () => sortItems,
  value: () => props.query.orden,
  pick: value => apply({ ...props.query, orden: value as ComputerSort, pagina: 1 }),
})
/** Se busca un servidor o se mira la luz: la tarjeta muestra los dos números. */
const showServer = computed(
  () =>
    props.query.servidor ||
    props.query.luzMax != null ||
    ['servidor', 'servidor_costo', 'luz', 'eficiencia'].includes(sort.value.value)
)
const kwhAmount = COMPUTER_KWH_UYU.toLocaleString('es-UY', { maximumFractionDigits: 1 })
const chips = computed(() => computerFilterChips(props.query, props.payload.facets))
const filterCount = computed(() => chips.value.length + (closed?.chips.value.length ?? 0))
const alertFilters = computed(() => computerQueryParams(props.query))
function clear() {
  closed?.clear()
  apply(computerNormalizeQuery({ orden: props.query.orden }))
}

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
  scrollToPageTop('pc-resultados')
}
// "Cargar más al bajar" (composables/useInfiniteFeed.ts): las filas recorren `feed.items`.
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<ComputerListResponse['items'][number]>({
  id: closed ? 'computadoras-cerradas' : 'computadoras',
  itemKey: item => item.slug,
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
  anchorId: 'pc-resultados',
})

/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre el aviso sin salir de la
 * lista, con anterior y siguiente, Ocultar y Guardar.
 */
const { review, model } = useComputerReview({
  all: () => feed.items,
  total: () => props.payload.total,
  resetOn: () => props.query,
})
const openSaved = () => {
  review.savedOpen.value = true
}

/** Sin resultados: cuántos avisos vuelven sacando cada filtro (sólo se cuenta en ese caso). */
const relaxSuggestions = useRelaxCounts({
  active: () => props.loaded && !props.payload.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(computerQueryWithout(props.query, keys), signal).then(response => response.total),
})
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) apply(computerQueryWithout(props.query, chip.keys))
}
</script>

<style scoped>
.results-title {
  margin: 0;
  /* El texto se parte en su columna: «Avisarme» queda a su derecha y no solo en otra fila. */
  flex: 1 1 0;
  min-width: 160px;
}
.results-kind {
  font-size: 1rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sort-select {
  max-width: 260px;
}
@media (max-width: 599px) {
  /* El H1 y los filtros puestos ya lo dicen. */
  .results-kind {
    display: none;
  }
}
.pc-anchor {
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista queda tapado
     justo después de paginar. */
  scroll-margin-top: 84px;
}
</style>
