<template>
  <VDialog
    :model-value="open"
    max-width="1180"
    :aria-label="t('comparison')"
    scrollable
    @update:model-value="$emit('update:open', $event)"
  >
    <section class="sale-comparison">
      <DialogHeader
        :title="t('comparison')"
        :close-label="t('close')"
        @close="$emit('update:open', false)"
      />
      <p>{{ t('compareHint') }}</p>
      <div class="sale-comparison__scroll">
        <VTable>
          <caption class="d-sr-only">
            {{
              t('comparison')
            }}
          </caption>
          <thead>
            <tr>
              <th>{{ t('facts') }}</th>
              <th v-for="item in items" :key="item.key">
                <NuxtLink :to="localePath(propertySalePath(item.key))">{{ item.title }}</NuxtLink>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.key">
              <th scope="row">{{ t(row.key) }}</th>
              <td v-for="item in items" :key="item.key">{{ row.value(item) }}</td>
            </tr>
            <!-- Los dos alquileres estimados, siempre los dos: comparar es ver también cuál falta. -->
            <tr v-for="row in rentRows" :key="row.basis">
              <th scope="row">{{ row.label }}</th>
              <td v-for="(value, column) in row.values" :key="items[column]!.key">{{ value }}</td>
            </tr>
          </tbody>
        </VTable>
      </div>
    </section>
  </VDialog>
</template>
<script setup lang="ts">
import {
  propertySaleMoney,
  propertySalePath,
  type PropertySaleSummary,
} from '~/utils/propertySales'
import { propertySaleRentSummaries } from '~/utils/propertySaleRentText'
import { propertySaleSourceName, propertySalesMessages } from '~/utils/propertySalesMessages'
const props = defineProps<{ open: boolean; items: PropertySaleSummary[] }>()
defineEmits<{ 'update:open': [value: boolean] }>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const localePath = useLocalePath()
/** Una fila por alquiler, con las mismas palabras que la tarjeta (utils/propertySaleRentText.ts). */
const rentRows = computed(() => {
  const columns = props.items.map(item =>
    propertySaleRentSummaries(item.rentability, (key, values) => t(key, values ?? {}), locale.value)
  )
  return (columns[0] ?? []).map(({ basis, label }, row) => ({
    basis,
    label,
    values: columns.map(column => column[row]!.summary ?? t('roiNone')),
  }))
})
const rows = computed(() => [
  {
    key: 'price',
    value: (p: PropertySaleSummary) =>
      [
        propertySaleMoney(p.price.amount, p.price.currency, locale.value),
        p.currencyInferred ? t('currencyInferred') : '',
      ]
        .filter(Boolean)
        .join('. '),
  },
  {
    key: 'expenses',
    value: (p: PropertySaleSummary) =>
      p.expenses
        ? propertySaleMoney(p.expenses.amount, p.expenses.currency, locale.value)
        : t('unknown'),
  },
  {
    key: 'location',
    value: (p: PropertySaleSummary) =>
      [p.neighborhood, p.locality, p.department]
        .filter((s, i, all) => s && all.indexOf(s) === i)
        .join(' · '),
  },
  { key: 'type', value: (p: PropertySaleSummary) => t(p.propertyType) },
  {
    key: 'bedrooms',
    value: (p: PropertySaleSummary) =>
      p.bedrooms === 0 ? t('studio') : (p.bedrooms ?? t('unknown')),
  },
  { key: 'bathrooms', value: (p: PropertySaleSummary) => p.bathrooms ?? t('unknown') },
  ...(['built', 'total', 'land', 'terrace', 'reported'] as const).map(key => ({
    key,
    value: (p: PropertySaleSummary) => (p.areas[key] ? `${p.areas[key]} m²` : t('unknown')),
  })),
  { key: 'parkingSpaces', value: (p: PropertySaleSummary) => p.parkingSpaces ?? t('unknown') },
  {
    key: 'conditions',
    value: (p: PropertySaleSummary) =>
      p.conditions.length ? p.conditions.map(condition => t(condition)).join(' · ') : t('unknown'),
  },
  { key: 'source', value: (p: PropertySaleSummary) => propertySaleSourceName(p.source) },
  { key: 'seller', value: (p: PropertySaleSummary) => p.sellerName || t('unknown') },
])
</script>
<style scoped>
.sale-comparison {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  border-radius: 12px;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sale-comparison > p {
  margin: 0;
  padding: 16px 20px;
  font-size: var(--cu-font-list);
}
.sale-comparison__scroll {
  overflow: auto;
}
.sale-comparison :is(th, td) {
  vertical-align: top;
  min-width: 200px;
  max-width: 320px;
  overflow-wrap: anywhere;
}
.sale-comparison tr > :first-child {
  position: sticky;
  left: 0;
  background: rgb(var(--v-theme-surface));
  min-width: 120px;
  max-width: 140px;
  z-index: 1;
}
.sale-comparison a {
  color: rgb(var(--v-theme-link));
  line-height: 1.6;
}
@media (max-width: 599px) {
  .sale-comparison :is(th, td) {
    min-width: 180px;
  }
  .sale-comparison tr > :first-child {
    min-width: 100px;
    max-width: 110px;
  }
}
</style>
