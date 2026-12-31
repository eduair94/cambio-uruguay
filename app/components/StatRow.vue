<!--
  The two to four figures a page is about, side by side: a `StatTile` per figure in its own card.
  Under the head (the `after` slot of `ContentPage`) or first in a section. Two per row on a phone.

    <StatRow :stats="[{ label: 'Común', value: '$ 502', note: 'se paga al agendar' }]" />

  `#default="{ stat }"` draws each card's content some other way (a chart, a chip beside the figure).
  Label / value pairs without a headline figure are `<FactsGrid>`.
-->
<template>
  <div class="stat-row">
    <SurfaceCard v-for="stat in stats" :key="stat.label" padding="compact" stretch>
      <slot :stat="stat"><StatTile v-bind="stat" :value="wholeFigure(stat.value)" /></slot>
    </SurfaceCard>
  </div>
</template>

<script setup lang="ts" generic="T extends { label: string; value: string; note?: string }">
defineProps<{ stats: readonly T[] }>()

/** «US$ 9.500» never breaks after the currency: a figure too wide for half a row takes a row. */
const wholeFigure = (value: string) =>
  value.length <= 14 ? value.replaceAll(' ', '\u00A0') : value
</script>

<style scoped>
.stat-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--cu-space-4);
}
/* On a phone four short figures one under the other took 380px. Flex and not two fixed columns:
   a tile grows to its longest word, so a wide amount moves to its own row and never overflows. */
@media (max-width: 599px) {
  .stat-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--cu-space-2);
  }
  .stat-row > .surface-card {
    flex: 1 1 calc(50% - var(--cu-space-1));
    min-width: min-content;
    max-width: 100%;
    /* `stretch` is 100% of the whole wrapping row; the line already evens the heights. */
    height: auto;
  }
  .stat-row :deep(.stat-tile__value) {
    overflow-wrap: break-word;
  }
}
</style>
