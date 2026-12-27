<!--
  Las filas «tratamiento + monto + moneda» que comparten «¿Es caro mi presupuesto?» y «Contá cuánto
  pagaste». `checked` marca lo que falta o no cierra; antes de enviar no se marca nada.
-->
<template>
  <div class="price-rows">
    <fieldset v-for="(row, index) in rows" :key="row.id" class="price-rows__row">
      <legend class="d-sr-only">
        Tratamiento <span>{{ index + 1 }}</span>
      </legend>
      <VSelect
        :model-value="row.treatment"
        :items="TREATMENT_ITEMS"
        label="Tratamiento"
        class="price-rows__treatment"
        :error-messages="treatmentError(row)"
        hide-details="auto"
        data-testid="dental-row-treatment"
        @update:model-value="pickTreatment(row, $event)"
      />
      <DecimalField
        v-model="row.amount"
        thousands
        label="Monto"
        class="price-rows__amount"
        :error-messages="amountError(row)"
        hide-details="auto"
        data-testid="dental-row-amount"
      />
      <VSelect
        v-model="row.currency"
        :items="CURRENCY_ITEMS"
        label="Moneda"
        class="price-rows__currency"
        hide-details
      />
      <VBtn
        v-if="rows.length > 1"
        icon="mdi-close"
        variant="text"
        class="price-rows__remove"
        aria-label="Quitar este tratamiento"
        @click="remove(row.id)"
      />
    </fieldset>
    <VBtn
      v-if="rows.length < DENTAL_MAX_ROWS"
      variant="outlined"
      prepend-icon="mdi-plus"
      class="price-rows__add"
      data-testid="dental-row-add"
      @click="add"
    >
      Sumar un tratamiento
    </VBtn>
  </div>
</template>

<script setup lang="ts">
import {
  DENTAL_MAX_ROWS,
  DENTAL_TREATMENTS,
  dentalAmountIsPlausible,
  dentalTreatment,
  type DentalQuoteRow,
} from '~/utils/dentalPrices'

export type DentalEditableRow = DentalQuoteRow & { id: number }

const rows = defineModel<DentalEditableRow[]>({ required: true })
const props = withDefaults(defineProps<{ checked?: boolean }>(), { checked: false })

const TREATMENT_ITEMS = DENTAL_TREATMENTS.map(({ key, label }) => ({ value: key, title: label }))
const CURRENCY_ITEMS = [
  { value: 'UYU', title: 'Pesos' },
  { value: 'USD', title: 'Dólares' },
]

const nextId = () => Math.max(0, ...rows.value.map(row => row.id)) + 1
const add = () => rows.value.push({ id: nextId(), treatment: null, amount: null, currency: 'UYU' })
const remove = (id: number) => {
  rows.value = rows.value.filter(row => row.id !== id)
}

/** Con el monto vacío la moneda es la que usa ese tratamiento: los implantes se publican en dólares. */
function pickTreatment(row: DentalEditableRow, key: string | null) {
  row.treatment = key
  if (row.amount === null) row.currency = dentalTreatment(key)?.currency ?? row.currency
}

const treatmentError = (row: DentalEditableRow) =>
  props.checked && !row.treatment ? 'Elegí el tratamiento' : undefined
function amountError(row: DentalEditableRow) {
  if (!props.checked) return undefined
  if (row.amount === null) return 'Escribí el monto'
  const treatment = dentalTreatment(row.treatment)
  return treatment && !dentalAmountIsPlausible(treatment, row.amount, row.currency)
    ? 'Revisá el monto o la moneda'
    : undefined
}
</script>

<style scoped>
.price-rows {
  display: grid;
  gap: var(--cu-space-4);
}
.price-rows__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 48px;
  gap: 12px;
  align-items: start;
  border: 0;
  margin: 0;
  min-width: 0;
  padding: 0;
}
.price-rows__treatment {
  grid-column: 1 / -1;
}
.price-rows__add {
  justify-self: start;
}
@media (min-width: 700px) {
  .price-rows__row {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 48px;
  }
  .price-rows__treatment {
    grid-column: auto;
  }
}
</style>
