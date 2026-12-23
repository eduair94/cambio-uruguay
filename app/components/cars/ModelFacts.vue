<template>
  <CarsFigureBlock
    v-if="rows.length"
    title="Lo que el aviso no dice"
    icon="mdi-information-outline"
    data-testid="car-model-facts"
  >
    <template #end>
      <VChip size="small" color="primary" variant="tonal">≈ del modelo</VChip>
    </template>
    <dl class="car-facts">
      <div v-for="row in rows" :key="row.label">
        <dt>{{ row.label }}</dt>
        <dd>{{ row.value }}</dd>
      </div>
    </dl>
    <p class="car-facts__note">{{ CAR_MODEL_FACTS_NOTE }}</p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import { CAR_MODEL_FACTS_NOTE, carModelFactRows } from '~/utils/carModelFacts'
import type { PublicCarModelFacts } from '~/utils/carsPublic'

/** Puertas, caja, motor, plazas y tracción que declara el resto de su modelo (classes/autos/modelFacts.ts). */
const props = defineProps<{ facts: PublicCarModelFacts | null | undefined }>()
const rows = computed(() => carModelFactRows(props.facts))
</script>

<style scoped>
.car-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: 8px 16px;
  margin: 0;
}
.car-facts dt {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-facts dd {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 700;
}
.car-facts__note {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
