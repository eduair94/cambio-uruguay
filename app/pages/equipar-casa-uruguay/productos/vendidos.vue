<template>
  <ClosedPage :page="page" :response="data">
    <EquiparDirectorio
      :query="query"
      :data="data"
      :error="error"
      :pending="pending"
      :facets="facets"
      :chips="chips"
      hide-list
      anchor-id="equipar-resultados"
      @update="update"
      @remove="remove"
      @clear="clear"
    />
  </ClosedPage>
</template>

<script setup lang="ts">
// Lo que ya no se ofrece de /equipar-casa-uruguay/productos, con el mismo directorio
// (docs/app/AVISOS_VENDIDOS.md).
import { closedPage } from '~/utils/closedPages'

definePageMeta({ wide: true })
const page = closedPage('equipar')
const closed = useClosedMode(page.rubro, () => data.value?.closed)
const { query, data, error, pending, facets, chips, update, remove, clear } =
  await useEquiparProductosDirectorio('', {
    apiPath: '/api/equipar/productos/vendidos',
    key: 'cerrados-equipar',
    closed,
  })
</script>
