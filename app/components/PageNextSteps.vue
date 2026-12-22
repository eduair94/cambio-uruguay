<!--
  «Seguí por acá»: the pages a reader of this one needs next, chosen by hand. Three to six.
  The related pages the layout adds under every page are picked by topic, not by intent.
-->
<template>
  <section v-if="links.length">
    <h2 class="cu-block-title mb-3">{{ title }}</h2>
    <RowList>
      <RowItem v-for="link in links" :key="link.to" :to="localePath(link.to)">
        {{ link.label }}
        <template v-if="link.note" #subtitle>{{ link.note }}</template>
      </RowItem>
    </RowList>
  </section>
</template>

<script setup lang="ts">
import type { PageLink } from '~/utils/contentPage'

withDefaults(defineProps<{ links: readonly PageLink[]; title?: string }>(), {
  title: 'Seguí por acá',
})

const localePath = useLocalePath()
</script>
