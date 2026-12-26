<template>
  <ComputadorasDirectory :landing="landing" />
</template>

<script setup lang="ts">
import { COMPUTER_LANDINGS } from '~/utils/searchLandings/computers'

// El directorio de computadoras con un filtro ya puesto: /computadoras-usadas-uruguay/pc-gamer.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(COMPUTER_LANDINGS)
</script>
