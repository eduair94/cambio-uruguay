<!--
  El cuadro de los tres aranceles de la cédula (renovación común, urgente y primera vez), con la
  fecha desde la que rige cada uno. Lo dibujan las dos páginas de la cédula —la del costo y la del
  trámite— sobre el mismo catálogo (`utils/idCard.ts`), así que un arancel nuevo se carga una vez
  y las dos tablas cambian juntas. Por debajo de 960 px se apila en fichas (`cu-mobile-cards`): sin
  scroll horizontal.
-->
<template>
  <VTable class="idcard-table cu-mobile-cards" density="comfortable">
    <thead>
      <tr>
        <th>Trámite</th>
        <th class="text-right">Costo</th>
        <th>Qué cubre</th>
        <th class="text-no-wrap">Rige desde</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="fee in ID_CARD_FEES" :key="fee.key">
        <td data-label="">
          <span class="font-weight-medium">{{ fee.label }}</span>
        </td>
        <td data-label="Costo" class="text-right text-no-wrap">
          <VChip
            :color="fee.key === 'renovacion-urgente' ? 'warning' : 'success'"
            variant="tonal"
            size="small"
          >
            {{ idCardPesos(fee.arancel) }}
          </VChip>
        </td>
        <td data-label="Qué cubre">{{ fee.cubre }}</td>
        <td data-label="Rige desde" class="text-no-wrap">{{ idCardDate(fee.desde) }}</td>
      </tr>
    </tbody>
  </VTable>
</template>

<script setup lang="ts">
import { ID_CARD_FEES, idCardDate, idCardPesos } from '~/utils/idCard'
</script>

<style scoped>
.idcard-table :deep(th) {
  white-space: nowrap;
}
.idcard-table :deep(td) {
  vertical-align: top;
}
</style>
