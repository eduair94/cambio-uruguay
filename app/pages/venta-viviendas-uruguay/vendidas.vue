<!-- Las viviendas que dejaron de ofrecerse, con el mismo directorio (composables/useClosedMode.ts). -->
<template>
  <ClosedPage :page="page" :response="search.data.value" :keep="search.savedOnly.value">
    <PropertySalesDirectory class="cu-listing" :search="search" />
  </ClosedPage>
</template>

<script setup lang="ts">
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('viviendas')
const closed = useClosedMode(page.rubro, () => search.data.value?.closed)
const search = await usePropertySalesDirectory({ closed })
</script>
