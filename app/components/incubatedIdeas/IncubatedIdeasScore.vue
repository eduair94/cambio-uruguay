<!-- The score of an idea: «72 / 100», the same in a card, in a pick and in the popup. -->
<template>
  <span class="idea-score" :aria-label="`Puntaje ${score} de 100`">
    <strong aria-hidden="true">{{ score }}</strong
    ><span aria-hidden="true">/100</span>
  </span>
</template>

<script setup lang="ts">
defineProps<{ score: number }>()
</script>

<style scoped>
.idea-score {
  flex: none;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.idea-score strong {
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--cu-font-title);
  line-height: 1.2;
}
</style>
