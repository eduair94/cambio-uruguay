<!--
  A rule with the sentence of the law that says it: what it means, the literal quote and its article.

    <NormCard headline="La libreta vuelve al pagar" :detail="…" :quote="…"
              article="Ley 18.191, art. 46" :url="…" />

  The quote is literal, without the «» (they are drawn here). In a grid, one per `VCol`.
  What it means goes in the default slot when `detail` is not enough (a link, a list, a figure).
-->
<template>
  <SurfaceCard stretch>
    <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ headline }}</h3>
    <slot>
      <p v-if="detail">{{ detail }}</p>
    </slot>
    <blockquote class="norm-card__quote">«{{ quote }}»</blockquote>
    <template #footer>
      <p class="text-body-2 text-medium-emphasis">
        <a v-if="url" :href="url" target="_blank" rel="noopener noreferrer">{{ article }}</a>
        <template v-else>{{ article }}</template>
      </p>
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    headline: string
    detail?: string
    quote: string
    article: string
    url?: string
  }>(),
  { detail: '', url: '' }
)
</script>

<style scoped>
.norm-card__quote {
  padding-left: var(--cu-space-4);
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgba(var(--v-theme-on-surface), 0.74);
  font-style: italic;
  line-height: 1.6;
}
</style>
