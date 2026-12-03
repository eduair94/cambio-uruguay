<template>
  <!-- Cinco estrellas de Latin NCAP, llenas hasta la nota. Para un lector de pantalla, la nota en texto
       (o nada, con `decorative`, cuando el número ya está escrito al lado). -->
  <span
    class="car-stars"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : starsLabel(value)"
    :aria-hidden="decorative ? 'true' : undefined"
  >
    <VIcon
      v-for="index in 5"
      :key="index"
      :icon="index <= value ? 'mdi-star' : 'mdi-star-outline'"
      :size="size"
      :class="index <= value ? 'car-stars__on' : 'car-stars__off'"
      aria-hidden="true"
    />
  </span>
</template>

<script setup lang="ts">
import { starsLabel } from '~/utils/carSafety'

withDefaults(defineProps<{ value: number; size?: number; decorative?: boolean }>(), { size: 18 })
</script>

<style scoped>
.car-stars {
  display: inline-flex;
  flex: none;
  gap: 0;
}
/* El ámbar de DESIGN.md mezclado hacia la tinta de la superficie: legible en claro y en oscuro. */
.car-stars__on {
  color: color-mix(in srgb, #ff8f00 75%, rgb(var(--v-theme-on-surface)));
}
.car-stars__off {
  color: rgba(var(--v-theme-on-surface), 0.3);
}
</style>
