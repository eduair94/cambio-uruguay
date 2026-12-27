<!--
  A «página de datos»: one document of the base (`/api/data-pages`), drawn like every other page of the
  site, with the lists of its sisters at the end. The route file reads it with `useDataPage` and puts in
  the slot what belongs to its family (a directory, a map…). docs/app/PAGINAS_DE_DATOS.md.
    <DataPage :data="data" :noindex="filtered"><EquiparDirectorio … /></DataPage>
-->
<template>
  <JsonPageFrame :page="page">
    <slot />
    <PageSection v-for="group in data.groups" :key="group.title" :title="group.title" free>
      <PhotoTiles :items="local(group.tiles)" :visible="8" more-label="Ver las demás" />
    </PageSection>
  </JsonPageFrame>
</template>

<script setup lang="ts">
import type { DataPageResponse } from '~/utils/dataPage'
import type { JsonPage } from '~/utils/jsonPage'
import type { PhotoTile } from '~/utils/photoTile'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const props = defineProps<{
  data: DataPageResponse & { page: JsonPage }
  /** This address is a filtered copy of the page. */
  noindex?: boolean
}>()

const localePath = useLocalePath()
const page = computed<JsonPage>(() => ({
  ...props.data.page,
  robots: props.noindex ? 'noindex, follow' : ROBOTS_INDEXABLE,
}))
const local = (tiles: readonly PhotoTile[]) =>
  tiles.map(tile => ({ ...tile, href: tile.href ? localePath(tile.href) : null }))
</script>
