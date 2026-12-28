<!--
  Lo que va debajo de la lista de un rubro, en la página de todo el país y en la de cada zona: qué precios
  publican y cuántos hay en cada lugar. En dentistas, primero el enlace a cuánto cobra un dentista.
-->
<template>
  <PageSection
    v-if="rubro.key === 'dentistas'"
    id="cuanto-cobra"
    title="Cuánto cobra un dentista"
    intro="Cada tratamiento con el valor de la Asociación Odontológica, el de la Facultad y el que publican las clínicas."
  >
    <LinkRows :items="[DENTAL_PRICES]" />
  </PageSection>

  <PageSection id="calidad-y-precio" title="Cómo elegir por calidad y precio">
    <BulletList>
      <li>
        <strong>El orden.</strong> Primero van los de mejor puntaje en Google Maps, que vale más
        cuantas más opiniones tiene. Suben un poco los que tienen opiniones que hablan bien del
        precio, y bajan los que juntan dos quejas o más de lo que cobran.
        <template v-if="rubro.key === 'dentistas'"
          >Suben también los que publican precios más bajos que la mayoría, y bajan los que cobran
          más. Se compara el mismo tratamiento, y sólo entre los que publican su precio.</template
        >
      </li>
      <li>
        <strong>Las opiniones.</strong> Una IA lee hasta cinco por negocio, las que Google Maps
        muestra primero, y contamos de qué hablan. En la página de cada uno está la cuenta.
      </li>
      <li>
        <strong>Lo que no dice.</strong> La mayoría no publica precios: que falten no quiere decir
        que cobre más. Pedí presupuesto en dos o tres de tu zona y comparalos.
      </li>
    </BulletList>
  </PageSection>

  <PageSection v-if="summary.prices.length" id="precios" title="Qué precios publican">
    <template #intro>
      Los escribe cada negocio en su propio sitio web: <strong>{{ summary.withPrices }}</strong> de
      <strong>{{ summary.total }}</strong> publican alguno. Acá no cuentan las promociones, las
      cuotas mensuales ni lo que se cobra por etapa.
    </template>
    <NegociosPriceRows
      :rows="summary.prices"
      :noun="negocioPlural(rubro)"
      :feminine="rubro.feminine"
    />
    <template #note>
      Salen sólo los servicios que publican tres negocios o más. Un precio puede no incluir todo:
      confirmalo antes de ir.
    </template>
  </PageSection>

  <PageSection v-if="groups.length > 1" id="lugares" :title="`${rubro.title} ${where}`">
    <LinkRows :items="groups" :visible="8" more-label="Los demás lugares" />
  </PageSection>
</template>

<script setup lang="ts">
import type { NegociosDirectoryState } from '~/composables/useNegociosDirectory'
import { negociosGroupRows } from '~/utils/negocios'
import { DENTAL_PRICES_PATH } from '~/utils/negociosContent'
import { negocioPlural } from '~/utils/negociosRubros'

const DENTAL_PRICES = {
  to: DENTAL_PRICES_PATH,
  href: DENTAL_PRICES_PATH,
  label: 'Ver cuánto cobra un dentista',
  icon: 'mdi-tooth-outline',
}

const props = defineProps<{ directory: NegociosDirectoryState }>()
const { rubro, zone, payload } = props.directory
const summary = computed(() => payload.value.summary)
const groups = computed(() => negociosGroupRows(summary.value.groups, rubro, zone))
const where = !zone
  ? 'por departamento'
  : zone.slug === 'montevideo'
    ? 'por barrio'
    : 'por localidad'
</script>
