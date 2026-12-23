<!-- One of the best ideas to try now, with the two answers that decide whether to open it. -->
<template>
  <SurfaceCard stretch class="idea-pick">
    <div class="idea-pick__top">
      <p class="cu-eyebrow mb-0">{{ IDEA_SECTOR[idea.sector].label }}</p>
      <IncubatedIdeasScore :score="idea.score" />
    </div>
    <h3 class="cu-block-title mb-0">
      <NuxtLink :to="localePath(ideaPath(idea.slug))">{{ idea.name }}</NuxtLink>
    </h3>
    <p class="idea-pick__origin">{{ ideaOrigin(idea) }}</p>
    <p class="idea-pick__idea">{{ idea.idea }}</p>
    <dl class="idea-pick__facts">
      <div v-for="fact in facts" :key="fact.label">
        <dt>
          <VIcon :icon="fact.icon" size="18" aria-hidden="true" />
          {{ fact.label }}
        </dt>
        <dd>{{ fact.text }}</dd>
      </div>
    </dl>
    <template #footer>
      <IncubatedIdeasOpen :name="idea.name" @click="emit('open')" />
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { IDEA_SECTOR, ideaOrigin, type IdeaDetail } from '~/utils/ideaEvaluation'
import { ideaPath } from '~/utils/ideaPage'

const props = defineProps<{ idea: IdeaDetail }>()
const emit = defineEmits<{ open: [] }>()
const localePath = useLocalePath()

const facts = computed(() => [
  { label: 'Qué cambió', icon: 'mdi-robot-outline', text: props.idea.whyNow },
  { label: 'Quién lo pagaría', icon: 'mdi-account-cash-outline', text: props.idea.payer },
])
</script>

<style scoped>
.idea-pick__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-3);
  margin-bottom: var(--cu-space-2);
}
.idea-pick__origin {
  margin-block: var(--cu-space-1) 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.idea-pick__idea {
  margin-block: var(--cu-space-3) 0;
  font-weight: 600;
  line-height: 1.5;
}
.idea-pick__facts {
  display: grid;
  gap: var(--cu-space-4);
  margin-top: var(--cu-space-4);
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.idea-pick__facts dt {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
  font-weight: 700;
}
.idea-pick__facts dd {
  margin: var(--cu-space-1) 0 0;
}
</style>
