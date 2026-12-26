<!-- La forma, la lista y las cifras son de components/contenedores/Page.vue; acá va lo propio de las
     casas: qué incluye el precio, dónde se pueden instalar y qué preguntar (docs/app/CONTENEDORES.md). -->
<template>
  <ContenedoresPage
    scope="casas"
    title="Casas contenedor en Uruguay: precios y avisos"
    crumb="Casas contenedor"
    :other="{ to: CONTENEDOR_PATHS.contenedores, label: 'Contenedores y oficinas' }"
    tiles-heading="Cuánto se pide hoy por una casa contenedor"
    :price-tiles="priceTiles"
    :faq="faq"
    :query="query"
    :payload="payload"
    :loaded="Boolean(data)"
    :pending="pending"
    @update="update"
  >
    <template #lead>
      Casas hechas con contenedores, en venta y en alquiler, de Mercado Libre, Facebook Marketplace
      y las listas de precios de empresas uruguayas. Filtrá por dormitorios, superficie, precio,
      departamento y lo que incluye.
    </template>
    <template #tiles-note>
      Precio del medio de los avisos, y entre paréntesis la mitad del medio. No cuentan las casas que
      se venden con terreno ni las que el aviso ubica en un lugar sin aclararlo. Tocá uno para ver
      los avisos de ese tamaño.
    </template>
    <template #guide>
      <section class="cu-gap-above" aria-labelledby="casas-incluye">
        <h2 id="casas-incluye" class="cu-section-title mt-0 mb-3">
          Qué suele quedar fuera del precio
        </h2>
        <ul class="cu-list cu-measure">
          <li>
            <strong>El flete con grúa.</strong> Depende de la distancia y de si el camión entra al
            terreno. Medí el portón y mirá los cables antes de comprar: una caja de 40 pies tiene
            más de 12 metros.
          </li>
          <li>
            <strong>La base.</strong> La casa apoya sobre pilares o dados de hormigón. Preguntá si
            los hace la empresa y cuánto suma.
          </li>
          <li>
            <strong>Las conexiones</strong> de luz, agua y saneamiento hasta la casa, y los trámites
            ante UTE y OSE.
          </li>
          <li><strong>El permiso de construcción</strong> y el profesional que lo firma.</li>
          <li>
            <strong>El IVA.</strong> Hay listas publicadas «más IVA»: la ficha lo aclara cuando el
            vendedor lo dice.
          </li>
        </ul>
      </section>

      <section class="cu-gap-above" aria-labelledby="casas-normas">
        <h2 id="casas-normas" class="cu-section-title mt-0 mb-3">Dónde se puede instalar</h2>
        <p class="cu-measure mt-0">
          Una casa contenedor necesita permiso de construcción, como cualquier vivienda, y cada
          intendencia pone sus condiciones. Estas cuatro tienen una norma propia sobre contenedores.
          En los demás departamentos, preguntá en la oficina de arquitectura con el número de padrón
          antes de señar.
        </p>
        <VTable class="cu-mobile-cards casas-normas">
          <thead>
            <tr>
              <th scope="col">Departamento</th>
              <th scope="col">Qué dice</th>
              <th scope="col">Norma</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="norma in CONTENEDOR_NORMAS" :key="norma.department">
              <td data-label="">
                <strong>{{ norma.department }}</strong>
              </td>
              <td data-label="Qué dice">{{ norma.rule }}</td>
              <td data-label="Norma">
                <a :href="norma.source.url" target="_blank" rel="noopener">{{
                  norma.source.label
                }}</a>
              </td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
          Textos oficiales leídos el <span>{{ reviewed }}</span
          >. Una norma puede cambiar: confirmala con la intendencia.
        </p>
      </section>

      <section class="cu-gap-above" aria-labelledby="casas-mirar">
        <h2 id="casas-mirar" class="cu-section-title mt-0 mb-3">Qué mirar antes de comprar</h2>
        <ul class="cu-list cu-measure">
          <li>
            <strong>La aislación.</strong> Es lo que separa una casa de una caja de metal: sin ella
            se calienta en verano y junta agua por dentro en invierno. Preguntá qué material lleva,
            de cuánto espesor, y si cubre también el piso y el techo.
          </li>
          <li>
            <strong>La altura.</strong> Una caja común mide 2,39 m por dentro y la aislación le saca
            unos centímetros. La High Cube mide 2,69 m: para vivir, casi siempre conviene.
          </li>
          <li>
            <strong>Qué quiere decir «terminada».</strong> Pedí la lista por escrito: baño, cocina,
            instalación eléctrica, aberturas, pintura y artefactos.
          </li>
          <li>
            <strong>El contenedor de origen.</strong> Buscá óxido, golpes y parches, y preguntá qué
            transportó. El piso original de madera viene tratado con productos tóxicos: tiene que ir
            cubierto.
          </li>
          <li>
            <strong>Los pagos.</strong> Atá cada pago a un avance de obra que puedas ir a ver, con
            la fecha de entrega en el contrato.
          </li>
        </ul>
      </section>
    </template>
  </ContenedoresPage>
</template>

<script setup lang="ts">
import {
  CONTENEDOR_PATHS,
  contenedorDate,
  contenedorHomeAnswer,
  contenedorPriceTiles,
  contenedorPristine,
} from '~/utils/contenedores'
import { CONTENEDOR_NORMAS, CONTENEDOR_NORMAS_REVIEWED } from '~/utils/contenedoresNormas'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco (`.container_custom--wide`).
definePageMeta({ wide: true })

const { query, data, pending, payload, update } = await useContenedoresDirectory('casas')
const priceTiles = computed(() => contenedorPriceTiles(payload.value.coverage, query.value))
const reviewed = contenedorDate(`${CONTENEDOR_NORMAS_REVIEWED}T12:00:00Z`)

const faq = computed<FaqItem[]>(() => [
  {
    id: 'precio',
    question: '¿Cuánto cuesta una casa contenedor en Uruguay?',
    answer: contenedorHomeAnswer(payload.value.coverage),
  },
  {
    id: 'medidas',
    question: '¿Cuántos metros tiene una casa contenedor?',
    answer:
      'Un contenedor de 20 pies da unos 15 m² y alcanza para un monoambiente. Uno de 40 pies da unos 30 m², que rinden para uno o dos dormitorios chicos. Para más superficie se unen dos o tres cajas.',
  },
  {
    id: 'permiso',
    question: '¿Una casa contenedor necesita permiso de construcción?',
    answer:
      'Sí. Las intendencias la tratan como una construcción, también si se compra terminada. Salto, Maldonado, Rocha y Lavalleja tienen normas propias que limitan dónde se puede instalar o piden una consulta previa. Preguntá con el número de padrón antes de comprar.',
  },
  {
    id: 'alquiler',
    question: '¿Se puede alquilar una casa contenedor?',
    answer:
      'Hay avisos de alquiler para vivir todo el año, aunque son pocos. En el filtro «Comprar o alquilar» elegí «En alquiler». Los alquileres por día y los turísticos no están en esta lista.',
  },
])

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: CONTENEDOR_PATHS.casas,
  title: 'Casas contenedor en Uruguay: precios',
  description:
    'Casas contenedor en venta y alquiler en Uruguay: precio por dormitorios, listas de empresas, qué queda fuera del precio y dónde se pueden instalar.',
  crumb: 'Casas contenedor',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Avisos y listas de precios de empresas, juntos', tag: 'VIVIENDA · PRECIOS' },
  robots:
    payload.value.status === 'ok' && contenedorPristine(query.value)
      ? ROBOTS_INDEXABLE
      : 'noindex, follow',
}))
</script>

<style scoped>
/* La regla es un párrafo: en columnas parejas quedaba de una palabra por renglón. */
@media (min-width: 960px) {
  .casas-normas td:nth-child(2) {
    width: 65%;
    padding-block: 12px;
  }
}
</style>
