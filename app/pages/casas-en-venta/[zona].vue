<template>
  <PropertySalesDirectory :landing="landing" />
</template>

<script setup lang="ts">
import { HOUSE_LANDINGS } from '~/utils/searchLandings/sales'

// El directorio de ventas con las casas de una zona: /casas-en-venta/pocitos.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(HOUSE_LANDINGS)
</script>
