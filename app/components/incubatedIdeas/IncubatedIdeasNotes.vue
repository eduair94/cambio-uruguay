<!-- The five notes behind the score, one per line: the criterion, its bars and the number. -->
<template>
  <dl class="idea-notes">
    <div v-for="dimension in IDEA_DIMENSIONS" :key="dimension.id" class="idea-notes__row">
      <dt>{{ dimension.label }}</dt>
      <dd>
        <LevelMeter :level="scores[dimension.id]" />
        <span class="cu-num">{{ scores[dimension.id] }} de 3</span>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { IDEA_DIMENSIONS, type IdeaDetail } from '~/utils/ideaEvaluation'

defineProps<{ scores: IdeaDetail['scores'] }>()
</script>

<style scoped>
.idea-notes {
  display: grid;
  gap: var(--cu-space-2);
  margin: 0;
  font-size: var(--cu-font-list);
}
.idea-notes__row,
.idea-notes dd {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
}
.idea-notes__row {
  justify-content: space-between;
}
.idea-notes dt,
.idea-notes dd {
  margin: 0;
}
.idea-notes dd {
  flex: none;
}
</style>
