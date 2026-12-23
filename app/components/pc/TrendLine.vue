<!--
  La serie de un rubro como línea chica, con la MISMA escala en todas las filas: si cada una se
  estirara a su propio mínimo y máximo, un rubro quieto parecería una montaña rusa. La raya fina es
  el precio del primer día. La cifra va en la columna de al lado.
-->
<template>
  <svg
    v-if="line"
    :viewBox="`0 0 ${W} ${H}`"
    class="pc-trend"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <line x1="0" :x2="W" :y1="y(100)" :y2="y(100)" class="pc-trend__base" />
    <polyline :points="line" class="pc-trend__line" />
  </svg>
</template>

<script setup lang="ts">
const props = defineProps<{ values: readonly number[]; min: number; max: number }>()
const W = 100
const H = 28
const y = (value: number) =>
  Number((H - 1 - ((value - props.min) / (props.max - props.min || 1)) * (H - 2)).toFixed(1))
const line = computed(() =>
  props.values.length < 2
    ? ''
    : props.values
        .map(
          (value, index) => `${((index * W) / (props.values.length - 1)).toFixed(1)},${y(value)}`
        )
        .join(' ')
)
</script>

<style scoped>
.pc-trend {
  display: block;
  width: 100%;
  min-width: 96px;
  max-width: 180px;
  height: 28px;
}
.pc-trend line,
.pc-trend polyline {
  fill: none;
  vector-effect: non-scaling-stroke;
}
.pc-trend__base {
  stroke: rgba(var(--v-theme-on-surface), 0.25);
  stroke-width: 1;
}
.pc-trend__line {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
}
</style>
