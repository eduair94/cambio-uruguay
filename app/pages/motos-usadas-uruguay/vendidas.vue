<!--
  Las motos que ya no se ofrecen (docs/app/AVISOS_VENDIDOS.md): el buscador de motos con sus filtros, y
  qué pasó con cada una.
-->
<template>
  <ClosedPage :page="page" :response="payload">
    <MotosDirectory
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :searching="searching"
      @update="update"
    />
  </ClosedPage>
</template>

<script setup lang="ts">
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('motos')
const closed = useClosedMode(page.rubro, () => data.value?.closed)
const { query, data, payload, searching, update } = await useMotosDirectory({ closed })
</script>
