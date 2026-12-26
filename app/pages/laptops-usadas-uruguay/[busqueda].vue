<template>
  <ComputadorasDirectory :landing="landing" />
</template>

<script setup lang="ts">
import { LAPTOP_LANDINGS } from '~/utils/searchLandings/computers'

// Las laptops usadas de una marca, gamer o baratas: /laptops-usadas-uruguay/macbook.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(LAPTOP_LANDINGS)
</script>
