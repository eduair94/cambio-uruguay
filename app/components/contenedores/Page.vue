<!--
THESIS: quien busca una casa contenedor o una caja de 20 pies encuentra avisos sueltos o la web de una
sola empresa. Acá está lo que se publica en Mercado Libre y Facebook junto a las listas de precios de
varias empresas, con cuánto se pide por cada tamaño.
OWN-WORLD: la forma de cortadoras y de equipos solares (migas, título, cifras que filtran, columna de
filtros y grilla de fichas). Una venta y un alquiler nunca comparten cifra.
Lo comparten /casas-contenedor-uruguay y /contenedores-uruguay: cada página pone su texto, sus cifras y
su guía (docs/app/CONTENEDORES.md).
-->
<template>
  <VContainer class="contenedores">
    <VBreadcrumbs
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
      <slot name="tiles-note" />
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
    <ContenedoresDirectory
      v-else
      :scope="scope"
      :query="query"
      :payload="payload"
      :loaded="loaded"
      :pending="pending"
      @update="next => emit('update', next)"
    />

    <section
      v-if="payload.companies.length"
      class="cu-gap-above"
      aria-labelledby="contenedores-empresas"
    >
      <h2 id="contenedores-empresas" class="cu-section-title mt-0 mb-3">
        Listas de precios de empresas
      </h2>
      <VTable class="cu-mobile-cards contenedores-companies">
        <caption class="text-left text-body-2 text-medium-emphasis pb-2">
          Lo que cada empresa publica en su web, releído todos los días. «Desde» es el precio de
          arranque del modelo: lo que se agrega se paga aparte.
        </caption>
        <thead>
          <tr>
            <th scope="col">Modelo</th>
            <th scope="col">Precio</th>
            <th scope="col">Empresa</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in companyRows" :key="row.id">
            <td data-label="">
              <strong>{{ row.title }}</strong>
            </td>
            <td data-label="Precio">{{ row.price }}</td>
            <td data-label="Empresa">
              <a :href="row.url" target="_blank" rel="nofollow noopener">{{ row.seller }}</a>
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <slot name="guide" />

    <section id="como-leer" class="cu-gap-above" aria-labelledby="contenedores-leer">
      <h2 id="contenedores-leer" class="cu-section-title mt-0 mb-3">Cómo leer estos datos</h2>
      <ul class="cu-list cu-measure">
        <li>
          Son precios <strong>pedidos</strong> en avisos y listas vigentes, no precios de venta
          cerrados. El precio típico es el del medio: la mitad pide menos y la mitad pide más.
        </li>
        <li>
          El tamaño, los dormitorios y lo que incluye salen de lo que dice el aviso. No lo
          verificamos, y un aviso que no lo dice no entra en ese filtro.
        </li>
        <li>
          Facebook marca muchos avisos en pesos cuando el precio está en dólares. Si el monto sólo
          tiene sentido en dólares lo leemos así, la ficha lo aclara y no cuenta para el precio
          típico.
        </li>
        <li>
          Los alquileres por día y los turísticos quedan afuera, igual que los contenedores de
          basura y las casas «tipo contenedor» que no son un contenedor.
        </li>
        <li>
          No publicamos el nombre ni el teléfono de un vendedor particular: el enlace va al aviso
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
      lead="Cada fila dice cuántos avisos trajo esa fuente en la última corrida, antes de sacar los repetidos y los que no son un contenedor."
      :total="payload.coverage ? payload.coverage.listings.toLocaleString('es-UY') : ''"
      total-label="Avisos en esta página"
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
  CONTENEDOR_ANCHOR,
  CONTENEDOR_RUN_NAMES,
  type ContenedorPriceTile,
  type ContenedorQuery,
  type ContenedorResponse,
  type ContenedorScope,
  contenedorDate,
  contenedorNormalize,
  contenedorPriceLine,
} from '~/utils/contenedores'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { coverageRowsFromReads } from '~/utils/directoryCoverageRows'
import type { FaqItem } from '~/utils/faqAnswers'

const props = defineProps<{
  scope: ContenedorScope
  title: string
  crumb: string
  /** La otra página de contenedores. */
  other: { to: string; label: string }
  tilesHeading: string
  priceTiles: readonly ContenedorPriceTile[]
  faq: FaqItem[]
  query: ContenedorQuery
  payload: ContenedorResponse
  loaded: boolean
  pending: boolean
}>()
const emit = defineEmits<{ update: [query: ContenedorQuery] }>()
const localePath = useLocalePath()

/** Una cifra reemplaza los filtros, conserva el orden y lleva a la lista; tocada de nuevo, los saca. */
function pick(tile: ContenedorPriceTile) {
  emit(
    'update',
    contenedorNormalize({ ...(tile.active ? {} : tile.params), orden: props.query.orden })
  )
  scrollToPageTop(CONTENEDOR_ANCHOR)
}

const LIMIT_NOTE =
  'Es lo que se publica en estas fuentes, no todo el mercado: muchas empresas cotizan sin publicar el precio.'
const readAt = computed(() => contenedorDate(props.payload.coverage?.generatedAt))
const coverageOpen = ref(false)
const coverageRows = computed(() =>
  coverageRowsFromReads(
    (props.payload.coverage?.runs ?? []).map(run => ({
      id: run.key,
      name: CONTENEDOR_RUN_NAMES[run.key] ?? run.key,
      listings: run.listings,
      ok: run.ok,
    })),
    { number: value => value.toLocaleString('es-UY'), date: contenedorDate }
  )
)
const companyRows = computed(() =>
  props.payload.companies.map(row => {
    const price = contenedorPriceLine(row)
    return {
      id: row.listingId,
      title: row.title,
      url: row.url,
      seller: row.sellerName,
      price: [price.main, ...price.notes].join(' '),
    }
  })
)
</script>

<style scoped>
.contenedores-companies td {
  font-variant-numeric: tabular-nums;
}
</style>
