<template>
  <ComputadorasDirectory :landing="LAPTOPS_LANDING" />
</template>

<script setup lang="ts">
import { LAPTOPS_LANDING } from '~/utils/searchLandings/computers'

// El directorio de computadoras usadas con el filtro «Notebook» ya puesto.
definePageMeta({ wide: true })
</script>
