<!--
  A level in three steps (slow / normal / fast; hard / regular / easy), always beside its word: the
  bars show where it sits, the word says what it is.

    <LevelMeter :level="2" /> Normal
-->
<template>
  <span class="level-meter" :class="`level-meter--${level}`" aria-hidden="true">
    <span
      v-for="n in 3"
      :key="n"
      class="level-meter__step"
      :class="{ 'level-meter__step--on': n <= level }"
    />
  </span>
</template>

<script setup lang="ts">
defineProps<{
  /** 1 is the worst for the reader, 3 the best; 0 leaves the three bars off. */
  level: 0 | 1 | 2 | 3
}>()
</script>

<style scoped>
.level-meter {
  --level-ink: var(--cu-primary-ink);
  display: inline-flex;
  flex: none;
  gap: 3px;
  align-items: center;
}
.level-meter--1 {
  --level-ink: var(--cu-warning-ink);
}
.level-meter--3 {
  --level-ink: var(--cu-success-ink);
}
.level-meter__step {
  width: 14px;
  height: 6px;
  border-radius: 3px;
  background: rgba(var(--v-theme-on-surface), 0.16);
}
.level-meter__step--on {
  background: var(--level-ink);
}
</style>
