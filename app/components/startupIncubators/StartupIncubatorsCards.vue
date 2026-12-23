<!--
  Incubators side by side: what each asks for, what it costs, what it keeps and until when it takes
  projects. The same four facts in every card, so two of them compare at a glance.
-->
<template>
  <ul class="incubators cu-list-reset">
    <li v-for="incubator in incubators" :key="incubator.id">
      <SurfaceCard stretch>
        <div class="incubators__head">
          <h3 class="cu-block-title mb-0">{{ incubator.name }}</h3>
          <VChip :color="incubator.open ? 'success' : undefined" size="small" variant="tonal">
            {{ incubator.open ? 'Recibe proyectos' : 'Cerrada por ahora' }}
          </VChip>
        </div>
        <p class="incubators__who">{{ incubator.institution }}&nbsp;· {{ incubator.place }}</p>
        <FactsGrid :facts="factsOf(incubator)" />
        <p class="incubators__condition">{{ incubator.condition }}</p>
        <template #footer>
          <VBtn
            :href="incubator.applyUrl"
            target="_blank"
            rel="noopener noreferrer"
            color="primary"
            variant="tonal"
            append-icon="mdi-open-in-new"
            :aria-label="`${incubator.open ? 'Postular a' : 'Ver la convocatoria de'} ${incubator.name}`"
          >
            {{ incubator.open ? 'Postular' : 'Ver la convocatoria' }}
          </VBtn>
        </template>
      </SurfaceCard>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { Incubator } from '~/utils/startupIncubators'

defineProps<{ incubators: readonly Incubator[] }>()

const factsOf = (incubator: Incubator) => [
  { label: 'Entrás con', value: incubator.entry },
  { label: 'Cuesta', value: incubator.cost },
  { label: 'Se queda con', value: incubator.equity },
  { label: 'Cuándo', value: incubator.window },
]
</script>

<style scoped>
.incubators {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: var(--cu-space-4);
}
.incubators__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-2);
}
.incubators__who {
  margin: var(--cu-space-1) 0 var(--cu-space-4);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
.incubators__condition {
  margin-top: var(--cu-space-4);
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
</style>
