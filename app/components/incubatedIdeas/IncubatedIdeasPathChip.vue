<!-- What to do with an idea, as a chip: its icon, its colour and its words come from `IDEA_PATH`. -->
<template>
  <VChip :color="path.color" :prepend-icon="path.icon" size="small" variant="tonal">
    {{ path.label }}
  </VChip>
</template>

<script setup lang="ts">
import { IDEA_PATH, type IdeaPath } from '~/utils/ideaEvaluation'

const props = defineProps<{ id: IdeaPath }>()
const path = computed(() => IDEA_PATH[props.id])
</script>
