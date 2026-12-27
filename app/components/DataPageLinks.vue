<!--
  The «páginas de datos» of a family that share a key, as photo cards: under the directory they come from.
    <DataPageLinks family="hogar-marca" by="categoria" :value="slug" title="Lavarropas por marca" />
  Nothing when there are none. Only in Spanish, like the pages.
-->
<template>
  <PageSection v-if="locale === 'es' && tiles?.length" :title="title" free>
    <PhotoTiles :items="tiles" :visible="8" more-label="Ver las demás" />
  </PageSection>
</template>

<script setup lang="ts">
import type { PhotoTile } from '~/utils/photoTile'

const props = defineProps<{ family: string; by: string; value: string; title: string }>()
const { locale } = useI18n({ useScope: 'global' })
const { data: tiles } = await useFetch<PhotoTile[]>('/api/data-pages/list', {
  key: `data-pages-${props.family}-${props.by}-${props.value}`,
  query: { family: props.family, key: props.by, value: props.value },
})
</script>
