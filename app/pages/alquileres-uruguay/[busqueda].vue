<template>
  <RentalsDirectory :landing="landing" />
</template>

<script setup lang="ts">
import { RENTAL_LANDINGS } from '~/utils/searchLandings/rentals'

// El directorio de alquileres con un filtro ya puesto: /alquileres-uruguay/salto.
// Sólo en español: se armó para lo que se busca acá (docs/app/PAGINAS_DE_BUSQUEDA.md).
definePageMeta({ wide: true })
defineI18nRoute({ locales: ['es'] })
const landing = useSearchLanding(RENTAL_LANDINGS)
</script>
