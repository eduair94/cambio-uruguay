<template>
  <LandDirectory :landing="landing" />
</template>

<script setup lang="ts">
import { LAND_LANDINGS } from '~/utils/searchLandings/land'

// El directorio de terrenos con las chacras de todo el país. Sólo en español: se armó para lo que se
// busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(LAND_LANDINGS)
</script>
