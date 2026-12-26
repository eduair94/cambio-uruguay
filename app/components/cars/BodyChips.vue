<!-- Qué tipo de auto (hatchback, SUV, pick-up…): varias a la vez. Sin dos tipos para elegir, nada. -->
<template>
  <VChipGroup
    v-if="options.length"
    v-model="selected"
    multiple
    column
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
