<!-- Los autos por partes que dejaron de ofrecerse, con el mismo directorio (composables/useClosedMode.ts). -->
<template>
  <ClosedPage :page="page" :response="payload">
    <RepuestosDirectory :query="query" :payload="payload" :pending="pending" @update="update" />
  </ClosedPage>
</template>

<script setup lang="ts">
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('repuestos')
const closed = useClosedMode(page.rubro, () => payload.value?.closed)
const { query, payload, pending, update } = await useCarPartsDirectory('', closed)
</script>
