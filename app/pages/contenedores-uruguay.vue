<!-- La forma, la lista y las cifras son de components/contenedores/Page.vue; acá va lo propio de la
     caja: las medidas, el estado y qué preguntar al alquilar (docs/app/CONTENEDORES.md). -->
<template>
  <ContenedoresPage
    scope="contenedores"
    title="Contenedores en Uruguay: venta, alquiler y medidas"
    crumb="Contenedores"
    :other="{ to: CONTENEDOR_PATHS.casas, label: 'Casas contenedor' }"
    tiles-heading="Cuánto se pide hoy por un contenedor"
    :price-tiles="priceTiles"
    :faq="faq"
    :query="query"
    :payload="payload"
    :loaded="Boolean(data)"
    :pending="pending"
    @update="update"
  >
    <template #lead>
      Contenedores marítimos de 20 y 40 pies, refrigerados, y oficinas, baños y otros módulos ya
      armados, en venta y en alquiler. Salen de Mercado Libre, Facebook Marketplace y las listas de
      precios de empresas uruguayas.
    </template>
    <template #tiles-note>
      Precio del medio de los avisos, y entre paréntesis la mitad del medio. Un alquiler va por mes
      y nunca se mezcla con una venta. Tocá uno para ver sus avisos.
    </template>
    <template #guide>
      <section class="cu-gap-above" aria-labelledby="contenedores-medidas">
        <h2 id="contenedores-medidas" class="cu-section-title mt-0 mb-3">
          Medidas de un contenedor de 20 y de 40 pies
        </h2>
        <VTable class="cu-mobile-cards contenedores-medidas">
          <caption class="text-left text-body-2 text-medium-emphasis pb-2">
            Medidas habituales. Por fabricante cambian un par de centímetros.
          </caption>
          <thead>
            <tr>
              <th scope="col">Contenedor</th>
              <th scope="col">Largo por fuera</th>
              <th scope="col">Ancho por fuera</th>
              <th scope="col">Alto por fuera</th>
              <th scope="col">Alto por dentro</th>
              <th scope="col">Volumen</th>
              <th scope="col">Piso</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="size in SIZES" :key="size.name">
              <td data-label="">
                <strong>{{ size.name }}</strong>
              </td>
              <td data-label="Largo por fuera">{{ size.length }}</td>
              <td data-label="Ancho por fuera">2,44 m</td>
              <td data-label="Alto por fuera">{{ size.height }}</td>
              <td data-label="Alto por dentro">{{ size.inside }}</td>
              <td data-label="Volumen">{{ size.volume }}</td>
              <td data-label="Piso">{{ size.floor }}</td>
            </tr>
          </tbody>
        </VTable>
      </section>

      <section class="cu-gap-above" aria-labelledby="contenedores-comprar">
        <h2 id="contenedores-comprar" class="cu-section-title mt-0 mb-3">
          Qué mirar antes de comprar o alquilar
        </h2>
        <ul class="cu-list cu-measure">
          <li>
            <strong>Nuevo, de un solo viaje o usado.</strong> «One trip» es el que hizo un solo
            viaje con carga y se vende casi como nuevo. Un usado puede servir igual para guardar
            cosas: entrá, pedí que cierren las puertas y buscá puntos de luz en el techo y las
            paredes.
          </li>
          <li>
            <strong>High Cube.</strong> Tiene 30 cm más de alto. Para depósito da lo mismo; para una
            oficina o una vivienda, la aislación y el cielorraso se comen esa diferencia.
          </li>
          <li>
            <strong>El refrigerado.</strong> Preguntá si el equipo de frío funciona y pedí verlo
            andando. Muchos se venden sin motor, como caja aislada.
          </li>
          <li>
            <strong>El flete con grúa.</strong> Casi nunca está en el precio. En un alquiler son
            dos: el de ida y el de vuelta.
          </li>
          <li>
            <strong>El alquiler.</strong> Preguntá el mínimo de meses, qué pasa si se daña y si el
            precio lleva IVA.
          </li>
          <li>
            <strong>El permiso.</strong> Dejar un contenedor fijo en un terreno puede contar como
            construcción, aunque sea para depósito. En la página de
            <NuxtLink :to="localePath(CONTENEDOR_PATHS.casas)">casas contenedor</NuxtLink>
            está lo que piden Salto, Maldonado, Rocha y Lavalleja.
          </li>
        </ul>
      </section>
    </template>
  </ContenedoresPage>
</template>

<script setup lang="ts">
import {
  CONTENEDOR_PATHS,
  contenedorBoxAnswer,
  contenedorPriceTiles,
  contenedorPristine,
  contenedorRentAnswer,
} from '~/utils/contenedores'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco (`.container_custom--wide`).
definePageMeta({ wide: true })
const localePath = useLocalePath()

const { query, data, pending, payload, update } = await useContenedoresDirectory('contenedores')
const priceTiles = computed(() => contenedorPriceTiles(payload.value.coverage, query.value))

const SIZES = [
  {
    name: '20 pies',
    length: '6,06 m',
    height: '2,59 m',
    inside: '2,39 m',
    volume: '33 m³',
    floor: 'unos 15 m²',
  },
  {
    name: '40 pies',
    length: '12,19 m',
    height: '2,59 m',
    inside: '2,39 m',
    volume: '67 m³',
    floor: 'unos 30 m²',
  },
  {
    name: '40 pies High Cube',
    length: '12,19 m',
    height: '2,90 m',
    inside: '2,69 m',
    volume: '76 m³',
    floor: 'unos 30 m²',
  },
] as const

const faq = computed<FaqItem[]>(() => [
  {
    id: 'precio-20',
    question: '¿Cuánto sale un contenedor de 20 pies en Uruguay?',
    answer: contenedorBoxAnswer(payload.value.coverage, 20),
  },
  {
    id: 'precio-40',
    question: '¿Cuánto sale un contenedor de 40 pies?',
    answer: contenedorBoxAnswer(payload.value.coverage, 40),
  },
  {
    id: 'alquiler',
    question: '¿Cuánto cuesta alquilar un contenedor?',
    answer: contenedorRentAnswer(payload.value.coverage),
  },
  {
    id: 'medida-metros',
    question: '¿Cuántos metros mide un contenedor de 40 pies?',
    answer:
      'Por fuera, 12,19 m de largo por 2,44 m de ancho y 2,59 m de alto; el High Cube tiene 2,90 m de alto. Por dentro da unos 30 m² de piso. El de 20 pies mide la mitad de largo: 6,06 m.',
  },
])

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: CONTENEDOR_PATHS.contenedores,
  title: 'Contenedores en Uruguay: precio y medidas',
  description:
    'Contenedores marítimos de 20 y 40 pies, refrigerados, oficinas y módulos en venta y alquiler en Uruguay, con medidas, precio típico y filtros.',
  crumb: 'Contenedores',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Venta y alquiler, con el precio típico por tamaño', tag: 'DIRECTORIO' },
  robots:
    payload.value.status === 'ok' && contenedorPristine(query.value)
      ? ROBOTS_INDEXABLE
      : 'noindex, follow',
}))
</script>

<style scoped>
.contenedores-medidas td {
  font-variant-numeric: tabular-nums;
}
</style>
