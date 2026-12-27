<template>
  <figure class="ine-chart" :aria-label="title">
    <figcaption class="ine-chart__title">{{ title }}</figcaption>
    <div class="ine-chart__plot">
      <span
        v-for="t in ticks"
        :key="`l${t.v}`"
        class="ine-chart__tick"
        :style="{ top: `${(t.y / H) * 100}%` }"
        >{{ format(t.v) }}</span
      >
      <div
        class="ine-chart__area"
        tabindex="0"
        role="img"
        :aria-label="ariaSummary"
        @pointermove="onMove"
        @pointerleave="active = null"
        @keydown="onKey"
        @blur="active = null"
      >
        <svg
          :viewBox="`0 0 ${W} ${H}`"
          preserveAspectRatio="none"
          class="ine-chart__svg"
          aria-hidden="true"
        >
          <g class="ine-chart__grid">
            <line v-for="t in ticks" :key="t.v" :x1="0" :x2="W" :y1="t.y" :y2="t.y" />
          </g>
          <path class="ine-chart__line" :d="path" vector-effect="non-scaling-stroke" />
          <line
            v-if="active !== null && pts[active]"
            class="ine-chart__cross"
            :x1="pts[active]!.x"
            :x2="pts[active]!.x"
            :y1="PAD_T"
            :y2="H - PAD_B"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <!-- Markers and the tooltip in HTML so they keep their size when the SVG stretches. -->
        <span
          v-if="last"
          class="ine-chart__dot"
          :style="{ left: `${(last.x / W) * 100}%`, top: `${(last.y / H) * 100}%` }"
        />
        <span
          v-if="active !== null && pts[active]"
          class="ine-chart__dot"
          :style="{ left: `${(pts[active]!.x / W) * 100}%`, top: `${(pts[active]!.y / H) * 100}%` }"
        />
        <div
          v-if="active !== null && pts[active]"
          class="ine-chart__tip"
          :class="{ 'ine-chart__tip--left': pts[active]!.x > W * 0.6 }"
          :style="{ left: `${(pts[active]!.x / W) * 100}%` }"
          role="status"
        >
          <span class="ine-chart__tip-period">{{ points[active]!.label }}</span>
          <strong>{{ format(points[active]!.valor) }}</strong>
        </div>
      </div>
    </div>
    <div class="ine-chart__axis">
      <span>{{ points[0]?.label }}</span>
      <span>{{ points[points.length - 1]?.label }}</span>
    </div>
  </figure>
</template>

<script setup lang="ts">
const props = defineProps<{
  title: string
  points: ReadonlyArray<{ label: string; valor: number }>
  format: (v: number) => string
}>()

const W = 600
const H = 200
const PAD_R = 8
const PAD_T = 12
const PAD_B = 12

const active = ref<number | null>(null)

const range = computed(() => {
  const vals = props.points.map(p => p.valor)
  let min = Math.min(...vals)
  let max = Math.max(...vals)
  if (min === max) {
    min -= Math.abs(min) * 0.05 || 1
    max += Math.abs(max) * 0.05 || 1
  }
  const pad = (max - min) * 0.08
  return { min: min - pad, max: max + pad }
})

const yOf = (v: number) =>
  PAD_T + (1 - (v - range.value.min) / (range.value.max - range.value.min)) * (H - PAD_T - PAD_B)

const pts = computed(() => {
  const n = props.points.length
  return props.points.map((p, i) => ({
    x: n === 1 ? W / 2 : (i / (n - 1)) * (W - PAD_R),
    y: yOf(p.valor),
  }))
})

const last = computed(() => pts.value[pts.value.length - 1] ?? null)

const path = computed(() =>
  pts.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')
)

/** Three recessive gridlines: low, middle, high of the drawn range. */
const ticks = computed(() => {
  const { min, max } = range.value
  return [0.15, 0.5, 0.85].map(f => {
    const v = min + (max - min) * f
    return { v, y: yOf(v) }
  })
})

const ariaSummary = computed(() => {
  const first = props.points[0]
  const end = props.points[props.points.length - 1]
  if (!first || !end) return props.title
  return `${props.title}: de ${props.format(first.valor)} en ${first.label} a ${props.format(end.valor)} en ${end.label}. Usá las flechas para recorrer los puntos.`
})

function onMove(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  const x = ((e.clientX - rect.left) / rect.width) * W
  let best = 0
  pts.value.forEach((p, i) => {
    if (Math.abs(p.x - x) < Math.abs(pts.value[best]!.x - x)) best = i
  })
  active.value = best
}

function onKey(e: KeyboardEvent) {
  const n = props.points.length
  if (!n) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    const cur = active.value ?? n - 1
    active.value = Math.min(n - 1, Math.max(0, cur + (e.key === 'ArrowRight' ? 1 : -1)))
  } else if (e.key === 'Home') active.value = 0
  else if (e.key === 'End') active.value = n - 1
}
</script>

<style scoped>
.ine-chart {
  margin: 0;
  min-width: 0;
}

.ine-chart__title {
  font-size: 0.875rem;
  font-weight: 600;
  margin-bottom: 8px;
}

.ine-chart__plot {
  position: relative;
  height: 200px;
  padding-left: 56px; /* room for the tick labels */
}

.ine-chart__area {
  position: relative;
  height: 100%;
  border-radius: 4px;
  outline-offset: 4px;
  touch-action: pan-y;
  cursor: crosshair;
}

.ine-chart__svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.ine-chart__grid line {
  stroke: rgba(var(--v-border-color), 0.14);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

.ine-chart__line {
  fill: none;
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.ine-chart__cross {
  stroke: rgba(var(--v-theme-on-surface), 0.32);
  stroke-width: 1;
}

.ine-chart__tick {
  position: absolute;
  left: 0;
  width: 52px;
  transform: translateY(-50%);
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
  text-align: right;
  padding-right: 8px;
  pointer-events: none;
}

.ine-chart__dot {
  position: absolute;
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface));
  pointer-events: none;
}

.ine-chart__tip {
  position: absolute;
  top: 0;
  transform: translateX(12px);
  display: grid;
  gap: 4px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.16);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
  z-index: 1;
}

.ine-chart__tip--left {
  transform: translateX(calc(-100% - 12px));
}

.ine-chart__tip-period {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.ine-chart__axis {
  display: flex;
  justify-content: space-between;
  padding-left: 56px;
  margin-top: 4px;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
}
</style>
