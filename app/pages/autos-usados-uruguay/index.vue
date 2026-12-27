<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Autos usados' },
      ]"
      class="px-0 mb-2"
    />
    <!-- Los bloques de acá adentro quedan como hijos directos del contenedor (Directory.vue). -->
    <CarsDirectory
      :query="query"
      :data="data"
      :failed="failed"
      :searching="searching"
      @update="update"
    >
      <template #header>
        <h1 class="cu-page-title mb-2">Autos usados en venta en Uruguay</h1>
        <DirectoryLead>
          Los avisos de autos usados de Mercado Libre, Facebook Marketplace, Clasiautos y las webs
          de automotoras en un solo buscador, con el precio en dólares, los kilómetros y la
          comparación contra autos iguales.
          <template v-if="data">
            Hoy hay {{ data.coverage.listings.toLocaleString('es-UY') }} avisos vigentes; última
            lectura el {{ formatCarDate(data.coverage.lastReadAt) }}. {{ marketLead }}
          </template>
          <template #links>
            <!-- De dónde salen los avisos y cuántos aporta cada fuente, en un popup: la sección «Cómo
             leer estos datos» queda debajo de una lista que crece al bajar. -->
            <DirectoryCoverageLink anchor="como-leer" short="Fuentes" @open="coverageOpen = true">
              Fuentes y cobertura
            </DirectoryCoverageLink>
            <DirectoryClosedLink page="autos" />
            <OwnVideoLink page="/autos-usados-uruguay" short />
          </template>
        </DirectoryLead>
      </template>

      <CarsDirectoryMarket
        v-if="market || browseFacets"
        :summary="market"
        :facets="browseFacets"
        :total="data?.coverage.listings ?? null"
        @apply="applyShortcut"
      />

      <section v-if="data?.coverage.models.length" class="cu-gap-above">
        <h2 class="cu-section-title mb-3">Precios por modelo</h2>
        <p class="text-body-2 mb-3">
          Cuántos hay de cada modelo, el más barato y cuánto se pide según el año y la versión.
        </p>
        <div class="d-flex flex-wrap ga-2">
          <VBtn
            v-for="model in data.coverage.models.slice(0, 40)"
            :key="model.slug"
            size="small"
            variant="outlined"
            :to="localePath(carMarketPath(model.slug))"
          >
            {{ model.brand }} {{ model.model }} ({{ model.listings }})
          </VBtn>
        </div>
        <VBtn
          variant="text"
          class="cu-btn-flush mt-3"
          append-icon="mdi-arrow-right"
          :to="localePath(CAR_MODELS_PATH)"
        >
          Todas las marcas y modelos, con foto
        </VBtn>
      </section>

      <section id="como-leer" class="cu-gap-above">
        <h2 class="cu-section-title mb-3">Cómo leer estos datos</h2>
        <BulletList class="text-body-1">
          <li>Son precios <strong>pedidos</strong> en avisos, no precios de venta cerrados.</li>
          <li>
            Al abrir un aviso, «Contra uno 0 km» lo compara con uno nuevo del mismo modelo y año, si
            se vende: la misma versión si hay avisos, o el más barato. Los nuevos están en
            <NuxtLink :to="localePath(CARS_NEW_PATH)">autos 0 km</NuxtLink>, y con «Los dos» se ven
            en esta misma lista.
          </li>
          <li>
            Las fuentes son Mercado Libre, que concentra la gran mayoría de los avisos del país,
            Facebook Marketplace, los clasificados Clasiautos y Dueño Directo, y las webs de Car
            One, Carper, Julio Automóviles, Shopping de Autos, Usados Fidocar y Motorlider. El
            conteo es de avisos vistos, no de autos en venta en Uruguay.
          </li>
          <li>
            <ProseText class="mb-0"
              ><p>
                Cómo está el mercado hoy (precios, qué modelo pierde más valor por año, qué se
                compra con cada presupuesto) está en el
                <NuxtLink :to="localePath(CAR_REPORT_PATH)">informe del mercado</NuxtLink>.
              </p>
              <p>Según lo que necesites, también tenés:</p>
              <BulletList
                ><li>
                  <strong>Si no sabés qué modelo te conviene:</strong> el
                  <NuxtLink :to="localePath(CAR_ADVISOR_PATH)">asesor de compra</NuxtLink> te dice
                  qué año te alcanza, cuánto sale tenerlo y cuánto cuestan sus repuestos.
                </li>
                <li>
                  <strong>Si tenés dudas de compra:</strong> las
                  <NuxtLink :to="localePath(CAR_QUESTIONS_PATH)"
                    >preguntas de quien compra</NuxtLink
                  >
                  ya están contestadas con los avisos de hoy.
                </li>
                <li>
                  <strong>Si vas a vender:</strong> el
                  <NuxtLink :to="localePath(CAR_VALUATION_PATH)">tasador</NuxtLink> te dice cuánto
                  se pide hoy por el tuyo y la
                  <NuxtLink :to="localePath(CAR_SELL_PATH)">guía para vender</NuxtLink>, qué suma y
                  qué resta en el precio.
                </li></BulletList
              ></ProseText
            >
          </li>
          <li>
            Los avisos cuyo vendedor declara deuda, choque, recupero de seguro o papeles pendientes
            tienen su propia lista:
            <NuxtLink :to="localePath(CAR_RISKS_PATH)">autos con deuda o chocados</NuxtLink>, con la
            cita del aviso y cuánto menos piden que el mismo auto sin declarar nada.
          </li>
          <li v-if="sourceLine">
            Avisos vigentes por fuente: {{ sourceLine }}. {{ duplicateNote }}
          </li>
          <li>{{ FACEBOOK_CURRENCY_NOTE }}</li>
          <li>"Visto por primera vez" es la fecha en que leímos el aviso, no la de publicación.</li>
          <li>
            Los kilómetros son los que declara quien vende. Los valores de relleno (1, 111.111…) se
            muestran como "km no informado".
          </li>
          <li>
            Los avisos en pesos se muestran en pesos; el filtro en dólares usa la cotización del
            día.
          </li>
        </BulletList>
      </section>
    </CarsDirectory>
    <!-- :ad="false": el directorio ya lleva su unidad en la grilla (tests/unit/feedAd.test.ts). -->
    <FaqSection
      v-if="faq.length"
      :items="faq"
      heading="Preguntas frecuentes"
      :expanded="true"
      :ad="false"
    />
    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Son precios pedidos en avisos, no precios de venta cerrados. El conteo es de avisos vistos, no de autos en venta en Uruguay."
      :total="data ? data.coverage.listings.toLocaleString('es-UY') : ''"
      total-label="Avisos vigentes"
      :total-note="
        data?.coverage.lastReadAt
          ? `Última lectura el ${formatCarDate(data.coverage.lastReadAt)}`
          : undefined
      "
      unavailable="El directorio se está actualizando. Probá de nuevo en unos minutos."
      :sources="coverageRows"
      :notes="coverageNotes"
    />
  </VContainer>
</template>

<script setup lang="ts">
import { CAR_RISKS_PATH } from '~/utils/carsRisk'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import { CAR_ADVISOR_PATH } from '~/utils/carAdvisorFigures'
import { CAR_MODELS_PATH } from '~/utils/carModelPage'
import { CAR_QUESTIONS_PATH } from '~/utils/carQuestions'
import { CAR_REPORT_PATH, type CarReportResponse } from '~/utils/carsReport'
import {
  carsDirectoryFaq,
  carsDirectoryFresh,
  carsDirectoryLead,
  carsDirectorySummary,
} from '~/utils/carsDirectorySummary'
import { CAR_SELL_PATH, CAR_VALUATION_PATH } from '~/utils/carsValuation'
import {
  CARS_NEW_PATH,
  CARS_PATH,
  carMarketPath,
  carsFiltered,
  formatCarDate,
  normalizeCarsQuery,
} from '~/utils/cars'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco (layouts/default.vue, `.container_custom--wide`).
definePageMeta({ wide: true })
const localePath = useLocalePath()
// El mercado en números sale del MISMO informe que /mercado-de-autos-usados-uruguay, en paralelo
// con el catálogo y con un tope corto: si tarda o falla, el bloque no se dibuja y la lista sí.
// `transform` deja en el payload sólo el resumen (unos 3 KB), no el informe entero.
const [{ query, data, failed, searching, update }, { data: marketSummary }] = await Promise.all([
  useCarsDirectory('usados'),
  useAsyncData(
    'cars-directory-market',
    () =>
      $fetch<CarReportResponse>('/api/car-report', { timeout: 2500, retry: 0 }).catch(() => null),
    { transform: carsDirectorySummary }
  ),
])

/** Sólo junto a un catálogo de la misma época: las dos fechas vienen del payload. */
const market = computed(() =>
  carsDirectoryFresh(marketSummary.value, data.value?.generatedAt)
    ? (marketSummary.value ?? null)
    : null
)
const marketLead = computed(() => (market.value ? carsDirectoryLead(market.value) : ''))
const faq = computed(() => carsDirectoryFaq(market.value, data.value?.coverage ?? null))
/** Los conteos por departamento y carrocería son del catálogo entero sólo sin filtros puestos. */
const browseFacets = computed(() =>
  data.value && !carsFiltered(query.value)
    ? { departments: data.value.facets.departments, bodies: data.value.facets.bodies }
    : null
)

const sourceLine = computed(() =>
  (data.value?.coverage.sources ?? [])
    .filter(source => source.listings > 0)
    .map(source => `${source.name} ${source.listings.toLocaleString('es-UY')}`)
    .join(' · ')
)
const duplicateCount = computed(() =>
  (data.value?.coverage.sources ?? []).reduce((sum, source) => sum + source.duplicates, 0)
)
/** Lo mismo en «Cómo leer estos datos» y en el popup de fuentes: se escribe una vez. */
const duplicateNote = computed(() =>
  duplicateCount.value
    ? `${duplicateCount.value.toLocaleString('es-UY')} avisos repetidos entre fuentes (el mismo auto publicado por la automotora en su web y en Mercado Libre) se muestran una sola vez.`
    : ''
)
const FACEBOOK_CURRENCY_NOTE =
  'En Facebook Marketplace la moneda a veces no está escrita: la deducimos comparando con autos iguales y lo marcamos como "moneda estimada".'

// «Fuentes y cobertura» (components/directory/CoverageDialog.vue): una fila por fuente, con lo que
// la corrida publicó de cada una.
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (data.value?.coverage.sources ?? []).map(source => ({ ...source, id: source.source })),
    { number: value => value.toLocaleString('es-UY'), date: formatCarDate }
  )
)
const coverageNotes = computed(() => [duplicateNote.value, FACEBOOK_CURRENCY_NOTE].filter(Boolean))

/** Un atajo del bloque de mercado reemplaza los filtros, conserva el orden y sube a la lista. */
function applyShortcut(params: Record<string, string>) {
  update(normalizeCarsQuery({ ...params, sort: query.value.sort }))
  scrollToPageTop('cars-results')
}

const canonical = `https://cambio-uruguay.com${CARS_PATH}`
const title = 'Autos usados en venta en Uruguay'
const description =
  'Avisos de Mercado Libre, Facebook Marketplace, Clasiautos y automotoras en un buscador: precio en dólares, kilómetros, versión y comparación con iguales.'

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  // Each filter combination is a thin copy of this page: only the base URL is indexed.
  robots: () => (carsFiltered(query.value) ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

useHead({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', name: title, description, url: canonical },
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
              { '@type': 'ListItem', position: 3, name: 'Autos usados', item: canonical },
            ],
          },
        ],
      }),
    },
  ],
})
</script>
