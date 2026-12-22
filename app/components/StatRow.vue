<!--
  The two to four figures a page is about, side by side: a `StatTile` per figure in its own card.
  Under the head (the `after` slot of `ContentPage`) or first in a section.

    <StatRow :stats="[{ label: 'Común', value: '$ 502', note: 'se paga al agendar' }]" />

  `#default="{ stat }"` draws each card's content some other way (a chart, a chip beside the figure).
  Label / value pairs without a headline figure are `<FactsGrid>`.
-->
<template>
  <div class="stat-row">
    <SurfaceCard v-for="stat in stats" :key="stat.label" padding="compact" stretch>
      <slot :stat="stat"><StatTile v-bind="stat" /></slot>
    </SurfaceCard>
  </div>
</template>

<script setup lang="ts">
defineProps<{ stats: ReadonlyArray<{ label: string; value: string; note?: string }> }>()
</script>

<style scoped>
.stat-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--cu-space-4);
}
</style>
