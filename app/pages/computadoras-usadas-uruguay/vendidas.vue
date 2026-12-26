<!-- Las computadoras que dejaron de ofrecerse, con el mismo directorio (composables/useClosedMode.ts). -->
<template>
  <ClosedPage :page="page" :response="payload">
    <ComputadorasResults
      :query="query"
      :payload="payload"
      :loaded="Boolean(data)"
      :pending="pending"
      @update="update"
    />
  </ClosedPage>
</template>

<script setup lang="ts">
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('computadoras')
const closed = useClosedMode(page.rubro, () => data.value?.closed)
const { query, data, pending, payload, update } = await useComputerDirectory({ closed })
</script>
