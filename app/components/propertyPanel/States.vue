<!-- How many followed homes are above, in or below their price. Each figure filters the table. -->
<template>
  <div>
    <div class="panel-states" role="group" aria-label="Filtrar por precio">
      <VBtn
        v-for="tile in tiles"
        :key="tile.state"
        :variant="tile.active ? 'tonal' : 'outlined'"
        :color="tile.active ? 'primary' : undefined"
        :aria-pressed="tile.active"
        height="auto"
        class="panel-states__tile"
        :data-testid="`panel-state-${tile.state}`"
        @click="emit('toggle', tile.state)"
      >
        <span class="panel-states__count">{{ formatNumber(tile.count, 0) }}</span>
        <span class="panel-states__label">{{ tile.label }}</span>
      </VBtn>
    </div>
    <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
      <span
        >Para revisar primero: piden 15 % más que las parecidas, o más, y llevan más de una vez y
        media lo de su zona.</span
      >
      <span v-if="summary.unlike" class="ms-1"
        >Muy distintas de las parecidas, sin contar: {{ formatNumber(summary.unlike, 0) }}.</span
      >
    </p>
  </div>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import { multiFilterList } from '~/utils/multiFilter'
import {
  PANEL_STATE_LABEL,
  PANEL_STATES,
  type PanelState,
  type PanelSummary,
} from '~/utils/propertyPanel'

const props = defineProps<{ summary: PanelSummary; picked: string }>()
const emit = defineEmits<{ toggle: [state: PanelState] }>()
const tiles = computed(() =>
  PANEL_STATES.map(state => ({
    state,
    label: PANEL_STATE_LABEL[state],
    count: props.summary[state],
    active: multiFilterList(props.picked).includes(state),
  }))
)
</script>

<style scoped>
.panel-states {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}
.panel-states__tile {
  justify-content: flex-start;
  padding: 12px 16px;
  border-radius: 12px;
  text-align: start;
  white-space: normal;
}
.panel-states__tile.v-btn--variant-outlined {
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.panel-states__tile :deep(.v-btn__content) {
  flex-direction: column;
  align-items: flex-start;
  white-space: normal;
}
.panel-states__count {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.panel-states__label {
  font-size: 0.8rem;
}
@media (max-width: 959px) {
  .panel-states {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .panel-states__tile:first-child {
    grid-column: 1 / -1;
  }
}
</style>
