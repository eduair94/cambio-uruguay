<!--
  What the fine for paying late adds, from the amount of the bill and the days gone by.

  Its own component because no piece of the kit computes. It shows the FINE only: the surcharge on top
  runs on a yearly rate the city does not publish as a figure, and the note says so.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="amount"
          thousands
          variant="outlined"
          label="Importe de la factura (en pesos)"
          density="comfortable"
          hide-details
          prefix="$"
        />
      </VCol>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="days"
          variant="outlined"
          label="Días de atraso"
          density="comfortable"
          hide-details
        />
      </VCol>
    </VRow>
    <div class="mt-5" aria-live="polite">
      <StatTile
        v-if="fine !== null"
        label="Multa por pagar tarde"
        :value="`$ ${formatNumber(fine, 0)}`"
        note="Falta sumar el recargo, que corre desde el vencimiento, y el ajuste por inflación después del día 30."
      />
      <p v-else class="text-body-2 text-medium-emphasis">
        Escribí el importe y los días de atraso para ver la multa.
      </p>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import { householdTaxLateFine } from '~/utils/householdTax'

const amount = ref<number | null>(1500)
const days = ref<number | null>(10)

const fine = computed(() => householdTaxLateFine(amount.value ?? 0, days.value ?? 0))
</script>
