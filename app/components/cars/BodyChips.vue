<!-- Qué tipo de auto (hatchback, SUV, pick-up…): varias a la vez. Sin dos tipos para elegir, nada. -->
<template>
  <VChipGroup
    v-if="options.length"
    v-model="selected"
    multiple
    column
    class="body-chips"
    aria-label="Tipo de auto"
    data-testid="car-bodies"
  >
    <VChip
      v-for="body in options"
      :key="body"
      :value="body"
      :variant="selected.includes(body) ? 'flat' : 'tonal'"
      :color="selected.includes(body) ? 'primary' : undefined"
      >{{ CAR_BODY_LABELS[body] }}</VChip
    >
  </VChipGroup>
</template>

<script setup lang="ts">
import { CAR_BODY_LABELS } from '~/utils/cars'
import type { PublicCarBodyType } from '~/utils/carsPublic'

defineProps<{ options: readonly PublicCarBodyType[] }>()
const selected = defineModel<PublicCarBodyType[]>({ required: true })
</script>

<style scoped>
/* Vuetify deja 8px arriba y abajo de las fichas (4 del grupo y 4 de cada una): el aire entre bloques
   lo pone la página, y con los dos el título quedaba a 29px (dueño, 2026-12-26). */
.body-chips {
  margin-block: calc(-1 * var(--cu-space-2));
}
</style>
