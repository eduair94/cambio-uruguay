<!--
  What goes under the list of /terrenos-en-venta-uruguay: what lots ask place by place, how the
  comparison works and how much it misses, what the directory does not know, and where it reads from.
  The method and its measurements: docs/app/TERRENOS.md.
-->
<template>
  <div class="cu-gap-above">
    <PageSection
      id="precios-por-zona"
      title="Cuánto piden por zona"
      intro="Lo que piden los lotes vacíos de cada lugar, contando los barrios que tiene adentro. Son precios pedidos en avisos: no son ventas ni tasaciones."
    >
      <LandZonePrices />
    </PageSection>

    <PageSection
      id="como-comparamos"
      title="Con qué comparamos cada terreno"
      intro="Cuando un aviso dice que pide menos o más que los parecidos, es contra otros avisos de hoy."
    >
      <ul class="cu-list cu-prose">
        <li>
          Hasta 14 lotes de otros anunciantes, en la misma zona o en la que la contiene. De cada
          inmobiliaria entran dos como máximo.
        </li>
        <li>
          Miden entre dos veces y media menos y dos veces y media más que el terreno. Un lote grande
          pide menos por m², así que el precio se ajusta por tamaño.
        </li>
        <li>
          Quedan afuera los que tienen algo construido, los que no venden el título y los que no
          aclaran la superficie.
        </li>
        <li>Con menos de 8 parecidos, o de menos de 4 anunciantes, no comparamos.</li>
        <li>
          Las chacras se comparan sólo con chacras. Los campos no se comparan: su precio depende del
          suelo.
        </li>
      </ul>
      <p class="cu-measure">
        Lo probamos con 5.121 lotes: calculamos cuánto pediría cada uno a partir de los avisos de
        otros anunciantes. Cuando los parecidos piden precios cercanos entre sí, la mitad de las
        veces la diferencia con el precio real del aviso fue de 19 % o menos; contando todos los
        casos, de 28 %.
      </p>
      <p class="cu-measure cu-links">
        Por eso, sin otro motivo, un terreno recién es una oportunidad cuando pide al menos 20 %
        menos.
        <NuxtLink :to="localePath(`${LAND_DEALS_PATH}#motivos`)"
          >Cómo elegimos las oportunidades</NuxtLink
        >.
      </p>
    </PageSection>

    <PageSection id="lo-que-no-sabemos" title="Lo que no sabemos">
      <ul class="cu-list cu-prose">
        <li>En cuánto se termina vendiendo cada terreno. Sólo vemos lo que pide el aviso.</li>
        <li>
          Si se puede construir. Los mapas oficiales de suelo y de inundación no cubren todo el
          país: donde no responden escribimos «Sin dato», que no quiere decir permitido ni seco.
        </li>
        <li>
          El lugar exacto, muchas veces. Varios avisos suelen publicar el mismo punto, que marca una
          zona y no un lote.
        </li>
        <li>Si tiene deudas, embargos o problemas de título.</li>
        <li>Si sigue a la venta en este momento: un aviso puede quedar publicado de más.</li>
      </ul>
    </PageSection>

    <PageSection
      id="antes-de-comprar"
      title="Antes de pagar una seña"
      intro="Casi todo se averigua con el número de padrón. Si no te lo quieren dar, no hay nada que señar."
    >
      <StepList class="cu-links">
        <StepListItem :n="1" title="Buscá el padrón en Catastro">
          La
          <a :href="CADASTRAL_SEDE_URL" target="_blank" rel="noopener">cédula catastral</a>
          dice cuánto mide según el plano. Compará esa superficie con la del aviso.
        </StepListItem>
        <StepListItem :n="2" title="Preguntá en la intendencia qué se puede hacer">
          La categoría del suelo, cuánto se puede construir y a qué distancia de la calle. Dividir y
          construir
          <a :href="LAND_LAW_PERMIT" target="_blank" rel="noopener">necesitan su permiso</a>.
        </StepListItem>
        <StepListItem :n="3" title="Mirá que el lote exista como lote">
          <a :href="LAND_LAW_LOT" target="_blank" rel="noopener">La ley</a>
          pide 300 m² para crear uno en suelo urbano o suburbano. En suelo rural pide 5 hectáreas, o
          3 en Montevideo, Canelones, San José, Maldonado y Colonia. Hay excepciones: si te ofrecen
          menos, pedí el plano inscripto.
        </StepListItem>
        <StepListItem :n="4" title="Andá después de una lluvia">
          Mirá también el
          <a :href="LAND_FLOOD_MAP" target="_blank" rel="noopener">mapa oficial de inundación</a>
          y preguntales a los vecinos hasta dónde llegó el agua.
        </StepListItem>
        <StepListItem :n="5" title="Que un escribano estudie el título">
          Antes de firmar y de pagar: quién es el dueño, qué debe el padrón y si hay hipotecas o
          embargos.
        </StepListItem>
      </StepList>
      <p class="cu-measure cu-links">
        Cada paso, con costos y dónde se pide, está en
        <NuxtLink :to="localePath(LAND_GUIDE)">qué mirar antes de comprar un terreno</NuxtLink>.
      </p>
    </PageSection>

    <!-- :ad="false": the directory above already carries its unit in the grid. -->
    <FaqSection
      :items="LAND_FAQ"
      heading="Preguntas frecuentes"
      heading-id="preguntas"
      expanded
      :ad="false"
    />

    <div class="land-about__end">
      <PageNextSteps :links="LAND_NEXT" />
      <PageSources :sources="LAND_ABOUT_SOURCES" :verified-at="LAND_VERIFIED" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { CADASTRAL_SEDE_URL } from '~/utils/cadastralValue'
import { LAND_DEALS_PATH } from '~/utils/land'
import {
  LAND_ABOUT_SOURCES,
  LAND_FAQ,
  LAND_FLOOD_MAP,
  LAND_GUIDE,
  LAND_LAW_LOT,
  LAND_LAW_PERMIT,
  LAND_NEXT,
  LAND_VERIFIED,
} from '~/utils/landFaq'

const localePath = useLocalePath()
</script>

<style scoped>
.land-about__end {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
</style>
