<template>
  <TecnologiaPage category="cuatriciclo" :landing="landing" />
</template>

<script setup lang="ts">
import { TECNOLOGIA_LANDINGS } from '~/utils/searchLandings/tecnologia'

// The directory with a filter already set (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(TECNOLOGIA_LANDINGS.cuatriciclo)
</script>
