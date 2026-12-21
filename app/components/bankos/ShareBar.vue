<!--
  La barra que acompaña una cifra en las tablas de /descuentos-con-tarjeta-uruguay: cuánto es esa
  fila contra la que más tiene. Decorativa (la cifra va escrita al lado), de un solo color: el
  emisor o el rubro ya lo dice la primera celda.
-->
<template>
  <span class="share-bar" aria-hidden="true">
    <span class="share-bar__fill" :style="{ width }" />
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{
  /** El valor de la fila. */
  value: number
  /** El mayor valor de la columna. */
  max: number
}>()

/** Nunca menos de 2 %: una fila con pocas marcas igual muestra que tiene alguna. */
const width = computed(
  () => `${Math.max(2, Math.round((props.value / Math.max(1, props.max)) * 100))}%`
)
</script>

<style scoped>
.share-bar {
  display: inline-block;
  width: 72px;
  height: 8px;
  margin-inline-end: 8px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  vertical-align: middle;
  overflow: hidden;
}
.share-bar__fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: rgb(var(--v-theme-primary));
}
</style>
