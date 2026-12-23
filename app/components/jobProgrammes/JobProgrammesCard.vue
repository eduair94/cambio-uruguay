<!-- A programme: whether it can be used today, who it is for, what it gives and how to get in. -->
<template>
  <SurfaceCard stretch padding="compact">
    <div class="programme-card__top">
      <VChip size="small" variant="tonal" :color="STATE_COLORS[programme.state]">
        {{ programme.stateText }}
      </VChip>
      <span class="programme-card__kind">
        <VIcon :icon="kind.icon" size="18" aria-hidden="true" /> {{ kind.label }}
      </span>
    </div>
    <h3 class="programme-card__name">{{ programme.name }}</h3>
    <p class="programme-card__who">{{ programme.who }}</p>
    <p>{{ programme.gives }}</p>
    <p class="programme-card__how">{{ programme.how }}</p>
    <template #footer>
      <VBtn
        color="primary"
        variant="tonal"
        block
        :href="programme.url"
        target="_blank"
        rel="noopener noreferrer"
        append-icon="mdi-open-in-new"
        :aria-label="`${programme.action}: ${programme.name}`"
      >
        {{ programme.action }}
      </VBtn>
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { PROGRAMME_KINDS, type DatedProgramme, type ProgrammeState } from '~/utils/jobProgrammes'

const STATE_COLORS: Record<ProgrammeState, string | undefined> = {
  abierto: 'success',
  siempre: 'primary',
  proximo: 'warning',
  cerrado: undefined,
}

const props = defineProps<{ programme: DatedProgramme }>()
const kind = computed(() => PROGRAMME_KINDS.find(item => item.id === props.programme.kind)!)
</script>

<style scoped>
.programme-card__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-2);
}
.programme-card__kind {
  display: inline-flex;
  align-items: center;
  gap: var(--cu-space-1);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.programme-card__name {
  margin-block: var(--cu-space-3) 0;
  font-size: var(--cu-font-body);
  font-weight: 700;
  line-height: 1.35;
}
.programme-card__name ~ p {
  margin-block: var(--cu-space-2) 0;
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.programme-card__who {
  font-weight: 600;
}
.programme-card__how {
  margin-bottom: var(--cu-space-3);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
