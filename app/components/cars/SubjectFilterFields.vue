<template>
  <div class="subject-filters">
    <VTextField
      :model-value="model.priceMax"
      label="Precio máximo (US$)"
      inputmode="numeric"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('priceMax', value)"
    />
    <!-- Año y kilómetros a lo ancho: de a dos, a media columna, los rótulos se cortaban en
         «Año des…» y «Km máx…». -->
    <VTextField
      :model-value="model.yearMin"
      label="Año desde"
      inputmode="numeric"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('yearMin', value)"
    />
    <VTextField
      :model-value="model.kmMax"
      label="Km máximo"
      inputmode="numeric"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('kmMax', value)"
    />
    <!-- El borrador es todo texto: la lista viaja separada por coma, como en la URL. -->
    <VSelect
      :model-value="model.fuel ? model.fuel.split(',') : []"
      :items="fuelItems"
      label="Combustible"
      placeholder="Cualquier combustible"
      persistent-placeholder
      multiple
      :chips="Boolean(model.fuel)"
      closable-chips
      clearable
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="(value: string[] | null) => set('fuel', (value ?? []).join(','))"
    />
    <VSelect
      :model-value="model.body"
      :items="bodyItems"
      label="Carrocería"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('body', value)"
    />
    <VSelect
      :model-value="model.transmission"
      :items="transmissionItems"
      label="Caja"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('transmission', value)"
    />
    <VSelect
      :model-value="model.l100Max"
      :items="consumptionItems"
      label="Consumo"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('l100Max', value)"
    >
      <template #append-inner>
        <DirectoryFieldHelp label="Consumo" text="Del aviso o estimado por modelo" />
      </template>
    </VSelect>
    <VSelect
      :model-value="model.department"
      :items="departmentItems"
      label="Departamento"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('department', value)"
    />
    <VSelect
      :model-value="model.seller"
      :items="sellerItems"
      label="Vende"
      density="comfortable"
      variant="outlined"
      hide-details
      @update:model-value="value => set('seller', value)"
    />
  </div>
</template>

<script setup lang="ts">
// Los filtros sobre el aviso que comparten oportunidades y autos con deuda (`CarSubjectFilters`).
// Un solo formulario para las dos listas: si una suma un filtro, la otra también, y quien filtra por
// consumo en una no descubre que la otra no lo tiene.
import {
  CAR_BODY_LABELS,
  CAR_BODY_TYPES,
  CAR_CONSUMPTION_STEPS,
  CAR_DEPARTMENTS,
  CAR_FUELS,
  CAR_FUEL_LABELS,
  CAR_SELLERS,
  CAR_SELLER_LABELS,
  CAR_TRANSMISSIONS,
  CAR_TRANSMISSION_LABELS,
  type CarSubjectDraft,
} from '~/utils/cars'
import { economyCapLabel } from '~/utils/carEconomyUnits'

const model = defineModel<CarSubjectDraft>({ required: true })

function set(key: keyof CarSubjectDraft, value: string | null): void {
  // `clearable` and an emptied field give null; the draft only holds text.
  model.value = { ...model.value, [key]: value ?? '' }
}

const fuelItems = CAR_FUELS.map(value => ({ title: CAR_FUEL_LABELS[value], value }))
const bodyItems = [
  { title: 'Cualquier carrocería', value: '' },
  ...CAR_BODY_TYPES.map(value => ({ title: CAR_BODY_LABELS[value], value })),
]
const transmissionItems = [
  { title: 'Cualquier caja', value: '' },
  ...CAR_TRANSMISSIONS.map(value => ({ title: CAR_TRANSMISSION_LABELS[value], value })),
]
// En la unidad que eligió la persona; el valor del filtro sigue siendo litros cada 100 km.
const { unit: economyUnit } = useCarEconomyUnit()
const consumptionItems = computed(() => [
  { title: 'Cualquier consumo', value: '' },
  ...CAR_CONSUMPTION_STEPS.map(value => ({
    title: economyCapLabel(value, economyUnit.value),
    value: String(value),
  })),
])
const departmentItems = [
  { title: 'Todo el país', value: '' },
  ...CAR_DEPARTMENTS.map(value => ({ title: value, value })),
]
const sellerItems = [
  { title: 'Dueño o automotora', value: '' },
  ...CAR_SELLERS.map(value => ({ title: CAR_SELLER_LABELS[value], value })),
]
</script>

<style scoped>
.subject-filters {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
