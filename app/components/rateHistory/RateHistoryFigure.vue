<!-- A rate and the day it was read. -->
<template>
  <span class="figure">
    <strong>{{ rateRange(step.teaPct, step.teaMaxPct) }}</strong>
    <span class="figure__day cu-ink-soft">{{ formatIsoDay(day, locale) }}</span>
  </span>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import { rateRange } from '~/utils/loans'
import type { RateStep } from '~/utils/rateHistory'

defineProps<{ step: RateStep; day: string }>()
const { locale } = useI18n()
</script>

<style scoped>
.figure {
  display: inline-grid;
}
.figure__day {
  font-size: var(--cu-font-meta);
}
</style>
