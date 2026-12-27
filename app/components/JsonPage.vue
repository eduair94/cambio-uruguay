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
  <JsonPageFrame :page="live" />
</template>

<script setup lang="ts">
import type { JsonPage } from '~/utils/jsonPage'

const props = defineProps<{ page: JsonPage }>()
const live = await useLivePage(props.page)
</script>
