<!-- An idea in the list: enough to decide whether to open its evaluation. -->
<template>
  <SurfaceCard stretch padding="compact">
    <div class="idea-card__top">
      <IncubatedIdeasPathChip :id="idea.path" />
      <IncubatedIdeasScore :score="idea.score" />
    </div>
    <h3 class="idea-card__name">
      <NuxtLink :to="localePath(ideaPath(idea.slug))">{{ idea.name }}</NuxtLink>
    </h3>
    <p class="idea-card__origin">
      {{ IDEA_SECTOR[idea.sector].label }}&nbsp;· {{ ideaOrigin(idea) }}
    </p>
    <p class="idea-card__idea">{{ idea.idea }}</p>
    <template #footer>
      <IncubatedIdeasOpen :name="idea.name" @click="emit('open')" />
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { IDEA_SECTOR, ideaOrigin, type IdeaRow } from '~/utils/ideaEvaluation'
import { ideaPath } from '~/utils/ideaPage'

defineProps<{ idea: IdeaRow }>()
const emit = defineEmits<{ open: [] }>()
const localePath = useLocalePath()
</script>

<style scoped>
.idea-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-2);
}
.idea-card__name {
  margin-block: var(--cu-space-3) 0;
  font-size: var(--cu-font-body);
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.idea-card__origin {
  margin-block: var(--cu-space-1) 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.idea-card__idea {
  margin-block: var(--cu-space-2) 0;
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
</style>
