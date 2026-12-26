<template>
  <ClosedPage :page="page" :empty="empty">
    <EquiparDirectorio
      :query="query"
      :data="data"
      :error="error"
      :pending="pending"
      :facets="facets"
      :chips="chips"
      fixed-categoria="monopatin-electrico"
      hide-list
      hide-category
      vertical="movilidad"
      anchor-id="movilidad-resultados"
      @update="update"
      @remove="remove"
      @clear="clear"
    />
  </ClosedPage>
</template>

<script setup lang="ts">
// Lo que ya no se ofrece de /monopatines-electricos-uruguay, con el mismo directorio
// (docs/app/AVISOS_VENDIDOS.md).
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const route = useRoute()
const page = closedPage('monopatines')
const closed = useClosedMode(page.rubro, () => data.value?.closed)
const { query, data, error, pending, facets, chips, update, remove, clear } =
  await useEquiparProductosDirectorio('monopatin-electrico', {
    apiPath: '/api/movilidad/productos/vendidos',
    key: 'cerrados-monopatines',
    vertical: 'movilidad',
    closed,
  })
const empty = computed(
  () => !error.value && !data.value?.closed?.cells.length && !Object.keys(route.query).length
)
useClosedPageSeo(page, () => !data.value?.total)
</script>
