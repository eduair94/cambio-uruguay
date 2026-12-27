<!--
  A `JsonPage` drawn as it comes: the head, its sections and the foot of `ContentPage`. `JsonPage` puts
  the live text of `contenido/` in it and `DataPage` a document of the base; a page uses one of those.
  The default slot goes between the sections and the questions.
-->
<template>
  <ContentPage :page="page">
    <template #lead><RichText :text="page.lead" /></template>
    <template v-if="page.after?.length" #after>
      <ContentBlock v-for="(block, index) in page.after" :key="index" :block="block" />
    </template>

    <PageSection
      v-for="section in page.sections"
      :id="section.id"
      :key="section.id"
      class="json-page__section"
      :title="section.title"
      :intro="section.intro"
    >
      <ContentBlock v-for="(block, index) in section.blocks" :key="index" :block="block" />
      <template v-if="section.note" #note><RichText :text="section.note" /></template>
    </PageSection>

    <slot />
  </ContentPage>
</template>

<script setup lang="ts">
import type { JsonPage } from '~/utils/jsonPage'

defineProps<{ page: JsonPage }>()
</script>

<style scoped>
/* A text of several paragraphs has no single root, so the section's own rule (its grid sets the air
   between pieces) does not reach them. */
.json-page__section :deep(.page-section__body > p) {
  margin-block: 0;
}
</style>
