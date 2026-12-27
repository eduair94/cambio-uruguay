<!--
  Visitas por día, una barra por día y hoy al final. La cifra se lee arriba: la del último día, o la
  del que se toca o señala. La usan el bloque de cada ficha y la página de lo más visto.

  La escala empieza en cinco (utils/mostViewed.ts, visitsScale): con dos visitas en el mes, una barra
  de punta a punta decía «muchísimo». Un día sin visitas deja su marca, así se lee el mes entero.
-->
<template>
  <figure class="mv-bars">
    <figcaption class="mv-bars__reading">
      <span>{{ dayLabel(shown) }}</span>
      <b>{{ visitsLabel(days[shown]?.visits ?? 0) }}</b>
    </figcaption>
    <div class="mv-bars__chart" aria-hidden="true">
      <div
        class="mv-bars__plot"
        :class="{
          'mv-bars__plot--dense': days.length > 45,
          'mv-bars__plot--picking': picked !== null,
        }"
        @pointermove="read"
        @pointerdown="read"
        @pointerleave="picked = null"
      >
        <span
          v-for="(item, index) in days"
          :key="index"
          class="mv-bars__day"
          :class="{ 'mv-bars__day--on': shown === index }"
        >
          <span
            :class="{ 'mv-bars__none': !item.visits }"
            :style="{ height: `${(item.visits / top) * 100}%` }"
          />
        </span>
      </div>
      <span class="mv-bars__top">{{ viewsNumber(top) }}</span>
    </div>
    <div class="mv-bars__axis" aria-hidden="true">
      <span>{{ days.length ? viewsDay(days[0]!.day) : '' }}</span>
      <span>Hoy</span>
    </div>
  </figure>
</template>

<script setup lang="ts">
import { viewsDay, viewsNumber, visitsLabel, visitsScale } from '~/utils/mostViewed'

const props = defineProps<{ days: ReadonlyArray<{ day: string; visits: number }> }>()

const picked = ref<number | null>(null)
const last = computed(() => Math.max(props.days.length - 1, 0))
const shown = computed(() => Math.min(picked.value ?? last.value, last.value))
const top = computed(() => visitsScale(props.days.map(item => item.visits)))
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
  display: grid;
  gap: var(--cu-space-2);
  min-width: 0;
  margin: 0;
}
.mv-bars__reading,
.mv-bars__axis {
  display: flex;
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-meta);
  line-height: 1.35;
}
.mv-bars__reading {
  gap: var(--cu-space-2);
}
.mv-bars__reading b {
  color: rgb(var(--v-theme-on-surface));
  font-variant-numeric: tabular-nums;
}
.mv-bars__axis {
  justify-content: space-between;
  gap: var(--cu-space-3);
}
/* Dos líneas de guía, la de arriba con su cifra: la altura de una barra se puede leer. */
.mv-bars__chart {
  position: relative;
  border-top: 1px dashed var(--cu-panel-stroke);
  background: linear-gradient(var(--cu-panel-stroke), var(--cu-panel-stroke)) 0 50% / 100% 1px
    no-repeat;
}
.mv-bars__top {
  position: absolute;
  inset-block-start: 2px;
  inset-inline-start: 0;
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-label);
  font-variant-numeric: tabular-nums;
  line-height: 1.35;
  pointer-events: none;
}
.mv-bars__plot {
  display: flex;
  align-items: stretch;
  height: var(--mv-bars-height, 88px);
  border-bottom: 1px solid var(--cu-panel-stroke);
  touch-action: pan-y;
}
/* La columna entera es la zona que se toca; la barra deja aire a la siguiente. */
.mv-bars__day {
  display: flex;
  flex: 1 1 0;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  padding-inline: 1.5px;
}
.mv-bars__plot--dense .mv-bars__day {
  padding-inline: 0.5px;
}
.mv-bars__day > span {
  width: 100%;
  max-width: 20px;
  min-height: 4px;
  border-start-start-radius: 3px;
  border-start-end-radius: 3px;
  background: rgba(var(--v-theme-primary), 0.62);
  transition:
    height 0.3s cubic-bezier(0.16, 1, 0.3, 1),
    background-color 0.12s linear;
}
.mv-bars__day--on > span {
  background: rgb(var(--v-theme-primary));
}
.mv-bars__day > .mv-bars__none {
  min-height: 2px;
  background: rgba(var(--v-theme-on-surface), 0.2);
}
.mv-bars__plot--picking .mv-bars__day--on {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
@media (prefers-reduced-motion: reduce) {
  .mv-bars__day > span {
    transition: none;
  }
}
</style>
