<!--
  Los autos usados que ya no se ofrecen (docs/app/AVISOS_VENDIDOS.md): el buscador de autos con sus
  filtros, y qué pasó con cada uno. Sin los 0 km: las copias son de usados.
-->
<template>
  <ClosedPage :page="page" :response="data">
    <CarsDirectory
      :query="query"
      :data="data"
      :failed="failed"
      :searching="searching"
      @update="update"
    />
  </ClosedPage>
</template>

<script setup lang="ts">
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('autos')
const closed = useClosedMode(page.rubro, () => data.value?.closed)
const { query, data, failed, searching, update } = await useCarsDirectory('usados', { closed })
</script>
