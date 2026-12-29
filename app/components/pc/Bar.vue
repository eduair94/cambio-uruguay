<!-- Un valor con su barra: la cifra es el dato, la barra deja comparar las filas de un vistazo. -->
<template>
  <span class="pc-bar" :class="{ 'pc-bar--wide': wide }">
    <span class="pc-bar__value">{{ label ?? value }}</span>
    <span class="pc-bar__track" aria-hidden="true">
      <span class="pc-bar__fill" :style="{ inlineSize: `${share}%` }" />
    </span>
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{
  value: number
  max: number
  label?: string
  /** Todo el ancho que haya, y no los 120 px de una celda. */
  wide?: boolean
}>()
const share = computed(() =>
  props.max > 0 ? Math.max(2, Math.min(100, (100 * props.value) / props.max)) : 0
)
</script>

<style scoped>
.pc-bar {
  display: inline-grid;
  grid-template-columns: minmax(3.5ch, auto) minmax(48px, 120px);
  gap: var(--cu-space-2);
  align-items: center;
}
.pc-bar--wide {
  display: grid;
  grid-template-columns: 6ch minmax(0, 1fr);
}
.pc-bar__value {
  font-variant-numeric: tabular-nums;
}
.pc-bar__track {
  height: 8px;
  border-radius: var(--cu-radius-xs);
  background: rgba(var(--v-theme-on-surface), 0.08);
  overflow: hidden;
}
.pc-bar__fill {
  display: block;
  height: 100%;
  border-radius: var(--cu-radius-xs);
  background: rgb(var(--v-theme-primary));
}
</style>
