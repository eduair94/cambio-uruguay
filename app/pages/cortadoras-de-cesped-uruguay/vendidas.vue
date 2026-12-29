<template>
  <ClosedPage :page="page" :response="payload">
    <CortacespedDirectory
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :pending="pending"
      @update="update"
    />
  </ClosedPage>
</template>

<script setup lang="ts">
// Lo que ya no se ofrece de /cortadoras-de-cesped-uruguay, con el mismo directorio
// (docs/app/AVISOS_VENDIDOS.md).
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('cortadoras')
const closed = useClosedMode(page.rubro, () => data.value?.closed)
const { query, data, pending, payload, update } = await useCortacespedDirectory({ closed })
</script>
