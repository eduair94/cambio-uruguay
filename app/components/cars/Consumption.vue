<template>
  <CarsFigureBlock
    v-if="figure"
    title="Consumo"
    :icon="figure.electric ? 'mdi-ev-station' : 'mdi-gas-station-outline'"
    data-testid="car-consumption"
  >
    <template #end>
      <VBtnToggle
        :model-value="unit"
        mandatory
        density="compact"
        color="primary"
        class="car-consumption__units"
        aria-label="Unidad del consumo"
        @update:model-value="set"
      >
        <VBtn value="distance" size="small">{{ labels.distance.short }}</VBtn>
        <VBtn value="per100" size="small">{{ labels.per100.short }}</VBtn>
      </VBtnToggle>
    </template>
    <p class="car-consumption__value">
      {{ figure.estimated ? '≈ ' : '' }}{{ figure.value }}
      <small>{{ figure.unitLong }}</small>
    </p>
    <div v-if="figure.electric && figure.cost100Uyu !== null">
      <VChip size="small" color="primary" variant="tonal">
        100 km ≈ $ {{ figure.cost100Uyu.toLocaleString('es-UY') }} en casa
      </VChip>
    </div>
    <p class="car-consumption__note">
      {{
        figure.note
      }}<!-- El lugar de la oración que falta: al llegar no empuja lo de abajo. --><span
        v-if="pending && figure.cost100Uyu === null"
        class="car-consumption__pending"
        aria-hidden="true"
      >
        Con nafta súper a $ 00,00 (ANCAP, 00/00), 100 km cuestan ≈ $ 000.</span
      >
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import type { CarInsightCosts } from '~/utils/carInsight'
import { carConsumptionFigure } from '~/utils/carConsumption'
import { CAR_ECONOMY_UNIT_LABELS } from '~/utils/carEconomyUnits'
import type { PublicCarFuel, PublicCarFuelEconomy } from '~/utils/carsPublic'

/**
 * El bloque «Consumo» de la vista rápida y de la ficha de un auto: km/L o L/100 km (km/kWh o
 * kWh/100 km en un eléctrico), con lo que cuestan 100 km. La unidad elegida se recuerda y vale
 * también para las tarjetas (composables/useCarEconomyUnit.ts).
 */
const props = defineProps<{
  fuel: PublicCarFuel | null
  economy: PublicCarFuelEconomy | null
  /** Los costos del análisis de la ficha: precios de la nafta y el gasoil del día. */
  costs?: CarInsightCosts | null
  /** `costs` está en camino. */
  pending?: boolean
}>()

const { unit, set } = useCarEconomyUnit()
const figure = computed(() =>
  carConsumptionFigure({
    fuel: props.fuel,
    economy: props.economy,
    costs: props.costs ?? null,
    unit: unit.value,
  })
)
const labels = computed(() =>
  figure.value?.electric ? CAR_ECONOMY_UNIT_LABELS.electric : CAR_ECONOMY_UNIT_LABELS.fuel
)
</script>

<style scoped>
.car-consumption__value {
  margin: 0;
  font-size: var(--cu-font-title);
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.car-consumption__value small {
  margin-left: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-consumption__note {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-consumption__pending {
  visibility: hidden;
}
.car-consumption__units .v-btn {
  text-transform: none;
  letter-spacing: 0;
}
</style>
