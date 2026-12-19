<template>
  <VCard class="panel cu-panel pa-4" variant="flat">
    <div class="text-subtitle-1 font-weight-bold mb-3">{{ $t('panel.title') }}</div>
    <VTable density="comfortable" class="panel-table cu-mobile-cards">
      <thead>
        <tr>
          <th>{{ $t('panel.currency') }}</th>
          <th class="text-right">{{ $t('panel.buy') }}</th>
          <th class="text-right">{{ $t('panel.sell') }}</th>
          <th class="trend-col">{{ $t('panel.trend') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in currencies" :key="c">
          <td class="font-weight-medium" data-label="">{{ c }}</td>
          <td class="text-right" :data-label="$t('panel.buy')">
            <VProgressCircular v-if="loading" indeterminate size="14" width="2" />
            <template v-else>{{ fmt(bestBuy(c)) }}</template>
          </td>
          <td class="text-right" :data-label="$t('panel.sell')">
            <VProgressCircular v-if="loading" indeterminate size="14" width="2" />
            <template v-else>{{ fmt(bestSell(c)) }}</template>
          </td>
          <td class="trend-col" :data-label="$t('panel.trend')">
            <Sparkline
              v-if="c === 'USD' && momentum.sparkline.length > 1"
              :values="momentum.sparkline"
              :up="momentum.direction !== 'down'"
            />
            <span v-else class="text-caption text-grey">—</span>
          </td>
        </tr>
      </tbody>
    </VTable>
  </VCard>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import type { CurrencyCode } from '~/utils/currencyPages'

const { bestBuy, bestSell, rows, pending } = useExchangeRates()
const { momentum } = useDollarTrend()
const currencies: CurrencyCode[] = ['USD', 'EUR', 'BRL', 'ARS']
/** Mientras llega la primera lectura: una ruedita, no un «-» que parece «no hay cotización». */
const loading = computed(() => pending.value && !rows.value?.length)
const fmt = (n: number | null) => (n !== null ? formatNumber(n) : '—')
</script>

<style scoped>
.panel-table :deep(td),
.panel-table :deep(th) {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.06);
}
.trend-col {
  width: 120px;
}
</style>
