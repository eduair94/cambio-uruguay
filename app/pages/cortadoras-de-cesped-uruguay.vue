<!--
THESIS: Quien busca con qué cortar el pasto compara tres mercados que nadie junta: la cortadora de
empuje del súper, el tractor de la casa de jardín y lo usado de Facebook. Esta página los pone en una
sola lista, con lo que dice cada aviso (motor, potencia, ancho de corte) y cuánto se pide hoy por cada
tipo de máquina, así el «¿esto es caro?» tiene contra qué compararse.
OWN-WORLD: La forma de /autos-usados-uruguay, /motos-usadas-uruguay y /computadoras-usadas-uruguay
(migas, H1, cuántos avisos y cuándo se leyeron, columna de filtros, grilla de tarjetas), más una
franja con el precio típico de cada tipo y motor, que es el dato propio de este directorio.
FAMILY: Sólo español, como autos, motos y computadoras: el canonical es literal, sin prefijo de idioma.
-->
<template>
  <VContainer class="cc-hub py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Cortadoras de césped' },
      ]"
      class="px-0 pb-2"
    />

    <header class="mb-6">
      <h1 class="cc-title cu-page-title">Tractores y cortadoras de césped en Uruguay</h1>
      <DirectoryLead>
        Tractores cortacésped, cortadoras de empuje y robots publicados en Mercado Libre, Facebook
        Marketplace y tiendas uruguayas de jardín y herramientas, nuevos y usados, con lo que dice
        cada aviso: motor, potencia y ancho de corte. Son precios
        <strong>pedidos en avisos</strong>, no precios de venta cerrados.
        <template v-if="payload.status === 'ok' && payload.total > 0">
          {{ leadCount }}
        </template>
        <template #links>
          <!-- De dónde salen los avisos y cuántos trajo cada fuente, en un popup: «Cómo leer estos
           datos» queda debajo de una lista que crece al bajar. -->
          <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
        </template>
      </DirectoryLead>
    </header>

    <!-- Los tres tipos a un toque: es la primera pregunta de quien llega («¿tractor o cortadora?»),
         y en el celular el panel de filtros es un cajón cerrado. -->
    <div class="cc-kinds d-flex flex-wrap ga-2 mb-6 cu-actions" data-testid="cc-kinds">
      <VBtn
        v-for="kind in CORTACESPED_KINDS"
        :key="kind"
        :variant="query.tipo === kind ? 'flat' : 'outlined'"
        :color="query.tipo === kind ? 'primary' : undefined"
        size="small"
        :prepend-icon="CORTACESPED_KIND_ICON[kind]"
        :aria-label="CORTACESPED_KIND_PLURAL[kind]"
        :aria-pressed="query.tipo === kind"
        @click="applyShortcut(query.tipo === kind ? {} : { tipo: kind })"
      >
        {{ CORTACESPED_KIND_SHORT[kind] }}
      </VBtn>
    </div>

    <!-- El precio típico de cada tipo y motor: la mediana de lo que se pide, con su rango del medio.
         Sale del resumen de la corrida (sólo filas publicadas, nuevo y usado nunca mezclados). -->
    <section v-if="summaryTiles.length" class="mb-4 mb-sm-8" aria-labelledby="cc-precios">
      <h2 id="cc-precios" class="cc-section-title">Cuánto se pide hoy por cada tipo</h2>
      <div id="cc-tiles" class="cc-tiles" :class="{ 'is-folded': !tilesOpen }">
        <VBtn
          v-for="tile in summaryTiles"
          :key="tile.key"
          :variant="tile.active ? 'tonal' : 'outlined'"
          :color="tile.active ? 'primary' : undefined"
          height="auto"
          class="cc-tile"
          :aria-pressed="tile.active"
          @click="applyShortcut(tile.active ? {} : tile.params)"
        >
          <span class="cc-tile__label">{{ tile.label }}</span>
          <span class="cc-tile__value">{{ tile.median }}</span>
          <span class="cc-tile__range">{{ tile.range }}</span>
          <span class="cc-tile__n">{{ tile.n }}</span>
        </VBtn>
      </div>
      <VBtn
        v-if="!tilesOpen && summaryTiles.length > 2"
        variant="text"
        size="small"
        class="cc-tiles__more"
        aria-expanded="false"
        aria-controls="cc-tiles"
        @click="tilesOpen = true"
        >Ver los {{ summaryTiles.length }} tipos</VBtn
      >
      <p class="price-note price-note--tiles" :class="{ 'is-folded': !tilesOpen }">
        Mediana de los precios pedidos por máquinas <strong>nuevas</strong>, y entre paréntesis la
        mitad del medio de los avisos. Tocá un tipo para ver sus avisos.
      </p>
    </section>

    <VAlert
      v-if="payload.status === 'preparing'"
      type="info"
      variant="tonal"
      density="comfortable"
      icon="mdi-progress-clock"
      class="mb-6"
    >
      <strong>El relevamiento está arrancando.</strong> Todavía no publicamos ningún aviso de
      cortadoras ni tractores: el directorio se arma con el primer barrido diario. Mientras tanto ya
      está publicado el directorio de
      <NuxtLink :to="localePath('/equipar-casa-uruguay')">equipar la casa</NuxtLink>.
    </VAlert>
    <VAlert
      v-else-if="payload.status === 'unavailable'"
      type="warning"
      variant="tonal"
      density="comfortable"
      icon="mdi-database-off-outline"
      class="mb-6"
    >
      No pudimos leer el directorio en este momento. No es que no haya cortadoras: es que no las
      pudimos leer. Probá de nuevo en unos minutos.
    </VAlert>

    <!-- En el celular los filtros son un cajón que se teletransporta al body, así que vive FUERA de
         la grilla (la misma trampa que autos). Nunca hay dos: o el cajón, o la columna. -->
    <CortacespedFilters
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
        <CortacespedFilters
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
          @update:sort="value => update({ ...query, orden: value as CortacespedSort, pagina: 1 })"
        />
        <DirectoryFilterChips
          :chips="chips"
          @remove="chip => update(cortacespedQueryWithout(query, chip.keys))"
          @clear="update(cortacespedNormalizeQuery({ orden: query.orden }))"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 id="cc-resultados" class="results-title cc-anchor">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
            <span class="results-kind">· {{ cortacespedListLabel(query) }}</span>
          </h2>
          <!-- Lo guardado desde la vista rápida (modo repaso, docs/app/MODO_REPASO.md). -->
          <DirectorySavedButton
            :count="review.savedCount.value"
            class="cu-trail"
            @click="review.savedOpen.value = true"
          />
          <VSelect
            v-if="!smAndDown"
            :model-value="query.orden"
            :items="sortItems"
            label="Ordenar"
            density="compact"
            variant="outlined"
            hide-details
            class="sort-select"
            @update:model-value="value => update({ ...query, orden: value, pagina: 1 })"
          />
        </div>
        <p class="price-note" :class="{ 'price-note--list': !sortNote }">
          El filtro de precio va en dólares: es la única escala en la que un aviso en pesos y uno en
          dólares se pueden comparar. Cada aviso se muestra en su propia moneda.
          <template v-if="sortNote">{{ sortNote }}</template>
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
          art="casa"
          :title="
            chips.length
              ? 'Ninguna máquina con estos filtros'
              : 'No hay cortadoras publicadas ahora'
          "
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          class="mb-4"
          @remove="removeChip"
          @clear="update(cortacespedNormalizeQuery({ orden: query.orden }))"
        >
          <template v-if="chips.length">
            Sacá un filtro y mirá cuántas aparecen: el ancho de corte y la potencia sólo los cumplen
            los avisos que los declaran.
          </template>
        </EmptyResults>

        <DirectoryResultsLoading v-else :busy="pending" label="Buscando cortadoras…">
          <div ref="resultsList" class="cc-grid">
            <FeedEdge :feed="feed" edge="top" />
            <!-- Un aviso oculto deja un elemento vacío: la ventana del scroll cuenta uno por aviso. -->
            <template v-for="(item, index) in feed.items" :key="item.listingId">
              <FeedAd :index="index" :feed="feed" />
              <div v-if="review.hidden.has(item.listingId)" class="d-none" aria-hidden="true" />
              <CortacespedListingCard
                v-else
                :listing="item"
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
      :model="cortacespedQuickView"
      :offset="feed.offset"
      icon="mdi-mower"
    />

    <!-- ── Cómo elegir ────────────────────────────────────────────────────── -->
    <section class="hub-section">
      <h2 class="cu-section-title">Cómo elegir: tractor, cortadora o robot</h2>
      <ul class="guide-list">
        <li>
          <strong>Hasta unos 300 m² de pasto</strong> alcanza con una cortadora eléctrica con cable
          o a batería, de 32 a 40 cm de corte. Es lo más barato y lo más liviano; la de cable pide
          un enchufe cerca y un alargue.
        </li>
        <li>
          <strong>De 300 a 1.500 m²</strong> la de empuje a nafta (o a batería grande) de 46 a 53
          cm. Si el terreno tiene pendiente o es grande, una <strong>autopropulsada</strong> ahorra
          el esfuerzo de empujarla.
        </li>
        <li>
          <strong>Desde unos 2.000 m²</strong> conviene un <strong>tractor cortacésped</strong>:
          corta de 76 a 107 cm por pasada. Uno de <strong>giro cero</strong> esquiva árboles y
          canteros sin maniobrar, y cuesta bastante más.
        </li>
        <li>
          <strong>Un robot</strong> corta solo, todos los días, dentro de un cable perimetral o con
          GPS. Sirve para un césped prolijo y parejo; no para pasto alto ni terrenos con mucha
          pendiente.
        </li>
        <li>
          <strong>Usada</strong>: pedí verla arrancar en frío, mirá que la cuchilla no esté torcida
          (vibra) y, en una a batería, preguntá cuántos años tiene la batería, que es lo más caro de
          reponer.
        </li>
      </ul>
    </section>

    <!-- ── Cómo leer estos datos ──────────────────────────────────────────── -->
    <section id="como-leer" class="hub-section">
      <h2 class="cu-section-title">Cómo leer estos datos</h2>
      <ul class="guide-list">
        <li>
          Son precios <strong>pedidos</strong> en avisos vigentes, no precios de venta cerrados.
        </li>
        <li>
          <strong>Motor, potencia, ancho de corte y extras son lo que dice el aviso</strong>, leídos
          del título y, en las tiendas, de su descripción. No los verificamos, y una máquina que no
          los declara no entra en ese filtro.
        </li>
        <li>
          <strong>Los repuestos no son máquinas.</strong> Muchos avisos de repuestos se titulan
          «Tractor corta césped polea» o «Corta césped tapón de nafta»: se descartan por lo que
          nombran y por un precio mínimo por tipo, y por eso el precio típico de una usada no lo
          arrastra un repuesto de $ 500.
        </li>
        <li>
          Desmalezadoras y bordeadoras quedan afuera: cortan bordes y pasto alto, no un césped.
        </li>
        <li>
          No publicamos el nombre ni el teléfono del vendedor particular: el enlace va al aviso
          original, que se abre en otra pestaña.
        </li>
        <li v-if="sourcesLine">
          Fuentes leídas en la última corrida: {{ sourcesLine }}. {{ COVERAGE_LIMIT_NOTE }}
        </li>
      </ul>
    </section>

    <!-- ── Seguí con el detalle ───────────────────────────────────────────── -->
    <section class="hub-section">
      <h2 class="cu-section-title">Seguí con el detalle</h2>
      <VRow dense>
        <VCol cols="12" md="6">
          <VCard variant="outlined" :to="localePath('/equipar-casa-uruguay')" class="pa-4 h-100">
            <p class="card-title">Qué sale equipar una casa en Uruguay</p>
            <p class="card-text">
              Heladera, lavarropas, colchón y el resto: el precio de cada cosa nueva y usada, y la
              cuenta de la casa entera.
            </p>
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="outlined" :to="localePath('/tiendas-online-uruguay')" class="pa-4 h-100">
            <p class="card-title">Tiendas online de Uruguay</p>
            <p class="card-text">
              Desde cuándo existe cada tienda, qué dicen de ella y dónde más aparece, antes de
              comprarle.
            </p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- :ad="false": el directorio ya lleva su unidad en la grilla. -->
    <FaqSection
      :items="faq"
      heading="Preguntas frecuentes"
      :expanded="true"
      :ad="false"
      class="mb-8"
    />

    <VAlert type="info" variant="tonal" density="comfortable" icon="mdi-scale-balance">
      Esto es una comparación de precios pedidos en avisos públicos, con su fecha. No es una
      tasación ni una recomendación de compra, y no dice si una máquina anda.
    </VAlert>
    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Son precios pedidos en avisos vigentes, no precios de venta cerrados. Cada fila dice cuántos avisos trajo esa fuente en la última corrida."
      :total="payload.coverage ? payload.coverage.listings.toLocaleString('es-UY') : ''"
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
  </VContainer>
</template>

<script setup lang="ts">
import { directoryPageCount } from '~/utils/pageWithinResults'
import { VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  CORTACESPED_KIND_ICON,
  CORTACESPED_KIND_PLURAL,
  CORTACESPED_KIND_SHORT,
  CORTACESPED_KINDS,
  CORTACESPED_PATH,
  CORTACESPED_RUN_NAMES,
  CORTACESPED_SORT_ITEMS,
  cortacespedEmptyList,
  cortacespedFilterChips,
  cortacespedFiltered,
  cortacespedListLabel,
  cortacespedLongDate,
  cortacespedMoney,
  cortacespedNormalizeQuery,
  cortacespedPrecioTipicoAnswer,
  cortacespedQueryParams,
  cortacespedQueryWithout,
  cortacespedSourcesLine,
  type CortacespedListResponse,
  type CortacespedQuery,
  type CortacespedSort,
  CORTACESPED_TRACKED_SORTS,
  CORTACESPED_TRACKED_VALUES,
} from '~/utils/cortacesped'
import { cortacespedListingMark, cortacespedQuickView } from '~/utils/cortacespedQuickView'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco, como autos (`.container_custom--wide`).
definePageMeta({ wide: true })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})

const query = computed<CortacespedQuery>(() =>
  cortacespedNormalizeQuery(route.query as Record<string, unknown>)
)

// Server-rendered: los precios tienen que estar en el HTML que lee el buscador.
const { data, pending } = await useAsyncData(
  'cortacesped-directorio',
  () =>
    $fetch<CortacespedListResponse>('/api/cortacesped', {
      query: cortacespedQueryParams(query.value),
    }),
  { watch: [query] }
)

/** La respuesta con la forma vacía como piso: la página TIENE que renderizar aunque el job nunca haya corrido. */
const payload = computed<CortacespedListResponse>(
  () => data.value ?? cortacespedEmptyList(query.value, 'unavailable')
)

const pageCount = computed(() => directoryPageCount(payload.value.total, payload.value.perPage))
// Pasado el final (un enlace viejo, ?pagina=99999) va a la última página que existe.
usePageWithinResults({
  page: () => query.value.pagina,
  total: () => (data.value && !pending.value ? data.value.total : null),
  perPage: () => payload.value.perPage,
  param: 'pagina',
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<CortacespedListResponse['items'][number]>({
  id: 'cortacesped',
  itemKey: item => item.listingId,
  list: resultsList,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => JSON.stringify(cortacespedQueryParams({ ...query.value, pagina: 1 })),
  fetchPage: (page, signal) =>
    $fetch<CortacespedListResponse>('/api/cortacesped', {
      query: cortacespedQueryParams({ ...query.value, pagina: page }),
      signal,
    }).then(response => response.items),
  enabled: () => payload.value.items.length > 0,
  goToPage: changePage,
  anchorId: 'cc-resultados',
})

/*
 * Vista rápida con modo repaso (docs/app/MODO_REPASO.md): la foto abre la máquina sin salir de la
 * lista, con anterior y siguiente, Ocultar y Guardar. No hay ficha propia: los guardados llevan al
 * aviso original.
 */
const review = useDirectoryReview<CortacespedListResponse['items'][number]>({
  feed: 'cortadoras',
  all: () => feed.items,
  total: () => payload.value.total,
  keyOf: listing => listing.listingId,
  snapshot: cortacespedListingMark,
  cardAttribute: 'data-listing-id',
  resetOn: query,
})

const readAt = computed(() => cortacespedLongDate(payload.value.coverage?.generatedAt || null))
const sortItems = [...CORTACESPED_SORT_ITEMS]
const chips = computed(() => cortacespedFilterChips(query.value, payload.value.facets))
const relaxSuggestions = useRelaxCounts({
  active: () => !!data.value && !payload.value.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    $fetch<CortacespedListResponse>('/api/cortacesped', {
      query: cortacespedQueryParams(cortacespedQueryWithout(query.value, keys)),
      signal,
    }).then(response => response.total),
})
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) update(cortacespedQueryWithout(query.value, chip.keys))
}

/** «Hoy hay N avisos», y «con estos filtros» sólo cuando hay alguno puesto. */
const leadCount = computed(() => {
  const total = payload.value.total
  const noun = total === 1 ? 'aviso' : 'avisos'
  const filtered = chips.value.length ? ' con estos filtros' : ''
  const read = readAt.value ? `, última lectura el ${readAt.value}` : ''
  return `Hoy hay ${total.toLocaleString('es-UY')} ${noun}${filtered}${read}.`
})

const sourcesLine = computed(() => cortacespedSourcesLine(payload.value.coverage))
/** Lo mismo en «Cómo leer estos datos» y en el popup de fuentes: se escribe una vez. */
const COVERAGE_LIMIT_NOTE =
  'Ninguna declara haber leído todo el mercado, así que el conteo es de avisos vistos y no de máquinas en venta en Uruguay.'

// «Fuentes y cobertura» (components/directory/CoverageDialog.vue): una fila por fuente que la
// corrida leyó, con los avisos que trajo. La corrida no publica la fecha de cada fuente.
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (payload.value.coverage?.runs ?? []).map(run => ({
      id: run.key,
      name: CORTACESPED_RUN_NAMES[run.key] ?? run.key,
      listings: run.listings,
      ok: run.ok,
    })),
    { number: value => value.toLocaleString('es-UY'), date: cortacespedLongDate }
  )
)

const SORT_NOTES: Partial<Record<CortacespedSort, string>> = {
  corte: 'Ordenado por ancho de corte: sólo entran los avisos que lo declaran.',
  potencia: 'Ordenado por potencia: sólo entran los avisos que la declaran.',
  descuento: 'Ordenado por descuento: sólo entran los avisos con un precio anterior tachado.',
}
const sortNote = computed(() => SORT_NOTES[query.value.orden] ?? '')

/**
 * Una tarjeta por tipo y motor con precio de máquinas nuevas (sin el grupo «motor sin declarar», que
 * no describe ninguna máquina). Tocarla filtra la lista por ese tipo y motor.
 */
const summaryTiles = computed(() =>
  (payload.value.coverage?.summary ?? [])
    .filter(row => row.newMedianUyu && row.newP25Uyu && row.newP75Uyu && row.variant !== 'sin-dato')
    .map(row => {
      const params: Record<string, string> = { tipo: row.kind }
      if (row.kind === 'cortadora') params.motor = row.variant
      if (row.variant === 'zero-turn') params.giroCero = '1'
      const active =
        query.value.tipo === row.kind &&
        (row.kind !== 'cortadora' || query.value.motor === row.variant) &&
        (row.variant !== 'zero-turn' || query.value.giroCero)
      const label =
        row.kind === 'cortadora'
          ? `Cortadora ${row.label.toLowerCase().replace(/ \(helicoidal\)$/, '')}`
          : row.kind === 'robot'
            ? 'Robot cortacésped'
            : row.variant === 'zero-turn'
              ? 'Tractor de giro cero'
              : row.label
      return {
        key: `${row.kind}-${row.variant}`,
        label,
        median: cortacespedMoney(row.newMedianUyu!, 'UYU'),
        range: `(${cortacespedMoney(row.newP25Uyu!, 'UYU')} a ${cortacespedMoney(row.newP75Uyu!, 'UYU')})`,
        n: `${row.newN.toLocaleString('es-UY')} ${row.newN === 1 ? 'aviso' : 'avisos'}`,
        params,
        active,
      }
    })
)

/** En el celular los siete precios ocupaban 440 px antes de la lista: se ven dos y el resto a un toque. */
const tilesOpen = ref(false)

const track = useTrack()
/** La página no es un filtro: sin esto, paginar contaría como «cambió un filtro». */
const trackedParams = (next: CortacespedQuery) => {
  const { pagina: _pagina, ...rest } = cortacespedQueryParams(next)
  return rest
}
function update(next: CortacespedQuery) {
  filtersOpen.value = false
  // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
  // una lista fija; y el orden, si cambió (utils/directoryFilterTracking.ts). La carga de la página
  // no pasa, así que no cuenta.
  trackFilterChanges(track, 'cortacesped', trackedParams(query.value), trackedParams(next), {
    values: CORTACESPED_TRACKED_VALUES,
  })
  trackSortChange(track, 'cortacesped', query.value.orden, next.orden, CORTACESPED_TRACKED_SORTS)
  router.replace({ query: cortacespedQueryParams(next) })
}

function changePage(page: number) {
  update({ ...query.value, pagina: page })
  scrollToPageTop('cc-resultados')
}

/** Un atajo reemplaza los filtros, conserva el orden y sube a la lista. */
function applyShortcut(params: Record<string, string>) {
  update(cortacespedNormalizeQuery({ ...params, orden: query.value.orden }))
  scrollToPageTop('cc-resultados')
}

// Las respuestas se calculan de los MISMOS datos que la página imprime, así el texto visible y el
// schema.org no pueden divergir.
const faq = computed<FaqItem[]>(() => [
  {
    id: 'cc-precio-tipico',
    question: '¿Cuánto sale una cortadora de césped en Uruguay?',
    answer: cortacespedPrecioTipicoAnswer(payload.value.coverage),
  },
  {
    id: 'cc-tractor-o-cortadora',
    question: '¿Me conviene un tractor cortacésped o una cortadora de empuje?',
    answer:
      'Depende del tamaño del terreno. Hasta unos 1.500 m² alcanza una cortadora de empuje (eléctrica para lo chico, a nafta o a batería para lo más grande); desde unos 2.000 m² un tractor cortacésped corta de 76 a 107 cm por pasada y ahorra horas. En el medio, una cortadora autopropulsada de 51 a 53 cm es lo que más se usa.',
  },
  {
    id: 'cc-nafta-o-bateria',
    question: '¿Nafta, eléctrica o a batería?',
    answer:
      'La eléctrica con cable es la más barata y la más liviana, pero necesita un enchufe y un alargue. La de batería es silenciosa y no tiene cable, y lo que más cuesta reponer es la batería. La de nafta es la que más rinde en terrenos grandes o pasto alto, a cambio de ruido, combustible y mantenimiento (aceite, bujía, filtro).',
  },
  {
    id: 'cc-precio-pedido',
    question: '¿Estos precios son de venta o de aviso?',
    answer:
      'Son precios pedidos en avisos vigentes de Mercado Libre, Facebook Marketplace y tiendas uruguayas, no precios de venta cerrados. Los repuestos se descartan por lo que nombran y por un precio mínimo por tipo de máquina.',
  },
  {
    id: 'cc-usada',
    question: '¿Qué mirar antes de comprar una cortadora usada?',
    answer:
      'Pedí verla arrancar en frío y cortar un poco de pasto. Mirá que la cuchilla no esté torcida (la máquina vibra), que no tire humo azul (quema aceite) y que las ruedas giren parejas. En una a batería, preguntá cuántos años tiene la batería; en un tractor, el estado de las correas y del plato de corte.',
  },
])

// ── SEO ────────────────────────────────────────────────────────────────────
// Absoluto y literal, nunca con localePath: esta familia es sólo en español.
const CANONICAL = `https://cambio-uruguay.com${CORTACESPED_PATH}`
const TITLE = 'Tractores y cortadoras de césped en Uruguay'
const DESCRIPTION =
  'Tractores cortacésped, cortadoras y robots nuevos y usados de Mercado Libre, Facebook y tiendas de Uruguay, con motor, corte y precio típico por tipo.'

defineOgImageComponent('Cambio', {
  title: TITLE,
  subtitle: 'Nuevos y usados, con el precio típico de cada tipo',
  tag: 'JARDÍN · PRECIOS',
})

useSeoMeta({
  title: `${TITLE} | Cambio Uruguay`,
  description: DESCRIPTION,
  ogTitle: TITLE,
  ogDescription: DESCRIPTION,
  ogType: 'website',
  ogUrl: CANONICAL,
  twitterCard: 'summary_large_image',
  // Cada combinación de filtros es una copia fina de esta página: sólo la URL base se indexa.
  robots: () => (cortacespedFiltered(query.value) ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

// El FAQPage lo emite FaqSection: no se repite acá.
useHead(() => ({
  link: [{ rel: 'canonical', href: CANONICAL }],
  meta: [
    {
      name: 'keywords',
      content:
        'cortadora de cesped uruguay, tractor cortacesped uruguay, cortadora de pasto precio, cortadora de cesped usada, robot cortacesped uruguay',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', name: TITLE, description: DESCRIPTION, url: CANONICAL },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              directoriosHubListItem(2),
              { '@type': 'ListItem', position: 3, name: 'Cortadoras de césped', item: CANONICAL },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.cc-grid {
  display: grid;
  /* En el celular la ficha es una fila a todo el ancho; desde 600 px, tarjetas con foto. */
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
@media (min-width: 600px) {
  .cc-grid {
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 16px;
  }
}
/* Rol Display de DESIGN.md (el idiom .hero-title). */
.cc-title {
  margin: 0 0 8px;
}
.cc-section-title {
  margin: 0 0 12px;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.3;
}
/* El precio típico: una grilla de cifras que se tocan, con la tipografía tabular de las tarjetas de
   precio del sitio. Botones de verdad (filtran la lista), no tarjetas con enlace. */
.cc-tiles {
  display: grid;
  /* Dos por fila desde 320 px: una por fila apilaba siete tarjetas antes de la lista. */
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 140px), 1fr));
  gap: 8px;
}
.cc-tiles__more {
  display: none;
}
@media (max-width: 599px) {
  .cc-tiles.is-folded > :nth-child(n + 3),
  .price-note--tiles.is-folded,
  /* El H1, los botones y los filtros puestos ya lo dicen; el panel dice que el precio va en USD. */
  .results-kind,
  .price-note--list {
    display: none;
  }
  /* Sin ícono, los tres tipos entran en un renglón. */
  .cc-kinds :deep(.v-btn__prepend) {
    display: none;
  }
  .cc-tiles__more {
    display: inline-grid;
    min-height: 44px;
    margin-inline-start: -8px;
    padding-inline: 8px;
    text-transform: none;
    letter-spacing: normal;
  }
}
/* Un VBtn por tarjeta (filtra la lista): el contenido en columna y alineado a la izquierda, y el
   borde fino de las tarjetas del sitio en vez del currentColor del variant outlined. Arriba y no al medio: con una
   etiqueta de dos renglones, las vecinas quedaban corridas. */
.cc-tile {
  align-items: start;
  justify-content: flex-start;
  padding: 12px;
  border-radius: 12px;
  text-align: left;
  text-transform: none;
  letter-spacing: normal;
  white-space: normal;
}
.cc-tile.v-btn--variant-outlined {
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.cc-tile :deep(.v-btn__content) {
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  width: 100%;
  white-space: normal;
}
.cc-tile__label {
  font-size: 0.8rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.cc-tile__value {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.cc-tile__range,
.cc-tile__n {
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.price-note {
  margin: 0 0 12px;
  font-size: 0.8rem;
  max-width: 72ch;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.price-note--tiles {
  margin: 8px 0 0;
}
.results-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 500;
}
.results-kind {
  font-size: 1rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sort-select {
  max-width: 260px;
}
.hub-section {
  margin-top: var(--cu-section-gap);
}
.hub-section h2 {
  margin: 0 0 12px;
}
.guide-list {
  margin: 0;
  padding-left: 20px;
  max-width: 76ch;
}
.guide-list li {
  margin-top: 8px;
}
.cc-anchor {
  /* La barra del sitio es fixed (65 px): sin este margen el encabezado de la lista queda tapado. */
  scroll-margin-top: 84px;
}
.card-title {
  margin: 0;
  font-weight: 700;
}
.card-text {
  margin: 6px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
