<!--
  Los renglones de un costo (utils/vehicleCosts.ts): la barra del reparto y la tabla con de dónde sale cada
  cifra. Un renglón sin número se muestra con su motivo; la pérdida de valor no sale del bolsillo y no va en
  la barra.
-->
<template>
  <div>
    <div class="cost-table__bar mb-3" aria-hidden="true">
      <span
        v-for="item in cashItems"
        :key="item.id"
        :class="`cost-table__tone--${item.id}`"
        :style="{ flexGrow: Math.round(item.annualUyu) }"
      />
    </div>

    <VTable density="compact" class="cost-table__rows">
      <tbody>
        <tr v-for="item in items" :key="item.id">
          <th scope="row">
            <span
              v-if="item.cash && item.annualUyu"
              class="cost-table__swatch"
              :class="`cost-table__tone--${item.id}`"
              aria-hidden="true"
            />{{ item.label }}
            <CarsEconomyUnitSwitch v-if="item.economy" :electric="item.economy === 'electric'" />
            <span class="d-block text-caption text-medium-emphasis">{{ item.note }}</span>
          </th>
          <td class="text-end">
            {{ item.annualUyu === null ? 'Sin fórmula' : format(item.annualUyu) }}
          </td>
        </tr>
      </tbody>
    </VTable>
  </div>
</template>

<script setup lang="ts">
import type { VehicleCostItem } from '~/utils/vehicleCosts'

const props = defineProps<{
  items: readonly VehicleCostItem[]
  format: (annualUyu: number) => string
}>()
const cashItems = computed(() =>
  props.items.filter(
    (item): item is VehicleCostItem & { annualUyu: number } => item.cash && !!item.annualUyu
  )
)
</script>

<style scoped>
/* El reparto de lo que sale del bolsillo, en tonos de la misma tinta; el ámbar es sólo del seguro que se suma. */
.cost-table__bar {
  display: flex;
  gap: 2px;
  height: 16px;
  border-radius: 4px;
  overflow: hidden;
}
.cost-table__bar span {
  flex-basis: 0;
  min-width: 4px;
}
.cost-table__swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 8px;
  border-radius: 4px;
}
.cost-table__tone--energia {
  background: rgb(var(--v-theme-primary));
}
.cost-table__tone--patente {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 70%, rgb(var(--v-theme-surface)));
}
.cost-table__tone--mantenimiento {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 48%, rgb(var(--v-theme-surface)));
}
.cost-table__tone--seguro {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 28%, rgb(var(--v-theme-surface)));
}
.cost-table__tone--voluntario {
  background: rgb(var(--v-theme-secondary));
}
.cost-table__tone--extra {
  background: rgba(var(--v-theme-on-surface), 0.3);
}
.cost-table__rows th {
  font-weight: 500;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}
.cost-table__rows td {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
</style>
