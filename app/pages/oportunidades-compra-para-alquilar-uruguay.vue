<template>
  <PropertySalesDirectory :landing="RENT_DEALS_LANDING"
    ><PropertySalesRentDealsMethod
  /></PropertySalesDirectory>
</template>

<script setup lang="ts">
import { RENT_DEALS_LANDING } from '~/utils/searchLandings/sales'

// The sales directory with only its opportunities to rent out, and under it the rules that chose them.
definePageMeta({ wide: true })
</script>
