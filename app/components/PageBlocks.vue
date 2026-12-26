<!--
  The body of a page written as data (`utils/pageBlocks.ts`): each section with its blocks, drawn with
  the site's own pieces. The same for an article of the database and for an editorial page of the kit.

    <ContentPage :page="X_PAGE"><PageBlocks :sections="X_SECTIONS" /></ContentPage>
-->
<template>
  <PageSection
    v-for="section in sections"
    :id="section.id"
    :key="section.id"
    :title="section.title"
    :intro="section.intro"
  >
    <PageBlock v-for="(block, index) in section.blocks" :key="index" :block="block" />
  </PageSection>
</template>

<script setup lang="ts">
import type { PageSectionData } from '~/utils/pageBlocks'

defineProps<{ sections: readonly PageSectionData[] }>()
</script>
