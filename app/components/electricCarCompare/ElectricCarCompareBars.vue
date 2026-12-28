<!--
  Who wins what, at a glance: one group of bars per figure, one bar per car, always in the same order
  and with the same mark (colour and shape) as its card. Every bar starts at zero, so half the length
  is half the figure.
-->
<template>
  <div class="ev-bars cu-compare-keys">
    <section v-for="group in groups" :key="group.id" class="cu-surface ev-bars__group">
      <h3 class="ev-bars__title">{{ group.title }}</h3>
      <p class="ev-bars__note">{{ group.note }}</p>
      <ul class="cu-list-reset ev-bars__list">
        <li v-for="bar in group.bars" :key="bar.index" class="ev-bars__row">
          <span class="ev-bars__name">
            <CarsCompareKeyMark :index="bar.index" />
            <span translate="no">{{ columns[bar.index]?.name }}</span>
          </span>
          <span class="ev-bars__value" :class="{ 'ev-bars__value--best': bar.best }">
            {{ bar.label }}
            <template v-if="bar.best">
              <VIcon icon="mdi-check-circle" size="16" />
              <span class="d-sr-only">El mejor</span>
            </template>
          </span>
          <span class="ev-bars__track" aria-hidden="true">
            <span
              class="ev-bars__fill"
              :style="{
                inlineSize: `${(bar.share * 100).toFixed(1)}%`,
                background: `var(--compare-key-${bar.index})`,
              }"
            />
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { evBars, type EvColumn } from '~/utils/electricCarCompare'

const props = defineProps<{ columns: EvColumn[] }>()
const groups = computed(() => evBars(props.columns))
</script>

<style scoped>
.ev-bars {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-card-gap);
}
.ev-bars__group {
  padding: var(--cu-space-4);
}
.ev-bars__title {
  margin: 0;
  font-size: var(--cu-font-body);
  line-height: 1.3;
}
.ev-bars__note {
  margin: 2px 0 0;
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-meta);
  line-height: 1.4;
}
.ev-bars__list {
  display: grid;
  gap: var(--cu-space-3);
  margin-top: var(--cu-space-3);
}
.ev-bars__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--cu-space-1) var(--cu-space-3);
  align-items: center;
  font-size: var(--cu-font-list);
  line-height: 1.4;
}
.ev-bars__name {
  display: flex;
  gap: var(--cu-space-2);
  align-items: center;
  min-width: 0;
}
.ev-bars__value {
  display: inline-flex;
  gap: var(--cu-space-1);
  align-items: center;
  font-variant-numeric: tabular-nums;
}
.ev-bars__value--best {
  color: var(--cu-success-ink);
  font-weight: 700;
}
.ev-bars__track {
  grid-column: 1 / -1;
  height: 8px;
  overflow: hidden;
  border-radius: var(--cu-radius-pill);
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.ev-bars__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  transition: inline-size 0.25s ease-out;
}
@media (prefers-reduced-motion: reduce) {
  .ev-bars__fill {
    transition: none;
  }
}
</style>
