<template>
  <PropertySalesDirectory :landing="PRESALE_LANDING"
    ><PropertySalesPresaleMethod
  /></PropertySalesDirectory>
</template>

<script setup lang="ts">
import { PRESALE_LANDING } from '~/utils/searchLandings/sales'

// The sales directory with only the flats sold before they are built, and under it how they compare.
definePageMeta({ wide: true })
</script>
