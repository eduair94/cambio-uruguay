<!--
  Rentabilidad por zona del directorio de ventas, con la réplica del informe de InfoCasas.

  La pide el navegador (`server: false`): el HTML medido del directorio no cambia y la sección
  arranca cerrada. La tabla la calcula el job de oportunidades (docs/app/PROPERTY_YIELD.md); acá
  sólo se ordena y se muestra.
-->
<template>
  <CollapsibleSection
    id="rentabilidad"
    v-model:open="open"
    :title="t('zonesTitle')"
    icon="mdi-cash-sync"
    :eager="false"
    class="sale-zones"
  >
    <p class="sale-zones__lead">{{ t('zonesLead') }}</p>
    <VProgressLinear v-if="loading" indeterminate color="primary" />
    <p v-else-if="!snapshot">{{ t('empty') }}</p>
    <template v-else-if="snapshot">
      <p class="sale-zones__soft">
        {{
          t('coverageLine', {
            annual: number(snapshot.coverage.withAnnual),
            season: number(snapshot.coverage.withSeason),
          })
        }}
        <template v-if="snapshot.accuracy">{{
          t('accuracyLine', {
            n: number(snapshot.accuracy.n),
            pct: pct(snapshot.accuracy.medianErrorPct),
          })
        }}</template>
      </p>
      <VBtnToggle
        v-model="mode"
        mandatory
        divided
        variant="outlined"
        color="primary"
        density="comfortable"
        class="sale-zones__modes"
      >
        <VBtn value="annual" prepend-icon="mdi-calendar-sync">{{ t('annualTab') }}</VBtn>
        <VBtn value="season" prepend-icon="mdi-white-balance-sunny">{{ t('seasonTab') }}</VBtn>
      </VBtnToggle>
      <DataTableTools
        v-if="mode === 'annual'"
        :headers="annualHeaders"
        :items="snapshot.annualZones"
        :label="t('zonesTitle')"
        :noun="t('zonesNoun')"
        :initial-sort="[{ key: 'grossPct', order: 'desc' }]"
        density="compact"
        data-test="sale-zones-annual"
      >
        <template #item.saleMedianUsd="{ item }">{{ usd(item.saleMedianUsd) }}</template>
        <template #item.rentMedianUsd="{ item }">{{ usd(item.rentMedianUsd) }}</template>
        <template #item.grossPct="{ item }">{{ pct(item.grossPct) }}</template>
      </DataTableTools>
      <DataTableTools
        v-else
        :headers="seasonHeaders"
        :items="snapshot.seasonZones"
        :label="t('zonesTitle')"
        :noun="t('zonesNoun')"
        :initial-sort="[{ key: 'januaryPct', order: 'desc' }]"
        density="compact"
        data-test="sale-zones-season"
      >
        <template #item.saleMedianUsd="{ item }">{{ usd(item.saleMedianUsd) }}</template>
        <template #item.januaryMedianUsd="{ item }">{{ usd(item.januaryMedianUsd) }}</template>
        <template #item.januaryPct="{ item }">{{ pct(item.januaryPct) }}</template>
      </DataTableTools>

      <h3 class="sale-zones__heading">{{ t('validationTitle') }}</h3>
      <p>{{ t('validationLead') }}</p>
      <DataTableTools
        :headers="validationHeaders"
        :items="snapshot.validation"
        :tools="false"
        density="compact"
        data-test="sale-zones-validation"
      >
        <template #item.reportedPct="{ item }">{{ maybePct(item.reportedPct) }}</template>
        <template #item.ourPct="{ item }">{{ maybePct(item.ourPct) }}</template>
      </DataTableTools>

      <BulletList class="mt-4 mb-4">
        <li>{{ t('methodCohort') }}</li>
        <li>{{ t('methodAsking') }}</li>
        <li>{{ t('methodSeason') }}</li>
      </BulletList>
      <p class="sale-zones__soft">
        {{ t('updated', { date: date(snapshot.generatedAt) }) }}
        <template v-if="snapshot.seasonalReadAt">
          {{ t('seasonalRead', { date: date(snapshot.seasonalReadAt) }) }}
        </template>
        <a :href="RENTABILITY_SOURCES.infocasas.url" target="_blank" rel="noopener noreferrer">
          {{ RENTABILITY_SOURCES.infocasas.label }}
        </a>
      </p>
    </template>
  </CollapsibleSection>
</template>

<script setup lang="ts">
import { rentPercent } from '~/utils/propertySaleRentText'
import { propertySaleMoney } from '~/utils/propertySales'
import { dateLocale, siteTimeZone } from '~/utils/format'
import {
  RENTABILITY_SOURCES,
  type AnnualZone,
  type PublicYieldSnapshot,
  type SeasonZone,
  type YieldValidation,
  type YieldZoneBase,
} from '~/utils/propertyRentability'
import { propertyRentabilityMessages } from '~/utils/propertyRentabilityMessages'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const { t, locale } = useI18n({ useScope: 'local', messages: propertyRentabilityMessages })
const route = useRoute()
const open = ref(false)
const mode = ref<'annual' | 'season'>('annual')
// Fetched on first open: closed, the section costs the page nothing.
const { data, status, execute } = useLazyFetch<PublicYieldSnapshot | null>(
  '/api/property-sales/rentabilidad',
  { server: false, immediate: false, key: 'property-yield-zones' }
)
const snapshot = computed(() => data.value || null)
const loading = computed(() => status.value === 'idle' || status.value === 'pending')
watch(open, value => {
  if (value && status.value === 'idle') execute()
})
onMounted(() => {
  if (route.hash === '#rentabilidad') open.value = true
})
watch(
  () => route.hash,
  hash => {
    if (hash === '#rentabilidad') open.value = true
  }
)

const number = (value: number) => new Intl.NumberFormat(dateLocale(locale.value)).format(value)
const pct = (value: number) => rentPercent(value, locale.value)
const maybePct = (value: number | null) => (value === null ? '—' : pct(value))
const usd = (value: number) => propertySaleMoney(value, 'USD', locale.value)
const date = (value: string) =>
  new Date(value).toLocaleDateString(dateLocale(locale.value), {
    day: 'numeric',
    month: 'long',
    timeZone: siteTimeZone(value),
  })
const zoneName = (row: YieldZoneBase) =>
  [row.neighborhood, row.locality !== row.neighborhood ? row.locality : '', row.department]
    .filter((part, index, all) => part && all.indexOf(part) === index)
    .join(', ')
const bedrooms = (row: YieldZoneBase) =>
  row.bedrooms === 0 ? t('studio') : row.bedrooms >= 5 ? '5+' : String(row.bedrooms)
const zoneColumns = (): DataTableToolsHeader<YieldZoneBase>[] => [
  { title: t('zone'), key: 'neighborhood', text: zoneName },
  { title: t('type'), key: 'propertyType', text: row => t(`type${row.propertyType}`) },
  { title: t('bedroomsCol'), key: 'bedrooms', text: bedrooms, sortValue: row => row.bedrooms },
  { title: t('saleMedian'), key: 'saleMedianUsd', align: 'end', filterable: false },
]
const annualHeaders = computed<DataTableToolsHeader<AnnualZone>[]>(() => [
  ...(zoneColumns() as DataTableToolsHeader<AnnualZone>[]),
  { title: t('rentMedian'), key: 'rentMedianUsd', align: 'end', filterable: false },
  { title: t('gross'), key: 'grossPct', align: 'end', filterable: false },
  {
    title: t('adverts'),
    key: 'rentN',
    align: 'end',
    filterable: false,
    text: row => `${row.saleN} / ${row.rentN}`,
    sortValue: row => row.rentN,
  },
])
const seasonHeaders = computed<DataTableToolsHeader<SeasonZone>[]>(() => [
  ...(zoneColumns() as DataTableToolsHeader<SeasonZone>[]),
  { title: t('januaryMedian'), key: 'januaryMedianUsd', align: 'end', filterable: false },
  { title: t('januaryShare'), key: 'januaryPct', align: 'end', filterable: false },
  { title: t('januariesCol'), key: 'januaries', align: 'end', filterable: false },
  {
    title: t('adverts'),
    key: 'seasonN',
    align: 'end',
    filterable: false,
    text: row => `${row.saleN} / ${row.seasonN}`,
    sortValue: row => row.seasonN,
  },
])
const validationHeaders = computed<DataTableToolsHeader<YieldValidation>[]>(() => [
  { title: t('measure'), key: 'label', sortable: false },
  { title: t('report'), key: 'reportedPct', align: 'end', sortable: false },
  { title: t('ours'), key: 'ourPct', align: 'end', sortable: false },
  {
    title: t('adverts'),
    key: 'saleN',
    align: 'end',
    sortable: false,
    text: row => `${row.saleN} / ${row.rentN}`,
  },
])
</script>

<style scoped>
.sale-zones {
  margin-block: 24px;
}
.sale-zones__lead,
.sale-zones__heading {
  margin: 0 0 12px;
}
.sale-zones__modes {
  flex-wrap: wrap;
  height: auto;
  margin-block: 12px;
}
.sale-zones__heading {
  margin-top: 24px;
  font-size: var(--cu-font-lead);
}
.sale-zones__soft {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
</style>
