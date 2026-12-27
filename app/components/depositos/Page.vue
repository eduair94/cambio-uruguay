<!--
THESIS: quien busca un galpón recorre tres portales donde el mismo lugar se repite, no puede pedir
«con entrada para camiones y 8 m de altura» y no sabe si el precio es caro. Acá cada propiedad está una
vez, con lo que dice el texto del aviso convertido en filtros y el precio por m² al lado.
OWN-WORLD: la forma de cortadoras y de contenedores (migas, título, cifras que filtran, columna de
filtros y grilla de fichas).
Lo comparten las páginas de alquiler y de venta: cada una pone su texto y su guía (docs/app/DEPOSITOS.md).
-->
<template>
  <VContainer class="depositos">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: crumb, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <header class="mb-6">
      <h1 class="cu-page-title mt-0 mb-2">{{ title }}</h1>
      <DirectoryLead>
        <slot name="lead" />
        <template #links>
          <DirectoryCoverageLink anchor="como-leer" @open="coverageOpen = true">
            Fuentes y cobertura
          </DirectoryCoverageLink>
          <NuxtLink :to="localePath(other.to)" class="cu-link cu-icon-link">
            <VIcon icon="mdi-arrow-right" size="16" aria-hidden="true" />
            <span>{{ other.label }}</span>
          </NuxtLink>
        </template>
      </DirectoryLead>
    </header>

    <DirectoryPriceTiles
      v-if="priceTiles.length"
      :heading="tilesHeading"
      :tiles="priceTiles"
      @pick="pick"
    >
      Precio por m² del medio de los avisos y, entre paréntesis, lo que pide la mitad del medio por
      el lugar entero. Las bauleras no cuentan. Tocá uno para ver sus avisos.
    </DirectoryPriceTiles>

    <VAlert
      v-if="payload.status === 'preparing'"
      type="info"
      variant="tonal"
      icon="mdi-progress-clock"
      class="mb-6"
    >
      El primer relevamiento todavía no terminó, así que no hay avisos para mostrar. Volvé a mirar
      mañana.
    </VAlert>
    <VAlert
      v-else-if="payload.status === 'unavailable'"
      type="warning"
      variant="tonal"
      icon="mdi-database-off-outline"
      class="mb-6"
    >
      No pudimos leer los avisos en este momento. Probá de nuevo en unos minutos.
    </VAlert>
    <DepositosDirectory
      v-else
      :op="op"
      :query="query"
      :payload="payload"
      :loaded="loaded"
      :pending="pending"
      @update="next => emit('update', next)"
    />

    <section v-if="zones.length" class="cu-gap-above" aria-labelledby="depositos-zonas">
      <h2 id="depositos-zonas" class="cu-section-title mt-0 mb-3">Cuánto se pide en cada zona</h2>
      <VTable class="cu-mobile-cards depositos-zonas">
        <caption class="text-left text-body-2 text-medium-emphasis pb-2">
          Barrios y localidades con ocho avisos o más con precio y superficie. Mirá también el
          tamaño: donde los galpones son más grandes, el metro sale menos.
        </caption>
        <thead>
          <tr>
            <th scope="col">Zona</th>
            <th scope="col">{{ op === 'alquiler' ? 'Por m² y por mes' : 'Por m²' }}</th>
            <th scope="col">Superficie del medio</th>
            <th scope="col">Avisos</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="zone in zones" :key="`${zone.place}-${zone.department}`">
            <td data-label="">
              <button type="button" class="cu-link depositos-zona" @click="pickZone(zone)">
                {{ zone.place }}
              </button>
              <span v-if="zone.place !== zone.department" class="text-medium-emphasis">{{
                zone.department
              }}</span>
            </td>
            <td :data-label="op === 'alquiler' ? 'Por m² y por mes' : 'Por m²'">
              {{ depositoUsdM2(zone.usdM2) }}
            </td>
            <td data-label="Superficie del medio">{{ depositoNumber(zone.m2) }} m²</td>
            <td data-label="Avisos">{{ zone.n }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <slot name="guide" />

    <section id="como-leer" class="cu-gap-above" aria-labelledby="depositos-leer">
      <h2 id="depositos-leer" class="cu-section-title mt-0 mb-3">Cómo leer estos datos</h2>
      <ul class="cu-list cu-measure">
        <li>
          Son precios <strong>pedidos</strong> en avisos vigentes, no contratos firmados. El precio
          típico es el del medio: la mitad pide menos y la mitad pide más.
        </li>
        <li>
          La altura, la entrada para camiones y lo demás salen de lo que dice el texto del aviso. No
          lo verificamos, y un aviso que no lo dice no entra en ese filtro aunque lo tenga.
        </li>
        <li>
          Cuando el portal da la superficie del terreno en lugar de la del edificio, usamos la que
          dice el texto. Si los números se contradicen, el aviso queda sin superficie.
        </li>
        <li>
          El mismo lugar en dos portales aparece una vez, y su vista rápida dice en cuáles está. Los
          publicados por varias inmobiliarias con datos distintos pueden repetirse.
        </li>
        <li>
          No publicamos el nombre de un particular ni el teléfono de nadie: el enlace va al aviso
          original.
        </li>
        <li v-if="readAt">Última lectura: {{ readAt }}. {{ LIMIT_NOTE }}</li>
      </ul>
    </section>

    <FaqSection :items="faq" heading="Preguntas frecuentes" :expanded="true" :ad="false" />

    <DirectoryCoverageDialog
      v-model:open="coverageOpen"
      anchor="como-leer"
      title="Fuentes y cobertura"
      lead="Cada fila dice cuántos avisos trajo esa fuente en la última corrida, entre alquiler y venta y antes de juntar los repetidos."
      :total="payload.coverage ? payload.coverage.listings.toLocaleString('es-UY') : ''"
      total-label="Propiedades en esta página"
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
import {
  DEPOSITO_ANCHOR,
  DEPOSITO_PATHS,
  DEPOSITO_SOURCE_LABEL,
  type DepositoOp,
  type DepositoPriceTile,
  type DepositoQuery,
  type DepositoResponse,
  type DepositoZoneRow,
  depositoDate,
  depositoNormalize,
  depositoNumber,
  depositoPriceTiles,
  depositoUsdM2,
} from '~/utils/depositos'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import type { FaqItem } from '~/utils/faqAnswers'

const props = defineProps<{
  op: DepositoOp
  title: string
  crumb: string
  tilesHeading: string
  faq: FaqItem[]
  query: DepositoQuery
  payload: DepositoResponse
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: DepositoQuery] }>()
const localePath = useLocalePath()

/** La página de la otra operación. */
const other = computed(() =>
  props.op === 'alquiler'
    ? { to: DEPOSITO_PATHS.venta, label: 'Depósitos y galpones en venta' }
    : { to: DEPOSITO_PATHS.alquiler, label: 'Depósitos y galpones en alquiler' }
)

const priceTiles = computed(() => depositoPriceTiles(props.payload.coverage, props.query))
/** Reemplaza los filtros, conserva el orden y lleva a la lista. */
function show(params: Record<string, string>) {
  emit('update', depositoNormalize({ ...params, orden: props.query.orden }))
  scrollToPageTop(DEPOSITO_ANCHOR)
}
/** Una cifra tocada de nuevo saca sus filtros. */
const pick = (tile: DepositoPriceTile) => show(tile.active ? {} : tile.params)

const zones = computed(() => props.payload.coverage?.zones ?? [])
const pickZone = (zone: DepositoZoneRow) =>
  show({ departamento: zone.department, zona: zone.place })

const LIMIT_NOTE =
  'Es lo que se publica en estos portales, no todo el mercado: muchos galpones se alquilan sin aviso.'
const readAt = computed(() => depositoDate(props.payload.coverage?.generatedAt))
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (props.payload.coverage?.runs ?? []).map(run => ({
      id: run.key,
      name: DEPOSITO_SOURCE_LABEL[run.key] ?? run.key,
      listings: run.listings,
      ok: run.ok,
    })),
    { number: value => value.toLocaleString('es-UY'), date: depositoDate }
  )
)
</script>

<style scoped>
.depositos-zonas td {
  font-variant-numeric: tabular-nums;
}
.depositos-zona {
  min-height: 24px;
  margin-right: 8px;
  font: inherit;
  text-align: start;
}
</style>
