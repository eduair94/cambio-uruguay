<!--
  «$ 13.656 por mes · Patente $ 43.290 por año»: el costo de tenerlo en la tarjeta de un aviso. Las
  cifras las precalcula la corrida de autos (classes/autos/ownership.ts); acá sólo se elige la de los
  kilómetros y la cobertura con que la persona está mirando.
-->
<template>
  <div v-if="ownership" class="car-cost" data-testid="car-monthly-cost">
    <p v-if="monthly !== null" class="car-cost__month">
      <strong>{{ formatCarUyu(monthly) }} por mes</strong>
      <span class="car-cost__note">{{ carCoverNote(preference.cover) }}</span>
    </p>
    <p class="car-cost__patente">
      Patente {{ formatCarPatente(ownership.patente) }} por año
      <span class="car-cost__note">({{ carPatenteShortSource(ownership.patente) }})</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  CAR_COST_DEFAULT,
  carCoverNote,
  carMonthlyCost,
  carPatenteShortSource,
  formatCarPatente,
  formatCarUyu,
  type CarCostPreference,
} from '~/utils/carOwnership'
import type { PublicCarOwnership } from '~/utils/carsPublic'

const props = withDefaults(
  defineProps<{ ownership?: PublicCarOwnership | null; preference?: CarCostPreference }>(),
  { ownership: null, preference: () => CAR_COST_DEFAULT }
)
const monthly = computed(() => carMonthlyCost(props.ownership, props.preference))
</script>

<style scoped>
.car-cost {
  display: grid;
  gap: 4px;
  padding-top: 8px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-variant-numeric: tabular-nums;
}
.car-cost p {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
}
.car-cost__month {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
}
.car-cost__month strong {
  font-size: 0.95rem;
}
.car-cost__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
