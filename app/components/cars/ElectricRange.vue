<template>
  <CarsFigureBlock
    v-if="ev || registered"
    title="Autonomía y carga"
    icon="mdi-ev-station"
    data-testid="car-electric"
  >
    <p v-if="range" class="car-electric__value" data-testid="car-electric-range">
      {{ range }}
      <small>con una carga</small>
    </p>
    <p v-else-if="registered" class="car-electric__value" data-testid="car-electric-range">
      {{ registeredKm }}
      <small>según la versión</small>
    </p>
    <dl v-if="battery || connectors || charge || fullCharge" class="car-electric__rows">
      <div v-if="battery" class="car-electric__row">
        <dt>Batería</dt>
        <dd>{{ battery }}</dd>
      </div>
      <div v-if="fullCharge" class="car-electric__row">
        <dt>Llenarla en casa</dt>
        <dd>≈ {{ formatCarUyu(fullCharge) }}</dd>
      </div>
      <div v-if="connectors" class="car-electric__row">
        <dt>Cargador</dt>
        <dd>{{ connectors }}</dd>
      </div>
      <div v-if="charge" class="car-electric__row">
        <dt>Tiempo de carga</dt>
        <dd>{{ charge }}</dd>
      </div>
    </dl>
    <p class="car-electric__note">
      <span v-if="source">{{ source }}</span>
      <span v-if="range || registered"> En ruta, con frío y con los años anda menos.</span>
      <span v-if="!car.closed && car.condition !== 'new'"> Pedí el estado de la batería.</span>
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import type { PublicCarElectric } from '~/utils/carCare'
import { carRangeFactSource } from '~/utils/carDetailHead'
import {
  carChargeText,
  carConnectorsText,
  carFullChargeUyu,
  formatCarBattery,
  formatCarRange,
} from '~/utils/carElectric'
import { formatCarUyu } from '~/utils/carOwnership'
import type { CarListing } from '~/utils/cars'

/**
 * El bloque «Autonomía y carga» de la vista rápida y de la ficha de un eléctrico: cuánto anda, qué
 * batería tiene y cómo se carga, con de dónde sale la autonomía (classes/autos/electric.ts).
 */
const props = defineProps<{
  car: CarListing
  /** Lo registrado en URSEA para el modelo: se muestra como rango si el aviso no permite elegir versión. */
  registered?: PublicCarElectric | null
}>()

const ev = computed(() => props.car.ev ?? null)
const range = computed(() => formatCarRange(ev.value))
const registeredKm = computed(() => {
  const row = props.registered
  if (!row) return ''
  return row.minKm === row.maxKm ? `≈ ${row.minKm} km` : `≈ ${row.minKm} a ${row.maxKm} km`
})
const battery = computed(() => formatCarBattery(ev.value))
const connectors = computed(() => carConnectorsText(ev.value))
const charge = computed(() => carChargeText(ev.value))
const fullCharge = computed(() => carFullChargeUyu(ev.value))
const source = computed(() => carRangeFactSource(props.car, !!props.registered))
</script>

<style scoped>
.car-electric__value {
  margin: 0;
  font-size: var(--cu-font-title);
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.car-electric__value small {
  margin-inline-start: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-electric__rows {
  display: grid;
  margin: 0;
}
.car-electric__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  padding-block: 6px;
}
.car-electric__row + .car-electric__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.car-electric__row dt,
.car-electric__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-electric__row dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.car-electric__note {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
}
</style>
