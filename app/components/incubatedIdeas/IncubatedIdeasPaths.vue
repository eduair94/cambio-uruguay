<!--
  The four things one can do with an idea, with how many ideas each has. They explain the list and
  filter it: more than one can be on, like every filter of the site.
-->
<template>
  <ul class="idea-paths cu-list-reset">
    <li v-for="path in IDEA_PATHS" :key="path.id">
      <VCard
        tag="button"
        type="button"
        variant="flat"
        class="idea-paths__tile cu-panel"
        :class="{ 'idea-paths__tile--on': chosen.includes(path.id) }"
        :aria-pressed="chosen.includes(path.id)"
        @click="toggle(path.id)"
      >
        <span class="idea-paths__head">
          <VIcon :icon="path.icon" :color="path.color" aria-hidden="true" />
          <strong class="idea-paths__count">{{ countOf(path.id) }}</strong>
        </span>
        <span class="idea-paths__label">{{ path.label }}</span>
        <span class="idea-paths__meaning">{{ path.meaning }}</span>
        <VProgressLinear
          :model-value="(countOf(path.id) / Math.max(ideas.length, 1)) * 100"
          :color="path.color"
          height="6"
          rounded
          aria-hidden="true"
          class="idea-paths__share"
        />
      </VCard>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { IDEA_PATHS, type IdeaPath, type IdeaRow } from '~/utils/ideaEvaluation'
import { multiFilterList, multiFilterOf } from '~/utils/multiFilter'

const props = defineProps<{ ideas: readonly IdeaRow[] }>()
/** The chosen paths, comma-joined. */
const model = defineModel<string>({ default: '' })

const chosen = computed(() => multiFilterList(model.value))
const countOf = (id: IdeaPath) => props.ideas.filter(idea => idea.path === id).length

function toggle(id: IdeaPath) {
  const next = chosen.value.includes(id)
    ? chosen.value.filter(item => item !== id)
    : [...chosen.value, id]
  model.value = multiFilterOf(
    next,
    IDEA_PATHS.map(path => path.id)
  )
}
</script>

<style scoped>
.idea-paths {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: var(--cu-space-3);
}
.idea-paths__tile {
  display: flex;
  flex-direction: column;
  gap: var(--cu-space-1);
  width: 100%;
  height: 100%;
  padding: var(--cu-space-4);
  text-align: start;
}
.idea-paths__tile--on {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary));
}
.idea-paths__head {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
}
.idea-paths__count {
  font-size: var(--cu-font-stat);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.idea-paths__label {
  font-weight: 700;
}
.idea-paths__meaning {
  margin-bottom: var(--cu-space-2);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
  line-height: 1.45;
}
.idea-paths__share {
  margin-top: auto;
}
</style>
