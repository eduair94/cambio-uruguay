<!--
  El mercado en una tira: cada aviso comparable es una marca, la franja es la mitad central (del
  cuartil más barato al más caro) y, si la persona puso un precio, un marcador dice dónde cae. Es
  la barra de «¿Vale lo que piden?» de la ficha de autos, con los avisos a la vista: con diez
  comparables se ve de un vistazo si el rango sale de avisos apretados o de dos grupos separados.
-->
<template>
  <div class="market-strip" data-testid="vehicle-market-strip">
    <div class="market-strip__bar" role="img" :aria-label="label">
      <div class="market-strip__track" />
      <div class="market-strip__rail">
        <div
          class="market-strip__band"
          :style="{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }"
        />
        <span
          v-for="(price, index) in prices"
          :key="index"
          class="market-strip__tick"
          :style="{ left: `${at(price)}%` }"
        />
        <div class="market-strip__median" :style="{ left: `${at(mid)}%` }" />
        <div v-if="asking" class="market-strip__marker" :style="{ left: `${at(asking)}%` }">
          <span :class="['market-strip__marker-label', markerEdge]">
            Te piden: {{ money(asking) }}
          </span>
        </div>
      </div>
    </div>
    <div class="market-strip__scale text-caption text-medium-emphasis">
      <span>{{ money(domain.min) }}</span>
      <span>mitad central {{ money(low) }}–{{ money(high) }}</span>
      <span>{{ money(domain.max) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  /** Lo que pide cada comparable, en dólares. */
  prices: number[]
  low: number
  mid: number
  high: number
  /** El precio que te piden; sin él la tira sólo muestra el mercado. */
  asking?: number | null
  /** Cómo escribe los dólares la página que la usa (autos «US$», motos «USD»). */
  format?: (value: number) => string
}>()

const money = (value: number): string =>
  props.format ? props.format(value) : `US$ ${Math.round(value).toLocaleString('es-UY')}`

/** El dominio incluye el precio pedido aunque esté por fuera de todos los avisos. */
const domain = computed(() => {
  const values = [...props.prices, props.low, props.high, ...(props.asking ? [props.asking] : [])]
  return { min: Math.min(...values), max: Math.max(...values) }
})
const at = (price: number): number => {
  const { min, max } = domain.value
  if (max <= min) return 50
  return Math.min(100, Math.max(0, ((price - min) / (max - min)) * 100))
}
/** Cerca de un borde la etiqueta se apoya hacia adentro para no salirse de la página. */
const markerEdge = computed(() => {
  if (!props.asking) return ''
  const left = at(props.asking)
  return left < 18
    ? 'market-strip__marker-label--start'
    : left > 82
      ? 'market-strip__marker-label--end'
      : ''
})
const label = computed(
  () =>
    `${props.prices.length} avisos comparables de ${money(domain.value.min)} a ${money(domain.value.max)}; la mitad central va de ${money(props.low)} a ${money(props.high)} y la mediana es ${money(props.mid)}` +
    (props.asking ? `; te piden ${money(props.asking)}` : '')
)
</script>

<style scoped>
.market-strip__bar {
  position: relative;
  height: 48px;
  margin: 28px 0 4px;
}
.market-strip__rail {
  position: absolute;
  inset: 0 8px;
}
.market-strip__track {
  position: absolute;
  left: 0;
  right: 0;
  top: 18px;
  height: 12px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.market-strip__band {
  position: absolute;
  top: 18px;
  height: 12px;
  border-radius: 4px;
  background: rgba(var(--v-theme-primary), 0.35);
}
.market-strip__tick {
  position: absolute;
  top: 14px;
  width: 2px;
  height: 20px;
  margin-left: -1px;
  background: rgba(var(--v-theme-on-surface), 0.45);
}
.market-strip__median {
  position: absolute;
  top: 10px;
  width: 3px;
  height: 28px;
  margin-left: -1.5px;
  background: rgb(var(--v-theme-on-surface));
}
.market-strip__marker {
  position: absolute;
  top: 12px;
  width: 16px;
  height: 24px;
  margin-left: -8px;
  border-radius: 8px;
  background: rgb(var(--v-theme-primary));
  border: 2px solid rgb(var(--v-theme-surface));
}
.market-strip__marker-label {
  position: absolute;
  bottom: 28px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.8rem;
  font-weight: 700;
}
.market-strip__marker-label--start {
  left: 0;
  transform: none;
}
.market-strip__marker-label--end {
  left: auto;
  right: 0;
  transform: none;
}
.market-strip__scale {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
