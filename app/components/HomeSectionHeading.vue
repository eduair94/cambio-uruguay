<!--
  The title and subtitle that open a section of the home page. Every section uses this one: until
  2026-12-22 the home had six H2 sizes (18, 24, 28, 32, 34 and 35 px) and five left edges at
  1920 px, because half of its sections wrote their own head and this component took a narrower
  column than they did. Now the size is the site's Headline (`cu-section-title`), the text starts on
  the column's edge, and 24 px separate it from what it introduces. No `centered` and no width
  props on purpose: only the hero is centred.
-->
<template>
  <div class="home-heading">
    <h2 :id="titleId" class="cu-section-title home-heading__title">{{ title }}</h2>
    <p v-if="subtitle" class="cu-measure home-heading__subtitle">{{ subtitle }}</p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
  /** For a section that names itself with `aria-labelledby`. */
  titleId?: string
}>()
</script>

<style scoped>
.home-heading {
  margin-bottom: 24px;
}

.home-heading__title {
  margin: 0;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
  text-wrap: balance;
}

.home-heading__subtitle {
  margin: 8px 0 0;
  color: var(--ink-soft, var(--cu-ink-soft));
  font-size: var(--cu-font-body);
  line-height: 1.6;
}
</style>
