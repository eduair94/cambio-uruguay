<!--
THESIS: cuánto se pide hoy por un panel, un inversor, una batería o un kit, y dónde está publicado.
Título, una frase, la tabla de precios por tipo y la lista con filtros; después cómo leer un aviso.
OWN-WORLD: la grilla de los directorios de avisos (cortadoras, computadoras): columna de filtros,
fichas `cu-listing-card` y paginado. Los precios instalados y los de un kit nunca se mezclan.
Los avisos los escribe sync_solar.ts una vez por día (docs/app/PANELES_SOLARES.md).
-->
<template>
  <VContainer class="sol-eq">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Paneles solares', to: localePath(SOLAR_PATH) },
        { title: 'Equipos', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <header>
      <h1 class="cu-page-title mt-0 mb-3">
        Precios de paneles solares, inversores y baterías en Uruguay
      </h1>
      <p class="mt-0 mb-2">
        Avisos de Mercado Libre y de {{ STORE_COUNT }} tiendas solares uruguayas, leídos una vez por
        día. Son precios pedidos por el equipo: la instalación se paga aparte, salvo donde el aviso
        dice que está incluida. Para contratar la obra, mirá las
        <NuxtLink :to="localePath(SOLAR_PATH)">empresas que instalan</NuxtLink>.
      </p>
      <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
        Fuentes y cobertura
      </DirectoryCoverageLink>
    </header>

    <section v-if="priceRows.length" class="my-6" aria-labelledby="sol-eq-precios">
      <h2 id="sol-eq-precios" class="cu-section-title mt-0 mb-3">Cuánto se pide hoy</h2>
      <VTable class="cu-mobile-cards sol-eq-prices">
        <caption class="text-left text-body-2 text-medium-emphasis pb-2">
          Equipos nuevos. El precio del medio parte los avisos en dos mitades; el rango deja afuera
          el cuarto más barato y el más caro.
        </caption>
        <thead>
          <tr>
            <th scope="col">Qué es</th>
            <th scope="col">Precio del medio</th>
            <th scope="col">Rango</th>
            <th scope="col">Por unidad</th>
            <th scope="col">Avisos</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in priceRows" :key="row.key">
            <td data-label="">
              <strong>{{ row.label }}</strong>
            </td>
            <td data-label="Precio del medio">{{ row.median }}</td>
            <td data-label="Rango">{{ row.range }}</td>
            <td data-label="Por unidad">{{ row.unit }}</td>
            <td data-label="Avisos">{{ row.n }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <VAlert
      v-if="payload.status === 'preparing'"
      type="info"
      variant="tonal"
      icon="mdi-progress-clock"
      class="my-6"
    >
      El primer relevamiento todavía no terminó, así que no hay avisos para mostrar. Mientras tanto,
      hay precios publicados por las empresas en el
      <NuxtLink :to="localePath(SOLAR_PATH)">directorio de instaladores</NuxtLink>.
    </VAlert>
    <VAlert
      v-else-if="payload.status === 'unavailable'"
      type="warning"
      variant="tonal"
      icon="mdi-database-off-outline"
      class="my-6"
    >
      No pudimos leer los avisos en este momento. Probá de nuevo en unos minutos.
    </VAlert>

    <!-- El cajón del celular va fuera de la grilla: se teletransporta al body. -->
    <SolarEquipmentFilters
      v-if="payload.status === 'ok' && smAndDown"
      v-model:open="filtersOpen"
      :query="query"
      :facets="payload.facets"
      :total="payload.total"
      mobile
      @apply="update"
    />
    <CarsSidebarLayout v-if="payload.status === 'ok'" class="mt-6">
      <template #filters>
        <SolarEquipmentFilters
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
          @remove="
            chip => update(solarEquipmentWithout(query, chip.keys as SolarEquipmentQueryKey[]))
          "
          @clear="clear"
        />
        <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-3">
          <h2 id="sol-eq-resultados" class="cu-block-title my-0" data-testid="solar-eq-count">
            {{ payload.total.toLocaleString('es-UY') }}
            {{ payload.total === 1 ? 'aviso' : 'avisos' }}
          </h2>
          <div class="d-flex align-center ga-3">
            <DirectorySearchAlert kind="solar-search" :filters="solarEquipmentParams(query)" />
            <VSelect
              v-if="!smAndDown"
              :model-value="query.orden"
              :items="sortItems"
              label="Ordenar"
              density="compact"
              variant="outlined"
              hide-details
              max-width="280"
              @update:model-value="sortBy"
            />
          </div>
        </div>
        <p v-if="query.orden === 'unidad'" class="text-body-2 text-medium-emphasis mt-0 mb-3">
          Sólo paneles, inversores y baterías, agrupados: el precio por W, por kW o por kWh no se
          compara entre tipos distintos.
        </p>

        <EmptyResults
          v-if="!payload.items.length"
          art="casa"
          :title="chips.length ? 'Ningún aviso con estos filtros' : 'No hay avisos ahora'"
          :suggestions="relaxSuggestions"
          :clearable="chips.length > 1"
          noun="aviso"
          noun-plural="avisos"
          @remove="removeChip"
          @clear="clear"
        >
          <template v-if="chips.length">
            El tipo de sistema y la marca sólo los tienen los avisos que los dicen en el título.
          </template>
          <template #actions>
            <DirectorySearchAlert
              kind="solar-search"
              :filters="solarEquipmentParams(query)"
              when-found
            />
          </template>
        </EmptyResults>
        <DirectoryResultsLoading v-else :busy="pending" label="Buscando equipos…">
          <div ref="resultsList" class="cu-listing-grid">
            <FeedEdge :feed="feed" edge="top" />
            <template v-for="(item, index) in feed.items" :key="item.listingId">
              <FeedAd :index="index" :feed="feed" />
              <SolarEquipmentCard :listing="item" :eager="index === 0 && feed.atStart" />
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

    <section id="como-leer" class="cu-gap-above" aria-labelledby="sol-eq-leer">
      <h2 id="sol-eq-leer" class="cu-section-title mt-0 mb-3">Cómo leer un aviso</h2>
      <BulletList>
        <li>
          <strong>La potencia y la capacidad son las del título.</strong> No las verificamos. Un
          aviso que no dice los W del panel, los kW del inversor o los kWh de la batería no entra,
          porque no se puede comparar.
        </li>
        <li>
          <strong>Kit no quiere decir instalado.</strong> Un kit va como «con instalación» sólo si
          el aviso lo dice. En los demás preguntá qué falta: estructura, protecciones, mano de obra
          y, si se conecta a la red, el trámite ante UTE.
        </li>
        <li>
          <strong>Dejamos afuera los kits de juguete.</strong> Hay avisos de «10.000 W» a menos de
          US$ 300 que prenden una lámpara y cargan un celular. También quedan afuera las luminarias,
          los cargadores, las bombas de agua y los equipos de 110 V.
        </li>
        <li>
          <strong>Un inversor simple no baja la factura.</strong> El de 12 o 24 V a 220 V saca
          corriente de una batería: sirve para una casilla o un corte de luz. No recibe paneles ni
          se conecta a la red.
        </li>
        <li>
          <strong>En una batería mirá la química.</strong> Una de gel o AGM se arruina si se
          descarga entera seguido, así que rinde menos que una de litio con los mismos kWh.
        </li>
        <li>
          <strong>No todos los precios dicen si incluyen IVA.</strong> Confirmalo antes de comparar
          una tienda con un particular.
        </li>
        <li v-if="readAt">Última lectura: {{ readAt }}. {{ LIMIT_NOTE }}</li>
      </BulletList>
    </section>

    <FaqSection :items="faq" heading="Preguntas frecuentes" :ad="false" />

    <RentalAlertDialogHost />

    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Cada fila dice cuántos avisos trajo esa fuente en la última corrida, antes de sacar los que no son equipos para una casa."
      :total="payload.coverage ? payload.coverage.listings.toLocaleString('es-UY') : ''"
      total-label="Avisos publicados"
      :total-note="readAt ? `Última lectura el ${readAt}` : undefined"
      :unavailable="
        payload.status === 'preparing'
          ? 'El primer relevamiento todavía no terminó.'
          : 'No pudimos leer los avisos en este momento.'
      "
      :sources="coverageRows"
      :notes="[LIMIT_NOTE]"
    />
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VPagination } from 'vuetify/components'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import type { FaqItem } from '~/utils/faqAnswers'
import { directoryPageCount } from '~/utils/pageWithinResults'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { SOLAR_PATH } from '~/utils/solarFormat'
import {
  SOLAR_EQ_PATH,
  SOLAR_EQ_RUN_NAMES,
  SOLAR_EQ_SORT_ITEMS,
  SOLAR_EQ_TRACKED_SORTS,
  SOLAR_EQ_TRACKED_VALUES,
  type SolarEquipment,
  type SolarEquipmentQuery,
  type SolarEquipmentQueryKey,
  type SolarEquipmentResponse,
  type SolarEquipmentSort,
  solarEquipmentChips,
  solarEquipmentDate,
  solarEquipmentEmpty,
  solarEquipmentFilterCount,
  solarEquipmentNormalize,
  solarEquipmentParams,
  solarEquipmentPriceAnswer,
  solarEquipmentPriceRows,
  solarEquipmentWithout,
} from '~/utils/solarEquipment'

definePageMeta({ wide: true })
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()
const filtersOpen = ref(false)
watch(smAndDown, mobile => {
  if (!mobile) filtersOpen.value = false
})

const query = computed<SolarEquipmentQuery>(() =>
  solarEquipmentNormalize(route.query as Record<string, unknown>)
)
const load = (next: SolarEquipmentQuery, signal?: AbortSignal) =>
  $fetch<SolarEquipmentResponse>('/api/solar/equipos', {
    query: solarEquipmentParams(next),
    signal,
  })
const { data, pending } = await useAsyncData('solar-equipos', () => load(query.value), {
  watch: [query],
})
const payload = computed(() => data.value ?? solarEquipmentEmpty(query.value, 'unavailable'))

const pageCount = computed(() => directoryPageCount(payload.value.total, payload.value.perPage))
usePageWithinResults({
  page: () => query.value.pagina,
  total: () => (data.value && !pending.value ? data.value.total : null),
  perPage: () => payload.value.perPage,
  param: 'pagina',
})
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<SolarEquipment>({
  id: 'solar-equipos',
  itemKey: item => item.listingId,
  list: resultsList,
  items: () => payload.value.items,
  page: () => query.value.pagina,
  pageCount: () => pageCount.value,
  perPage: () => payload.value.perPage,
  resetKey: () => JSON.stringify(solarEquipmentParams({ ...query.value, pagina: 1 })),
  fetchPage: (page, signal) =>
    load({ ...query.value, pagina: page }, signal).then(response => response.items),
  enabled: () => payload.value.items.length > 0,
  goToPage: changePage,
  anchorId: 'sol-eq-resultados',
})

const sortItems = [...SOLAR_EQ_SORT_ITEMS]
const chips = computed(() => solarEquipmentChips(query.value, payload.value.facets))
const relaxSuggestions = useRelaxCounts({
  active: () => !!data.value && !payload.value.items.length,
  chips: () => chips.value,
  count: (keys, signal) =>
    load(solarEquipmentWithout(query.value, keys as SolarEquipmentQueryKey[]), signal).then(
      response => response.total
    ),
})

const track = useTrack()
/** La página no es un filtro: paginar no cuenta como «cambió un filtro». */
const tracked = (next: SolarEquipmentQuery) => solarEquipmentParams({ ...next, pagina: 1 })
function update(next: SolarEquipmentQuery) {
  filtersOpen.value = false
  trackFilterChanges(track, 'solar', tracked(query.value), tracked(next), {
    values: SOLAR_EQ_TRACKED_VALUES,
  })
  trackSortChange(track, 'solar', query.value.orden, next.orden, SOLAR_EQ_TRACKED_SORTS)
  router.replace({ query: solarEquipmentParams(next) })
}
const sortBy = (orden: string) =>
  update({ ...query.value, orden: orden as SolarEquipmentSort, pagina: 1 })
const clear = () => update(solarEquipmentNormalize({ orden: query.value.orden }))
function removeChip(key: string) {
  const chip = chips.value.find(item => item.key === key)
  if (chip) update(solarEquipmentWithout(query.value, chip.keys))
}
function changePage(page: number) {
  update({ ...query.value, pagina: page })
  scrollToPageTop('sol-eq-resultados')
}

// ── Lo que dicen los datos ─────────────────────────────────────────────────
/** Todas las fuentes menos Mercado Libre. */
const STORE_COUNT = Object.keys(SOLAR_EQ_RUN_NAMES).length - 1
const LIMIT_NOTE =
  'Es lo que se publica en estas fuentes, no todo el mercado: muchas empresas solares venden sin publicar precios.'
const priceRows = computed(() => solarEquipmentPriceRows(payload.value.coverage))
const readAt = computed(() => solarEquipmentDate(payload.value.coverage?.generatedAt))
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (payload.value.coverage?.runs ?? []).map(run => ({
      id: run.key,
      name: SOLAR_EQ_RUN_NAMES[run.key] ?? run.key,
      listings: run.listings,
      ok: run.ok,
    })),
    { number: value => value.toLocaleString('es-UY'), date: solarEquipmentDate }
  )
)

const faq = computed<FaqItem[]>(() => [
  {
    id: 'precio-panel',
    question: '¿Cuánto sale un panel solar en Uruguay?',
    answer: solarEquipmentPriceAnswer(payload.value.coverage),
  },
  {
    id: 'que-inversor',
    question: '¿Qué inversor necesito: conectado a la red, híbrido o aislado?',
    answer:
      'Si tenés UTE y querés bajar la factura, el conectado a la red. Si además querés tener luz en un corte, el híbrido con una batería. Si no llega la línea eléctrica, el aislado, que siempre va con baterías. No son intercambiables: un inversor conectado a la red no funciona sin ella.',
  },
  {
    id: 'comprar-por-mi-cuenta',
    question: '¿Puedo comprar los equipos y conectarlos por mi cuenta?',
    answer:
      'Podés comprarlos, pero para conectarlos a la red el trámite ante UTE lo presenta una firma o técnico instalador categoría A o B. Antes de comprar, preguntale a quien vaya a firmar si acepta ese equipo. Un sistema aislado, que no toca la red, no lleva ese trámite.',
  },
])

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
const CANONICAL = `https://cambio-uruguay.com${SOLAR_EQ_PATH}`
const TITLE = 'Precio de paneles solares en Uruguay'
const DESCRIPTION =
  'Paneles, inversores, baterías y kits solares publicados en Mercado Libre y tiendas de Uruguay, con el precio por watt, por kW y por kWh para comparar.'

defineOgImageComponent('Cambio', {
  title: TITLE,
  subtitle: 'Paneles, inversores, baterías y kits publicados en Uruguay',
  tag: 'DIRECTORIO',
})
useSeoMeta({
  title: `${TITLE} | Cambio Uruguay`,
  description: DESCRIPTION,
  ogTitle: TITLE,
  ogDescription: DESCRIPTION,
  ogType: 'website',
  ogUrl: CANONICAL,
  twitterCard: 'summary_large_image',
  twitterTitle: TITLE,
  twitterDescription: DESCRIPTION,
  robots: () =>
    payload.value.status !== 'ok' ||
    solarEquipmentFilterCount(query.value) ||
    query.value.pagina > 1 ||
    query.value.orden !== SOLAR_EQ_SORT_ITEMS[0]!.value
      ? 'noindex, follow'
      : ROBOTS_INDEXABLE,
})
// El FAQPage lo emite FaqSection.
useHead({
  link: [{ rel: 'canonical', href: CANONICAL }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: TITLE,
            description: DESCRIPTION,
            url: CANONICAL,
            inLanguage: 'es-UY',
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com/',
              },
              directoriosHubListItem(2),
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Paneles solares',
                item: `https://cambio-uruguay.com${SOLAR_PATH}`,
              },
              { '@type': 'ListItem', position: 4, name: 'Equipos', item: CANONICAL },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.sol-eq a:not([class]) {
  color: rgb(var(--v-theme-link));
}
.sol-eq-prices td {
  font-variant-numeric: tabular-nums;
}
</style>
