<!--
  Un producto para la casa y su marca: qué modelos hay, cuánto sale el mismo en cada tienda y todos sus
  avisos. El texto y las cifras los escribe `sync_equipar.ts` (classes/equipar/brandPages.ts).
-->
<template>
  <DataPage :data="found" :noindex="filtered">
    <div class="cu-listing cu-gap-below">
      <EquiparDirectorio
        :query="query"
        :data="data"
        :error="error"
        :pending="pending"
        :facets="facets"
        :chips="chips"
        :fixed-categoria="categoria"
        :fixed-marca="found.keys.marca"
        :subject="subject"
        anchor-id="equipar-resultados"
        @update="update"
        @remove="remove"
        @clear="clear"
      />
      <EquiparListaBar />
    </div>
    <PageSection id="como-leer-title" title="Cómo leer estos datos">
      <BulletList :items="HOW_TO_READ" />
    </PageSection>
  </DataPage>
</template>

<script setup lang="ts">
import { EQUIPAR_PRODUCTOS_PATH, equiparProductoPath } from '~/utils/equiparProductos'

definePageMeta({
  wide: true,
  validate: async route => {
    const catalogue = await import('~/utils/equiparCategoryPages')
    return (
      catalogue.isEquiparCategorySlug(String(route.params.categoria ?? '')) &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(route.params.marca ?? ''))
    )
  },
})
// Sólo en español: se arma para lo que se busca acá, como las páginas de búsqueda.
defineI18nRoute({ locales: ['es'] })

const { params } = useRoute()
const categoria = String(params.categoria)
const found = await useDataPage(`${EQUIPAR_PRODUCTOS_PATH}/${categoria}/${params.marca}`, keys => ({
  path: equiparProductoPath(categoria),
  query: { marca: keys.marca ?? '' },
}))
const subject =
  `${found.page.parents?.at(-1)?.label.toLowerCase() ?? ''} ${found.page.crumb}`.trim()
const { query, data, error, pending, facets, chips, filtered, update, remove, clear } =
  await useEquiparProductosDirectorio(categoria, { marca: found.keys.marca })

const HOW_TO_READ = [
  'Son precios **pedidos** en avisos públicos, sin el envío ni los descuentos por pagar con una tarjeta.',
  'Leemos los avisos todos los días. El que no vimos en los últimos cuatro sale de la página.',
  'La marca es la que declara el aviso o la que nombra su título.',
  'Dos avisos son el mismo modelo sólo si los títulos traen el mismo código. Nuevo y usado nunca se mezclan.',
]
</script>
