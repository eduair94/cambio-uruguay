<template>
  <!--
    La nota de un ensayo de Latin NCAP. Protocolo 2020 en adelante: una sola nota. Protocolos 2010 y
    2016: ocupante adulto y ocupante infantil por separado, como los calificó Latin NCAP.
  -->
  <span v-if="inline" class="car-rating car-rating--inline">
    <template v-if="test.stars !== null">
      <CarsStars decorative :value="test.stars" :size="13" /> {{ test.stars }} de 5
    </template>
    <template v-else>
      adulto <CarsStars decorative :value="test.adult ?? 0" :size="13" /> {{ test.adult }} · niño
      <CarsStars decorative :value="test.child ?? 0" :size="13" /> {{ test.child }}
    </template>
  </span>
  <div v-else-if="test.stars !== null" class="car-rating car-rating--single">
    <CarsStars decorative :value="test.stars" :size="compact ? 16 : 22" />
    <span class="car-rating__score" :class="{ 'car-rating__score--compact': compact }">
      {{ test.stars }}<small>de 5 estrellas</small>
    </span>
  </div>
  <dl v-else class="car-rating car-rating--split">
    <div v-for="row in rows" :key="row.label">
      <dt>{{ row.label }}</dt>
      <dd>
        <CarsStars decorative :value="row.value" :size="compact ? 15 : 18" />
        <span>{{ row.value }} de 5</span>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import type { PublicCarSafetyTest } from '~/utils/carsPublic'

const props = defineProps<{
  test: Pick<PublicCarSafetyTest, 'stars' | 'adult' | 'child'>
  compact?: boolean
  inline?: boolean
}>()

const rows = computed(() => [
  { label: 'Ocupante adulto', value: props.test.adult ?? 0 },
  { label: 'Ocupante infantil', value: props.test.child ?? 0 },
])
</script>

<style scoped>
.car-rating--inline {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.car-rating--single {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.car-rating__score {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.car-rating__score--compact {
  font-size: 0.95rem;
}
.car-rating__score small {
  margin-left: 4px;
  font-size: 0.875rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-rating--split {
  display: grid;
  gap: 6px;
  margin: 0;
}
.car-rating--split div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 10px;
}
.car-rating--split dt {
  font-size: 0.875rem;
}
.car-rating--split dd {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
