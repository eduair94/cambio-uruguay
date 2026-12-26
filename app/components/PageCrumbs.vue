<!--
  The breadcrumbs that open a page, with the share button at the right end of their row. It takes no
  line of its own: the button is 44px of touch over a row that already existed, and the crumbs wrap
  beside it.

    <PageCrumbs :items="crumbs" class="px-0 pb-2" />

  Why it exists (owner, 2026-12-26, on a phone in /autos-usados-uruguay): the directories had no
  share button anywhere near the top; the only one was in the footer, below a list that keeps
  growing. The root IS the `.v-breadcrumbs` list, so the layout's rules for the crumbs that open a
  page (layouts/default.vue) keep applying. A listing sheet uses `<ListingTopbar>`, and a page with
  no crumbs `<ShareButtons corner>` (DESIGN.md, «Share Row»).

  The shared title, summary and address come from the page itself: its title, its description and
  the address with its public filters (ShareButtons.vue).
-->
<template>
  <VBreadcrumbs class="page-crumbs" :items="[...items]">
    <li class="page-crumbs__share">
      <ShareButtons compact variant="tonal" color="link" placement="crumbs" />
    </li>
  </VBreadcrumbs>
</template>

<script setup lang="ts">
defineProps<{ items: ReadonlyArray<{ title: string; to?: string; disabled?: boolean }> }>()
</script>

<style scoped>
/* `.v-breadcrumbs` on purpose: the reserve has to beat the `px-0` every page passes. */
.v-breadcrumbs.page-crumbs {
  position: relative;
  padding-inline-end: 52px;
}
/* 44px over a 32px crumb: 6px up and 6px down, so the row keeps its height. */
.page-crumbs__share {
  position: absolute;
  inset-block-start: -6px;
  inset-inline-end: 0;
  /* It is a row of the list only for the browser: no bullet beside the button. */
  list-style: none;
}
/* From 600px the button carries its label (ShareButtons `compact`). */
@media (min-width: 600px) {
  .v-breadcrumbs.page-crumbs {
    padding-inline-end: 168px;
  }
}
</style>
