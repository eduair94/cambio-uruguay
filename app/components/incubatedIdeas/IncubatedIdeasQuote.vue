<!-- The sentence that proves a fact, with the page it is in and when that page is from. -->
<template>
  <figure class="idea-quote">
    <blockquote>«{{ fact.quote }}»</blockquote>
    <figcaption>
      <a :href="fact.url" target="_blank" rel="noopener noreferrer nofollow">{{
        sourceHost(fact.url)
      }}</a
      >, {{ factDate(fact, researchedAt).toLowerCase() }}
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { sourceHost } from '~/utils/contentBlocks'
import type { IdeaFact } from '~/utils/ideaDossier'
import { factDate } from '~/utils/ideaPage'

defineProps<{
  fact: IdeaFact
  /** YYYY-MM-DD: when the pages were read. */
  researchedAt: string
}>()
</script>

<style scoped>
.idea-quote {
  margin: 0;
  overflow-wrap: anywhere;
}
.idea-quote blockquote {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-style: italic;
  line-height: 1.55;
}
.idea-quote figcaption {
  margin-top: var(--cu-space-1);
  font-size: var(--cu-font-list);
}
</style>
