<!--
  Qué precios publican los negocios de una lista, servicio por servicio: cuántos lo dicen, el más bajo y el más
  alto. Nunca un promedio. Una fila por servicio con tres negocios o más.
-->
<template>
  <FactTable
    :headers="[
      { key: 'label', title: 'Servicio' },
      { key: 'total', title: 'Cuántos lo publican', align: 'end' },
      { key: 'low', title: 'El más bajo', align: 'end' },
      { key: 'high', title: 'El más alto', align: 'end' },
    ]"
    :items="rows"
    :caption="`Precios que publican ${feminine ? 'las' : 'los'} ${noun} en su sitio web`"
  >
    <template #item.low="{ item }">
      <span>{{ negocioAmount({ amount: item.low, currency: item.currency }) }}</span>
    </template>
    <template #item.high="{ item }">
      <span>{{ negocioAmount({ amount: item.high, currency: item.currency }) }}</span>
    </template>
  </FactTable>
</template>

<script setup lang="ts">
import { type NegociosPriceRow, negocioAmount } from '~/utils/negocios'

defineProps<{ rows: readonly NegociosPriceRow[]; noun: string; feminine: boolean }>()
</script>
