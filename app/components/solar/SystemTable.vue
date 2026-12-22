<template>
  <!-- Una fila por sistema con precio publicado. La columna de USD por kWp sólo existe en la tabla
       donde todos los precios entran en el rango (3 a 6 kWp, instalados y con potencia). -->
  <VTable class="cu-mobile-cards cu-stack-md">
    <caption class="text-left text-body-2 text-medium-emphasis pb-2">
      {{
        caption
      }}
    </caption>
    <thead>
      <tr>
        <th scope="col">Sistema</th>
        <th scope="col">Precio</th>
        <th v-if="perKwp" scope="col">Por kWp</th>
        <th scope="col">Qué incluye</th>
        <th scope="col">Fuente</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="system in systems" :key="system.id">
        <td data-label="">
          <strong>{{ solarSellerName(system.companyId) }}</strong>
          <div>{{ solarUnits(system.product) }}</div>
        </td>
        <td data-label="Precio">
          <span class="sol-nowrap">{{ solarSystemPrice(system) }}</span>
          <div class="text-caption text-medium-emphasis">{{ SOLAR_VAT_LABEL[system.vat] }}</div>
        </td>
        <td v-if="perKwp" data-label="Por kWp">
          <template v-if="system.usdPerKwp">
            <span class="sol-nowrap">{{
              solarUsdRange(system.usdPerKwp.min, system.usdPerKwp.max)
            }}</span>
            <div class="text-caption text-medium-emphasis">sobre {{ system.kwpBasis }}</div>
          </template>
        </td>
        <td data-label="Qué incluye" class="cu-cell-prose">
          {{ includes(system) }}
          <div v-if="system.note" class="text-caption text-medium-emphasis">{{ system.note }}</div>
        </td>
        <td data-label="Fuente">
          <a :href="system.url" target="_blank" rel="noopener nofollow">{{
            hostnameOf(system.url)
          }}</a>
        </td>
      </tr>
    </tbody>
  </VTable>
</template>

<script setup lang="ts">
import { hostnameOf } from '~/utils/outboundUtm'
import {
  SOLAR_VAT_LABEL,
  type SolarSystem,
  solarSellerName,
  solarSystemPrice,
} from '~/utils/solarDirectory'
import { solarUnits, solarUsdRange } from '~/utils/solarFormat'

defineProps<{ systems: readonly SolarSystem[]; caption: string; perKwp?: boolean }>()

const includes = (system: SolarSystem): string => {
  if (!system.installed) return 'No aclara si incluye la instalación.'
  return system.uteProcess
    ? 'Instalación y trámite ante UTE.'
    : 'Instalación. No aclara si incluye el trámite ante UTE.'
}
</script>

<style scoped>
.sol-nowrap {
  white-space: nowrap;
}
a {
  color: rgb(var(--v-theme-link));
}
</style>
