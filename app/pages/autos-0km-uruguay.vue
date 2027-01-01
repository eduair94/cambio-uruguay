<!--
THESIS: Quien piensa en un 0 km compara dos precios: el del auto nuevo y el del mismo auto, del mismo
año, ya usado. Acá están los avisos 0 km y, modelo por modelo, cuánto menos piden por el usado.
OWN-WORLD: El mismo buscador de /autos-usados-uruguay (components/cars/Directory.vue), sin los filtros
que sólo dicen algo de un usado; debajo, la tabla de modelos.
FAMILY: Sólo español, como autos, motos y computadoras: el canonical es literal, sin prefijo de idioma.
-->
<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Autos 0 km' },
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
        <h1 class="cu-page-title mb-2">Autos 0 km en venta en Uruguay</h1>
        <DirectoryLead>
          Los autos nuevos que se publican en Mercado Libre y en las webs de marcas y
          concesionarias, con el precio de cada uno.
          <template v-if="data?.newCars">
            Hoy hay {{ data.newCars.listings.toLocaleString('es-UY') }} avisos vigentes; última
            lectura el {{ formatCarDate(data.newCars.lastReadAt) }}.
          </template>
          <template v-if="summary">
            El más barato es el {{ summary.cheapest.name }}, desde
            {{ formatCarUsd(summary.cheapest.fromUsd) }}.
          </template>
          <template v-if="rows.length" #links>
            <a href="#modelos" class="cu-link cu-target">Comparar 0 km y usado por modelo</a>
          </template>
        </DirectoryLead>
      </template>

      <section v-if="rows.length" id="modelos" class="cu-gap-above cars-new-anchor">
        <h2 class="cu-section-title mb-2">¿0 km o usado del mismo año?</h2>
        <p class="text-medium-emphasis mb-4">
          Lo menos que piden por cada modelo 0 km y lo que se pide por el mismo modelo usado del
          mismo año.
          <template v-if="summary?.gap">
            En la mitad de los modelos el usado pide al menos
            {{ carPercent(summary.gap) }} menos.
          </template>
        </p>
        <DataTableTools
          :headers="MODEL_HEADERS"
          :items="rows"
          noun="modelos"
          noun-gender="m"
          label="los modelos 0 km"
        >
          <template #item.name="{ item }">
            <NuxtLink class="cu-link cu-target" :to="modelTo(item)">{{ item.name }}</NuxtLink>
          </template>
        </DataTableTools>
      </section>

      <section id="como-leer" class="cu-gap-above">
        <h2 class="cu-section-title mb-3">Cómo leer estos datos</h2>
        <BulletList class="text-body-1">
          <li>
            Son precios <strong>publicados</strong>. Preguntá el precio final con el empadronamiento
            y los gastos de gestoría: cada aviso incluye cosas distintas.
          </li>
          <li>
            «Sitio oficial» es el precio que publica la propia marca o su importador. Con «Desde»,
            es el de la versión más simple.
          </li>
          <li>
            Un auto sin año es de una web que no lo aclara: preguntá si es modelo de este año o del
            anterior, porque cambia el precio y la patente.
          </li>
          <li>
            El «desde» de la tabla es el precio más bajo que se repite entre vendedores. Uno solo
            muy por debajo del resto no cuenta, porque suele ser una seña o la primera cuota.
          </li>
          <li>
            La patente es una estimación con la regla de un 0 km sobre el precio publicado. Los
            repuestos son los del modelo: precio y cuántos vendedores los tienen.
          </li>
          <li>
            El usado es el precio del medio de los avisos del mismo modelo y año, de cualquier
            versión. Al abrir un auto ves la misma comparación, y con «Los dos» quedan nuevos y
            <NuxtLink :to="localePath(CARS_PATH)">usados</NuxtLink> en una sola lista.
          </li>
          <li>
            ¿Dudás entre el Yuan Plus, el Aion V, el ORA 5 y el EX5? Están
            <NuxtLink :to="localePath('/comparar-autos-electricos-uruguay')"
              >comparados lado a lado</NuxtLink
            >, con lo bueno y lo malo de cada uno. Antes de señar, llevá la
            <NuxtLink :to="localePath(evChecklistLocation('0km'))"
              >lista de qué revisar en un eléctrico</NuxtLink
            >.
          </li>
          <li>
            Si todavía dudás, la
            <NuxtLink :to="localePath('/guias/comprar-auto-0km-o-usado-uruguay')"
              >guía para elegir entre 0 km y usado</NuxtLink
            >
            repasa garantía, financiación y costos ocultos.
          </li>
          <li>
            Mirá cuántos
            <NuxtLink :to="localePath(OFFICIAL_SERVICES_PATH)">services oficiales</NuxtLink> tiene
            la marca y si hay uno cerca. Ahí te pueden pedir que hagas los de la garantía.
          </li>
          <li>
            Un auto nuevo pierde valor desde el primer año. Cuánto pierde cada modelo está en el
            <NuxtLink :to="localePath(CAR_REPORT_PATH)">informe del mercado</NuxtLink>, y lo que
            sale de patente, en la
            <NuxtLink :to="localePath('/calculadora-de-patente-uruguay')"
              >calculadora de patente</NuxtLink
            >.
          </li>
        </BulletList>
      </section>
    </CarsDirectory>
    <!-- :ad="false": el directorio ya lleva su unidad en la grilla (tests/unit/feedAd.test.ts). -->
    <FaqSection v-if="faq.length" :items="faq" heading="Preguntas frecuentes" :ad="false" />
  </VContainer>
</template>

<script setup lang="ts">
import { OFFICIAL_SERVICES_PATH } from '~/utils/officialServices'
import { CAR_REPORT_PATH } from '~/utils/carsReport'
import {
  carNewFaq,
  carNewModelRows,
  carNewModelsSummary,
  type CarNewModelRow,
  type CarNewModelsResponse,
} from '~/utils/carNewModels'
import { carNewCarsLocation, carNewGapLabel } from '~/utils/carNewPrice'
import {
  CARS_NEW_PATH,
  CARS_PATH,
  carPercent,
  carsFiltered,
  formatCarDate,
  formatCarUsd,
} from '~/utils/cars'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { evChecklistLocation } from '~/utils/electricCarChecklistLink'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import type { DataTableToolsHeader } from '~/utils/tableTools'

// Directorio: filtros + grilla con el ancho del marco (layouts/default.vue, `.container_custom--wide`).
definePageMeta({ wide: true })
const localePath = useLocalePath()

// La tabla de modelos va en paralelo y con un tope corto: si tarda o falla, no se dibuja y la lista sí.
const [{ query, data, failed, searching, update }, { data: models }] = await Promise.all([
  useCarsDirectory('0km'),
  useAsyncData(
    'cars-new-models',
    () =>
      $fetch<CarNewModelsResponse>('/api/cars/nuevos', { timeout: 2500, retry: 0 }).catch(
        () => null
      ),
    { transform: response => carNewModelRows(response?.models ?? []) }
  ),
])
const rows = computed<CarNewModelRow[]>(() => models.value ?? [])
const summary = computed(() => carNewModelsSummary(rows.value))
const faq = computed(() => carNewFaq(rows.value))

const modelTo = (row: CarNewModelRow) => {
  const location = carNewCarsLocation({ brandSlug: row.brandSlug, marketSlug: row.slug })
  return { path: localePath(location.path), query: location.query }
}

const NO_USED = 'Pocos avisos'
const MODEL_HEADERS: DataTableToolsHeader<CarNewModelRow>[] = [
  // El texto es sólo para el buscador de la tabla: «onix 0km» no encontraba el Onix (27/12/2026).
  {
    key: 'name',
    title: 'Modelo',
    filterable: false,
    text: row => `${row.name} 0 km 0km`,
    // Se ordena por el nombre: sin esto, el «0» de arriba se leería como la cifra de la fila.
    sortValue: () => null,
  },
  {
    key: 'fromUsd',
    title: '0 km desde',
    align: 'end',
    filterable: false,
    text: row => formatCarUsd(row.fromUsd),
    sortValue: row => row.fromUsd,
  },
  {
    key: 'usedUsd',
    title: 'Usado (año)',
    align: 'end',
    filterable: false,
    text: row =>
      row.usedUsd === null ? NO_USED : `${formatCarUsd(row.usedUsd)} (${row.usedYear})`,
    sortValue: row => row.usedUsd,
  },
  {
    key: 'gap',
    title: 'El usado pide',
    align: 'end',
    filterable: false,
    text: row => (row.gap === null ? '—' : carNewGapLabel(row.gap)),
    sortValue: row => row.gap,
  },
]

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: CARS_NEW_PATH,
  title: 'Autos 0 km en Uruguay: precios por modelo',
  description:
    'Precios de autos 0 km en Uruguay por marca y modelo, con los avisos de hoy, y cuánto menos se pide por uno usado del mismo modelo y año.',
  crumb: 'Autos 0 km',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: {
    title: 'Autos 0 km en Uruguay',
    subtitle: 'Precio por modelo y cuánto menos pide el usado',
    tag: 'AUTOS · 0 KM',
  },
  robots: carsFiltered(query.value) || !data.value?.newCars ? 'noindex, follow' : ROBOTS_INDEXABLE,
}))
</script>

<style scoped>
/* La barra del sitio es fija: el título de la tabla no queda debajo al llegar por el enlace. */
.cars-new-anchor {
  scroll-margin-top: 84px;
}
</style>
