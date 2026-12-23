<!--
  Precios en columnas con su cifra arriba y su rótulo abajo: lo que pierde un auto por año y lo que se
  pide por cada año del modelo. Son pocas (hasta ocho): con la cifra escrita no hace falta un eje.
  Con siete u ocho en un teléfono las cifras no entran una al lado de la otra: pasan a renglones.
-->
<template>
  <div class="value-columns" role="img" :aria-label="label">
    <div class="value-columns__list" :class="{ 'value-columns__list--many': shown.length > 6 }">
      <div
        v-for="column in shown"
        :key="column.id"
        class="value-columns__item"
        :class="{ 'value-columns__item--on': column.on }"
        :style="{ '--share': column.share }"
        :title="column.hint"
      >
        <span class="value-columns__value">{{ column.value.toLocaleString('es-UY') }}</span>
        <span class="value-columns__fill" />
        <span class="value-columns__title">{{ column.title }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  columns: ReadonlyArray<{ id: string; title: string; value: number; on?: boolean; hint?: string }>
  /** La serie entera en palabras. */
  label: string
}>()

const shown = computed(() => {
  const max = Math.max(...props.columns.map(column => column.value), 1)
  return props.columns.map(column => ({
    ...column,
    share: Math.max(0.02, column.value / max).toFixed(3),
  }))
})
</script>

<style scoped>
.value-columns {
  container-type: inline-size;
}
.value-columns__list {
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
  height: calc(var(--share) * 96px);
  border-radius: 4px 4px 0 0;
  background: rgba(var(--v-theme-on-surface), 0.18);
}
.value-columns__title {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
@container (max-width: 360px) {
  .value-columns__list--many {
    display: grid;
    gap: 8px;
  }
  .value-columns__list--many .value-columns__item {
    grid-template-columns: 4ch minmax(0, 1fr) 7ch;
    gap: 8px;
    align-items: center;
    justify-items: start;
  }
  .value-columns__list--many .value-columns__title {
    order: -1;
  }
  .value-columns__list--many .value-columns__value {
    order: 1;
    justify-self: end;
  }
  .value-columns__list--many .value-columns__fill {
    width: calc(var(--share) * 100%);
    max-width: none;
    height: 12px;
    border-radius: 0 4px 4px 0;
  }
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
