<!-- Cuánto paga de patente un modelo según el año: lo que declaran sus avisos, no la fórmula. -->
<template>
  <div>
    <VTable class="cu-mobile-cards" density="comfortable" data-testid="car-patente-table">
      <thead>
        <tr>
          <th scope="col">Año</th>
          <th scope="col" class="text-end">Patente anual</th>
          <th scope="col" class="text-end">Cada cuota en fecha</th>
          <th scope="col" class="text-end">Al contado</th>
          <th scope="col" class="text-end">Avisos</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="`${row.year}-${row.electric}`">
          <td data-label="Año">{{ row.year }}{{ row.electric ? ' (eléctrico)' : '' }}</td>
          <td data-label="Patente anual" class="text-end">
            {{ formatCarUyu(row.medianUyu) }}
            <span v-if="row.maxUyu > row.minUyu" class="d-block text-caption text-medium-emphasis">
              de {{ formatCarUyu(row.minUyu) }} a {{ formatCarUyu(row.maxUyu) }} según versión
            </span>
          </td>
          <td data-label="Cada cuota en fecha" class="text-end">
            {{ formatCarUyu(row.payments.instalmentOnTimeUyu) }}
          </td>
          <td data-label="Al contado" class="text-end">
            {{ formatCarUyu(row.payments.yearUpfrontUyu) }}
          </td>
          <td data-label="Avisos" class="text-end">{{ row.adverts }}</td>
        </tr>
      </tbody>
    </VTable>
    <p class="text-caption text-medium-emphasis mt-2 mb-0">
      Mediana de lo que declaran las automotoras en sus avisos, cuando el contado y la cuota cierran
      entre sí; sólo años con dos avisos o más. El importe exacto de un auto se consulta en el
      <a :href="PATENTE_CONSULTA_URL" target="_blank" rel="noopener">SUCIVE</a> con matrícula y
      padrón, y para otro valor está la
      <NuxtLink :to="localePath(PATENTE_CALCULATOR_PATH)">calculadora de patente</NuxtLink>.
    </p>
  </div>
</template>

<script setup lang="ts">
import { formatCarUyu } from '~/utils/carOwnership'
import type { PublicCarPatenteYear } from '~/utils/carsPublic'
import { PATENTE_CALCULATOR_PATH, patenteAmounts } from '~/utils/patenteCalculator'
import { PATENTE_CONSULTA_URL } from '~/utils/trafficFines'

const props = defineProps<{ years: readonly PublicCarPatenteYear[] }>()
const localePath = useLocalePath()
const rows = computed(() =>
  props.years.map(row => ({ ...row, payments: patenteAmounts(row.medianUyu) }))
)
</script>
