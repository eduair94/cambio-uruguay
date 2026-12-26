<template>
  <PropertySalesDirectory :landing="landing" />
</template>

<script setup lang="ts">
import { APARTMENT_LANDINGS } from '~/utils/searchLandings/sales'

// El directorio de ventas con los apartamentos de una zona: /apartamentos-en-venta/cordon.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(APARTMENT_LANDINGS)
</script>
