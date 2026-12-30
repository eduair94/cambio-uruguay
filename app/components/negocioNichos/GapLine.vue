<!-- Cuántos hay en una zona contra los que tienen las parecidas, en una línea. -->
<template>
  <span>
    <template v-if="cell.count">Hay {{ formatCount(cell.count) }}.</template>
    <template v-else>No hay ninguno.</template>
    {{ ' ' }}
    <template v-if="expected > 1"
      >Zonas parecidas tienen cerca de {{ formatCount(expected) }}.</template
    >
    <template v-else-if="expected">Zonas parecidas tienen uno.</template>
    <template v-else>Zonas parecidas no suelen tener.</template>
  </span>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import { expectedCount, type NicheCell } from '~/utils/negocioNichos'

const props = defineProps<{ cell: NicheCell }>()
const expected = computed(() => expectedCount(props.cell))
</script>
