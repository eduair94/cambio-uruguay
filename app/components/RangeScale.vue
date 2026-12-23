<!--
  Where one amount falls in a range: a track from `min` to `max`, the middle band, the median line, a
  thin mark per known price and the marker with its label. The sheet of a car uses it for its price
  against the same model and for what a dealer would pay.

    <RangeScale
      :min="8000" :max="14000" :band="[9500, 11000]" :median="10200" :value="12500"
      value-label="Este: US$ 12.500" min-text="US$ 8.000" max-text="US$ 14.000"
      band-text="mitad central US$ 9.500–11.000" label="…the whole message in words…"
    />

  `min` and `max` must include `value` and the band: the scale never hides who is out of range.
-->
<template>
  <div class="range-scale">
    <div
      class="range-scale__bar"
      :class="{ 'range-scale__bar--unlabelled': !valueLabel }"
      role="img"
      :aria-label="label"
    >
      <div class="range-scale__track" />
      <div class="range-scale__rail">
        <div
          class="range-scale__band"
          :style="{ left: `${at(band[0])}%`, width: `${at(band[1]) - at(band[0])}%` }"
        />
        <span
          v-for="(mark, index) in marks"
          :key="index"
          class="range-scale__mark"
          :style="{ left: `${at(mark)}%` }"
        />
        <div
          v-if="median !== null"
          class="range-scale__median"
          :style="{ left: `${at(median)}%` }"
        />
        <div class="range-scale__marker" :style="{ left: `${at(value)}%` }">
          <span v-if="valueLabel" :class="['range-scale__label', edge]">{{ valueLabel }}</span>
        </div>
      </div>
    </div>
    <div class="range-scale__legend">
      <span>{{ minText }}</span>
      <span>{{ bandText }}</span>
      <span>{{ maxText }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    min: number
    max: number
    band: readonly [number, number]
    value: number
    /** The scale in words, for who does not see it. */
    label: string
    median?: number | null
    /** One thin mark per known price. */
    marks?: readonly number[]
    /** Over the marker; without it, the marker alone. */
    valueLabel?: string
    minText?: string
    maxText?: string
    bandText?: string
  }>(),
  { median: null, marks: () => [], valueLabel: '', minText: '', maxText: '', bandText: '' }
)

const at = (amount: number): number => {
  if (props.max <= props.min) return 50
  return Math.min(100, Math.max(0, ((amount - props.min) / (props.max - props.min)) * 100))
}

/** Near an end the label leans inwards, so it never leaves the page. */
const edge = computed(() => {
  const left = at(props.value)
  return left < 15 ? 'range-scale__label--start' : left > 85 ? 'range-scale__label--end' : ''
})
</script>

<style scoped>
.range-scale__bar {
  position: relative;
  height: 44px;
  margin: 28px 0 4px;
}
.range-scale__bar--unlabelled {
  margin-top: 0;
}
/* The rail sits 8px inside each end so the marker (16px) never leaves the track, and the track runs
   edge to edge: the bar starts and ends exactly where the text above and below does. */
.range-scale__rail {
  position: absolute;
  inset: 0 8px;
}
.range-scale__track {
  position: absolute;
  left: 0;
  right: 0;
  top: 18px;
  height: 8px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.range-scale__band {
  position: absolute;
  top: 18px;
  height: 8px;
  border-radius: 4px;
  background: rgba(var(--v-theme-primary), 0.45);
}
.range-scale__mark {
  position: absolute;
  top: 30px;
  width: 2px;
  height: 8px;
  margin-left: -1px;
  border-radius: 1px;
  background: rgba(var(--v-theme-on-surface), 0.42);
}
.range-scale__median {
  position: absolute;
  top: 12px;
  width: 2px;
  height: 20px;
  margin-left: -1px;
  background: rgb(var(--v-theme-on-surface));
}
.range-scale__marker {
  position: absolute;
  top: 10px;
  width: 16px;
  height: 24px;
  margin-left: -8px;
  border-radius: 8px;
  background: rgb(var(--v-theme-primary));
  border: 2px solid rgb(var(--v-theme-surface));
}
.range-scale__label {
  position: absolute;
  bottom: 28px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.8rem;
  font-weight: 700;
}
.range-scale__label--start {
  left: 0;
  transform: none;
}
.range-scale__label--end {
  left: auto;
  right: 0;
  transform: none;
}
/* The ends stay at their edges and the middle wraps in its own column: with `flex-wrap` the maximum
   fell alone to the line below on a phone (2026-12-12). */
.range-scale__legend {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'min mid max';
  gap: 4px 8px;
  font-size: 0.75rem;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.range-scale__legend > :nth-child(1) {
  grid-area: min;
}
.range-scale__legend > :nth-child(2) {
  grid-area: mid;
  text-align: center;
}
.range-scale__legend > :nth-child(3) {
  grid-area: max;
  text-align: end;
}
/* On a phone the middle does not fit between the ends in one line: it takes its own, centred. */
@media (max-width: 599.98px) {
  .range-scale__legend {
    grid-template-columns: auto auto;
    grid-template-areas: 'min max' 'mid mid';
    justify-content: space-between;
  }
}
</style>
