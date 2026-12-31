<!--
  Rows of a name and its bar: how many adverts name each guarantee, how the score of one is made, how
  opinions split. The figure is the datum and it is always written; the bar only lets the eye compare.
-->
<template>
  <SurfaceCard>
    <ul class="guarantee-bars cu-list-reset">
      <li v-for="row in rows" :key="row.label" class="guarantee-bars__row">
        <span class="guarantee-bars__label">
          <NuxtLink v-if="row.to" :to="localePath(row.to)">{{ glueFigures(row.label) }}</NuxtLink>
          <span v-else>{{ glueFigures(row.label) }}</span>
          <small v-if="row.note">{{ glueFigures(row.note) }}</small>
        </span>
        <PcBar :value="row.value" :max="max" :label="row.text" wide />
      </li>
    </ul>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'

defineProps<{
  rows: readonly { label: string; value: number; text: string; note?: string; to?: string }[]
  max: number
}>()

const localePath = useLocalePath()
</script>

<style scoped>
.guarantee-bars {
  display: grid;
  gap: var(--cu-space-4);
}
.guarantee-bars__row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  align-items: center;
  gap: var(--cu-space-2) var(--cu-space-5);
}
.guarantee-bars__label {
  font-weight: 600;
  line-height: 1.4;
}
.guarantee-bars__label small {
  display: block;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  font-weight: 400;
}
@media (max-width: 599px) {
  .guarantee-bars__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
