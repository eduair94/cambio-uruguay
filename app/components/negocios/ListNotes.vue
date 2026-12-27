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
