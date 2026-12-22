<template>
  <VTable class="cu-mobile-cards">
    <caption class="text-left text-body-2 text-medium-emphasis pb-2">
      Precio de los equipos, leído el
      {{
        checkedLabel
      }}. La instalación, y el trámite si va conectado a UTE, se pagan aparte.
    </caption>
    <thead>
      <tr>
        <th scope="col">Kit</th>
        <th scope="col">Precio</th>
        <th scope="col">Fuente</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="kit in SOLAR_KITS" :key="kit.id">
        <td data-label="">
          <strong>{{ solarSellerName(kit.companyId) }}</strong>
          <div>{{ solarUnits(kit.product) }}</div>
          <div v-if="kit.note" class="text-caption text-medium-emphasis">{{ kit.note }}</div>
        </td>
        <td data-label="Precio">
          <span class="sol-nowrap">{{ solarUsd(kit.price) }}</span>
          <div class="text-caption text-medium-emphasis">{{ SOLAR_VAT_LABEL[kit.vat] }}</div>
        </td>
        <td data-label="Fuente">
          <a :href="kit.url" target="_blank" rel="noopener nofollow">{{ hostnameOf(kit.url) }}</a>
        </td>
      </tr>
    </tbody>
  </VTable>
</template>

<script setup lang="ts">
import { hostnameOf } from '~/utils/outboundUtm'
import { SOLAR_KITS, SOLAR_VAT_LABEL, solarSellerName } from '~/utils/solarDirectory'
import { solarUnits, solarUsd } from '~/utils/solarFormat'

defineProps<{ checkedLabel: string }>()
</script>

<style scoped>
.sol-nowrap {
  white-space: nowrap;
}
a {
  color: rgb(var(--v-theme-link));
}
</style>
