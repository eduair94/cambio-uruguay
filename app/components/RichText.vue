<!--
  A sentence stored as data, with its **bold** and [links](/path) drawn as elements and never as HTML.
    <RichText :text="nota.lead" />
  A figure never splits between two lines. It adds no wrapper: the paragraph, the list item or the cell around it is the caller's.
-->
<template>
  <template v-for="(token, index) in tokens" :key="index">
    <strong v-if="token.type === 'bold'">{{ token.text }}</strong>
    <NuxtLink
      v-else-if="token.type === 'link' && token.href.startsWith('/')"
      :to="localePath(token.href)"
      >{{ token.text }}</NuxtLink
    >
    <a v-else-if="token.type === 'link' && token.href.startsWith('tel:')" :href="token.href">{{
      token.text
    }}</a>
    <a
      v-else-if="token.type === 'link'"
      :href="token.href"
      target="_blank"
      rel="noopener noreferrer"
      >{{ token.text }}</a
    >
    <template v-else>{{ token.text }}</template>
  </template>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import { parseRichText } from '~/utils/richText'

const props = defineProps<{ text: string }>()
const localePath = useLocalePath()
const tokens = computed(() =>
  parseRichText(props.text).map(token => ({ ...token, text: glueFigures(token.text) }))
)
</script>
