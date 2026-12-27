<!--
  An editorial page whose body is data (`utils/jsonPage.ts`), on the site's page frame.

    <template><JsonPage :page="SCHOOL_BONUS_PAGE" /></template>
    <script setup lang="ts">
    import { SCHOOL_BONUS_PAGE } from '~/contenido/paginas/bonoEscolar'
    </script>

  The page file stays: it is the route, the menu entry and the sitemap line. Its text comes from the
  catalogue the server is publishing when it is newer than the build, and from the build otherwise
  (`useLivePage`), so correcting a figure does not wait for a build. docs/app/CONTENIDO_SIN_BUILD.md.
-->
<template>
  <ContentPage :page="live">
    <template #lead><RichText :text="live.lead" /></template>
    <template v-if="live.after?.length" #after>
      <ContentBlock v-for="(block, index) in live.after" :key="index" :block="block" />
    </template>

    <PageSection
      v-for="section in live.sections"
      :id="section.id"
      :key="section.id"
      class="json-page__section"
      :title="section.title"
      :intro="section.intro"
    >
      <ContentBlock v-for="(block, index) in section.blocks" :key="index" :block="block" />
      <template v-if="section.note" #note><RichText :text="section.note" /></template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import type { JsonPage } from '~/utils/jsonPage'

const props = defineProps<{ page: JsonPage }>()
const live = await useLivePage(props.page)
</script>

<style scoped>
/* A text of several paragraphs has no single root, so the section's own rule (its grid sets the air
   between pieces) does not reach them. */
.json-page__section :deep(.page-section__body > p) {
  margin-block: 0;
}
</style>
