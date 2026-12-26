<!-- «★ 4,5 (12) en Google Maps»: el promedio que publica Google, nombrado como suyo. -->
<template>
  <span class="rs-rating" role="img" :aria-label="label">
    <VIcon size="18" color="warning" aria-hidden="true">mdi-star</VIcon>
    <span aria-hidden="true"
      ><strong>{{ score }}</strong> ({{ google.count.toLocaleString('es-UY') }}) en Google
      Maps</span
    >
  </span>
</template>

<script setup lang="ts">
import type { ResidencialGoogle } from '~/utils/residenciales'

const props = defineProps<{ google: ResidencialGoogle & { rating: number } }>()
const score = computed(() =>
  props.google.rating.toLocaleString('es-UY', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
)
const label = computed(
  () =>
    `${score.value} de 5 en Google Maps, con ${props.google.count} ${props.google.count === 1 ? 'opinión' : 'opiniones'}`
)
</script>

<style scoped>
.rs-rating {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}
</style>
