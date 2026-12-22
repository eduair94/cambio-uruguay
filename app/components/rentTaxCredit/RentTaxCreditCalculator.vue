<!--
  How much the credit can be at most, from the rent the reader types.

  Its own component because no piece of the kit computes: `StatRow` and `KeyNote` show a figure the
  page already knows. The figure is labelled as a CEILING: what comes back depends on the IRPF the
  person owes, which this page does not know. The sum runs in the browser and asks for nothing.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="monthlyRent"
          thousands
          variant="outlined"
          label="Alquiler por mes (en pesos)"
          density="comfortable"
          hide-details
          prefix="$"
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VSelect
          v-model="months"
          :items="MONTHS"
          variant="outlined"
          label="Meses pagados en el año"
          density="comfortable"
          hide-details
        />
      </VCol>
    </VRow>
    <div class="mt-5" aria-live="polite">
      <StatTile
        v-if="ceiling !== null"
        label="Techo del crédito del año"
        :value="`Hasta $ ${formatNumber(ceiling, 0)}`"
        note="No es lo que vas a cobrar: se descuenta del IRPF que generaste y lo que sobre no da derecho a devolución."
      />
      <p v-else class="text-body-2 text-medium-emphasis">
        Escribí el alquiler mensual y los meses que pagaste para ver el techo del crédito.
      </p>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import { rentCreditCeilingFromMonthly } from '~/utils/rentTaxCredit'

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)

const monthlyRent = ref<number | null>(null)
const months = ref(12)

const ceiling = computed(() => rentCreditCeilingFromMonthly(monthlyRent.value ?? 0, months.value))
</script>
