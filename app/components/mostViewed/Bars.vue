<!--
  Visitas por día, una barra por día y hoy al final. La cifra se lee arriba: la del último día, o la
  del que se toca o señala. La usan el bloque de cada ficha y la página de lo más visto.
-->
<template>
  <figure class="mv-bars">
    <figcaption class="mv-bars__reading">
      <span>{{ dayLabel(shown) }}</span>
      <b>{{ visitsLabel(days[shown]?.visits ?? 0) }}</b>
    </figcaption>
    <div
      class="mv-bars__plot"
      :class="{ 'mv-bars__plot--dense': days.length > 45 }"
      aria-hidden="true"
      @pointermove="read"
      @pointerdown="read"
      @pointerleave="picked = null"
    >
      <span
        v-for="(item, index) in days"
        :key="item.day"
        class="mv-bars__day"
        :class="{ 'mv-bars__day--on': picked === index }"
      >
        <span v-if="item.visits" :style="{ height: `${(item.visits / highest) * 100}%` }" />
      </span>
    </div>
    <div class="mv-bars__axis" aria-hidden="true">
      <span>{{ days.length ? viewsDay(days[0]!.day) : '' }}</span>
      <span>Hoy</span>
    </div>
  </figure>
</template>

<script setup lang="ts">
import { viewsDay, visitsLabel } from '~/utils/mostViewed'

const props = defineProps<{ days: ReadonlyArray<{ day: string; visits: number }> }>()

const picked = ref<number | null>(null)
const last = computed(() => Math.max(props.days.length - 1, 0))
const shown = computed(() => Math.min(picked.value ?? last.value, last.value))
const highest = computed(() => Math.max(1, ...props.days.map(item => item.visits)))
const dayLabel = (index: number) =>
  index === last.value ? 'Hoy' : viewsDay(props.days[index]?.day ?? '')

function read(event: PointerEvent) {
  const plot = event.currentTarget as HTMLElement
  const { left, width } = plot.getBoundingClientRect()
  if (!width || !props.days.length) return
  const along = (event.clientX - left) / width
  // En árabe y en hebreo hoy queda a la izquierda.
  const from = getComputedStyle(plot).direction === 'rtl' ? 1 - along : along
  picked.value = Math.min(Math.max(Math.floor(from * props.days.length), 0), last.value)
}
</script>

<style scoped>
.mv-bars {
  margin: 0;
  min-width: 0;
}
.mv-bars__reading,
.mv-bars__axis {
  display: flex;
  justify-content: space-between;
  gap: var(--cu-space-3);
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-meta);
  line-height: 1.5;
}
.mv-bars__reading b {
  font-variant-numeric: tabular-nums;
}
.mv-bars__plot {
  display: flex;
  align-items: stretch;
  height: var(--mv-bars-height, 56px);
  border-bottom: 1px solid var(--cu-panel-stroke);
  touch-action: pan-y;
}
/* La columna entera es la zona que se toca; la barra deja 2 px de aire a la siguiente. */
.mv-bars__day {
  display: flex;
  flex: 1 1 0;
  align-items: flex-end;
  min-width: 0;
  padding-inline: 1px;
}
.mv-bars__plot--dense .mv-bars__day {
  padding-inline: 0.5px;
}
.mv-bars__day > span {
  width: 100%;
  min-height: 3px;
  border-start-start-radius: 2px;
  border-start-end-radius: 2px;
  background: rgb(var(--v-theme-primary));
}
.mv-bars__day--on {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
</style>
