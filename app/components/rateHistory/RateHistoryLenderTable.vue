<!--
  How much each lender's rate moved between the first dated figure and the last one. Only lenders read
  on two different days: with a single reading there is nothing to compare, and the page says so.
-->
<template>
  <DataTableTools
    :headers="HEADERS"
    :items="rows"
    noun="entidades"
    label="las tasas de cada entidad"
    data-testid="rate-history-table"
  >
    <template #item.first="{ item }">
      <RateHistoryFigure :step="item.first" :day="item.first.date" />
    </template>
    <template #item.last="{ item }">
      <RateHistoryFigure :step="item.last" :day="item.last.until" />
    </template>
    <template #item.change="{ item }">
      <span v-if="item.trend === 'igual'">Sin cambios</span>
      <span v-else-if="item.lowest === item.highest">
        <strong>{{ signedPoints(item.lowest) }}</strong> puntos
      </span>
      <span v-else class="change">
        <span>
          La más baja: <strong>{{ signedPoints(item.lowest) }}</strong>
        </span>
        <span>
          La más alta: <strong>{{ signedPoints(item.highest) }}</strong>
        </span>
      </span>
    </template>
  </DataTableTools>
</template>

<script setup lang="ts">
import type { DataTableToolsHeader } from '~/utils/tableTools'
import { rateRange } from '~/utils/loans'
import { signedPoints, type RateChange, type RateStep } from '~/utils/rateHistory'

type Row = RateChange & { id: string; name: string }

defineProps<{ rows: Row[] }>()

const figure = ({ teaPct, teaMaxPct }: RateStep) => rateRange(teaPct, teaMaxPct)

const HEADERS: DataTableToolsHeader<Row>[] = [
  { key: 'name', title: 'Entidad' },
  { key: 'first', title: 'Primera cifra', text: row => figure(row.first), filterable: false },
  { key: 'last', title: 'Última cifra', text: row => figure(row.last), filterable: false },
  {
    key: 'change',
    title: 'Cambio, en puntos',
    filterable: false,
    text: row => signedPoints(row.lowest),
    sortValue: row => row.lowest + row.highest,
  },
]
</script>

<style scoped>
.change {
  display: grid;
}
</style>
