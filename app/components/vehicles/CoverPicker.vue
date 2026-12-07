<!--
  «¿Con qué seguro?»: las coberturas con rango medido en avisos uruguayos y «Otro precio», la cotización de
  la persona. Lo usan el desglose de la ficha, el del tasador y el panel que abre el costo de la tarjeta.
  Con todo riesgo pregunta también dónde va a estar el auto: cambia sólo ese renglón (terceros es del país).
-->
<template>
  <div class="vehicle-cover">
    <p :id="labelId" class="text-body-2 font-weight-bold mb-2">¿Con qué seguro?</p>
    <VBtnToggle
      v-model="cover"
      mandatory
      color="primary"
      class="cu-btn-grid vehicle-cover__options"
      :aria-labelledby="labelId"
      data-testid="vehicle-cost-cover"
    >
      <VBtn v-for="option in options" :key="option.value" :value="option.value">
        <span class="vehicle-cover__option">
          {{ option.label }}
          <span class="vehicle-cover__price">{{ option.price }}</span>
        </span>
      </VBtn>
    </VBtnToggle>
    <p class="vehicle-cover__hint" aria-live="polite" data-testid="vehicle-cover-hint">
      {{ selected?.hint }}
    </p>
    <VTextField
      v-if="cover === 'own'"
      v-model="own"
      label="Seguro por año, en pesos"
      inputmode="numeric"
      placeholder="Por ejemplo, 38.000"
      :error-messages="carOwnInsurance(own).error"
      hide-details="auto"
      class="mt-2"
      data-testid="vehicle-cost-own"
    />
    <template v-if="cover === 'total' && zones?.length">
      <p :id="zoneLabelId" class="text-body-2 font-weight-bold mt-4 mb-2">
        ¿Dónde vas a tener el auto?
      </p>
      <VBtnToggle
        v-model="zone"
        mandatory
        color="primary"
        class="cu-btn-grid vehicle-cover__options"
        :aria-labelledby="zoneLabelId"
        data-testid="vehicle-cost-zone"
      >
        <VBtn v-for="option in zones" :key="option.value" :value="option.value">
          <span class="vehicle-cover__option">
            {{ option.label }}
            <span class="vehicle-cover__price">{{ option.price }}</span>
          </span>
        </VBtn>
      </VBtnToggle>
      <p class="vehicle-cover__hint">
        Cambia sólo el todo riesgo, con lo que declaran los avisos de cada zona.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { carOwnInsurance } from '~/utils/carOwnership'
import type {
  VehicleCover,
  VehicleCoverOption,
  VehicleZone,
  VehicleZoneOption,
} from '~/utils/vehicleCosts'

const props = defineProps<{
  options: readonly VehicleCoverOption[]
  /** Las zonas que cambian el todo riesgo (`carInsuranceChoices`); sin ellas no se pregunta. */
  zones?: readonly VehicleZoneOption[]
}>()
const cover = defineModel<VehicleCover>('cover', { required: true })
/** Lo que escribe la persona, tal cual: el padre lo lleva a pesos con `carOwnInsurance`. */
const own = defineModel<string>('own', { required: true })
/** Arranca en la zona del aviso; null si no se sabe, y entonces ninguna queda marcada. */
const zone = defineModel<VehicleZone>('zone', { default: null })

const labelId = useId()
const zoneLabelId = useId()
const selected = computed(() => props.options.find(option => option.value === cover.value))
</script>

<style scoped>
.vehicle-cover__options {
  --cu-btn-grid-min: 8.5rem;
}
.vehicle-cover__option {
  display: grid;
  gap: 2px;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.vehicle-cover__price {
  font-size: 0.75rem;
  font-weight: 400;
}
.vehicle-cover__hint {
  margin: 8px 0 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
