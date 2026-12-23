<!--
  Precios en columnas con su cifra arriba y su rótulo abajo: lo que pierde un auto por año y lo que se
  pide por cada año del modelo. Son pocas (hasta ocho): con la cifra escrita no hace falta un eje.
-->
<template>
  <div class="value-columns" role="img" :aria-label="label">
    <div
      v-for="column in shown"
      :key="column.id"
      class="value-columns__item"
      :class="{ 'value-columns__item--on': column.on }"
      :title="column.hint"
    >
      <span class="value-columns__value">{{ column.value.toLocaleString('es-UY') }}</span>
      <span class="value-columns__fill" :style="{ height: `${column.height}px` }" />
      <span class="value-columns__title">{{ column.title }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
/** El alto de la columna más alta. */
const TALLEST_PX = 96

const props = defineProps<{
  columns: ReadonlyArray<{ id: string; title: string; value: number; on?: boolean; hint?: string }>
  /** La serie entera en palabras. */
  label: string
}>()

const shown = computed(() => {
  const max = Math.max(...props.columns.map(column => column.value), 1)
  return props.columns.map(column => ({
    ...column,
    height: Math.max(2, Math.round((column.value / max) * TALLEST_PX)),
  }))
})
</script>

<style scoped>
.value-columns {
  display: flex;
  gap: 4px;
  align-items: flex-end;
  font-size: 0.75rem;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.value-columns__item {
  display: grid;
  flex: 1 1 0;
  gap: 4px;
  justify-items: center;
  min-width: 0;
}
.value-columns__fill {
  width: 100%;
  max-width: 40px;
  border-radius: 4px 4px 0 0;
  background: rgba(var(--v-theme-on-surface), 0.18);
}
.value-columns__title {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.value-columns__item--on .value-columns__fill {
  background: rgb(var(--v-theme-primary));
}
.value-columns__item--on .value-columns__value,
.value-columns__item--on .value-columns__title {
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}
</style>
