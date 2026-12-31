<!--
  The time of an advert, on its own page: weeks published, those of its zone and the weeks similar ones
  take to leave. Asked by the browser when it is about to be seen; an advert the daily job has not read
  yet takes no place. The figures are of currency-property-panel (docs/app/PROPERTY_PANEL.md).

    <PropertyPanelListingTime operation="alquiler" :property-key="property.key" />
-->
<template>
  <section
    v-if="data !== null"
    v-intersect.once="{ handler: load, options: { rootMargin: '300px' } }"
    :aria-labelledby="titleId"
    :aria-busy="!data"
    data-testid="listing-time"
  >
    <h2 :id="titleId" class="cu-block-title mb-3">
      <template v-if="operation === 'alquiler'">Cuánto tarda en irse</template>
      <template v-else>Cuánto lleva publicada</template>
    </h2>
    <FactsGrid :facts="facts" class="mb-3" />
    <p v-if="data?.time" class="text-body-2 mb-3">
      Las semanas hasta irse cuentan desde hoy y salen de lo que tardaron los avisos parecidos del
      mismo portal. Que un aviso se vaya no prueba que se cerró el trato: puede vencer o bajarlo el
      dueño.
    </p>
    <p v-else-if="data && operation === 'alquiler'" class="text-body-2 mb-3">
      Con lo que dice este aviso no podemos estimar cuánto le falta para irse.
    </p>
    <div v-if="data" class="cu-actions">
      <VBtn
        variant="tonal"
        prepend-icon="mdi-home-analytics"
        rel="nofollow"
        :to="localePath(propertyPanelReportPath(data.id))"
        >Ver su informe de precio</VBtn
      >
      <PropertyPanelKeep
        :follow="{ kind: 'property', id: data.id }"
        label="¿Es tuya? Seguila en tu panel"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import {
  panelWeeks,
  panelWeeksRange,
  propertyPanelReportPath,
  type PanelListing,
} from '~/utils/propertyPanel'

const props = defineProps<{ operation: 'alquiler' | 'venta'; propertyKey: string }>()
const localePath = useLocalePath()
const titleId = useId()
/** Undefined until the answer; null when there is nothing to say. */
const data = shallowRef<PanelListing | null>()

const weeksOf = (days: number | null | undefined): string =>
  typeof days === 'number' ? formatNumber(panelWeeks(days), 0) : '–'
const facts = computed(() => [
  { label: 'Semanas publicada', value: weeksOf(data.value?.days) },
  { label: 'Las de su zona', value: weeksOf(data.value?.zoneDays) },
  // Of sales there is no record yet of how long they take.
  ...(props.operation === 'alquiler'
    ? [{ label: 'Semanas hasta irse', value: panelWeeksRange(data.value?.time ?? null) ?? '–' }]
    : []),
])

async function load(seen: boolean) {
  if (!seen) return
  data.value = await $fetch<PanelListing | null>(
    `/api/property-panel/aviso/${props.operation}/${encodeURIComponent(props.propertyKey)}`,
    { retry: 0 }
  ).then(
    found => found || null,
    () => null
  )
}
</script>
