<!-- Qué pasa con un rubro en una zona, en una palabra. Donde la ley no deja abrir, eso va primero. -->
<template>
  <span class="verdict">
    <VIcon :icon="icon" size="18" aria-hidden="true" />
    <span>{{ label }}</span>
  </span>
</template>

<script setup lang="ts">
import { type NicheCell, verdictLabel, verdictIcon } from '~/utils/negocioNichos'

const props = defineProps<{ cell: NicheCell }>()
const label = computed(() => verdictLabel(props.cell))
const icon = computed(() => verdictIcon(props.cell))
</script>

<style scoped>
.verdict {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-weight: 600;
}
</style>
