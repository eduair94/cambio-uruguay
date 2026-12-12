<!--
  El veredicto sobre el precio de un auto («Por encima del mercado»): la misma marca junto al precio
  de la ficha y en «¿Vale lo que piden?». Color de estado como TINTA (`--cu-*-ink`): ámbar o verde
  crudos como texto chico no llegan al contraste en el tema claro (DESIGN.md, The Status Ink Rule).
-->
<template>
  <span class="car-verdict" :class="`car-verdict--${tone}`" data-testid="car-verdict">
    <VIcon :icon="icon" size="16" aria-hidden="true" />{{ CAR_VERDICT_LABELS[verdict] }}
  </span>
</template>

<script setup lang="ts">
import { CAR_VERDICT_LABELS } from '~/utils/carDetailHead'
import type { CarInsightVerdict } from '~/utils/carInsight'

const props = defineProps<{ verdict: CarInsightVerdict }>()

const tone = computed(() =>
  props.verdict === 'justo'
    ? 'fair'
    : props.verdict === 'bajo' || props.verdict === 'muy-bajo'
      ? 'low'
      : 'high'
)
const icon = computed(() =>
  tone.value === 'fair'
    ? 'mdi-equal'
    : tone.value === 'low'
      ? 'mdi-arrow-down-thin'
      : 'mdi-arrow-up-thin'
)
</script>

<style scoped>
.car-verdict {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px 4px 8px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
}
.car-verdict--low {
  color: var(--cu-success-ink);
}
.car-verdict--fair {
  color: var(--cu-info-ink);
}
.car-verdict--high {
  color: var(--cu-warning-ink);
}
</style>
