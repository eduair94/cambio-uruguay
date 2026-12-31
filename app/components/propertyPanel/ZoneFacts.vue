<!-- What moved in a zone in the last month and what each size of home asks there. -->
<template>
  <div>
    <StatRow :stats="stats">
      <template #default="{ stat }">
        <StatTile :label="stat.label" :value="stat.value">
          <template v-if="stat.note" #note>
            <span>{{ stat.note }}</span>
            <template v-if="stat.count !== undefined"
              >{{ ' ' }}{{ formatNumber(stat.count, 0) }}</template
            >
          </template>
        </StatTile>
      </template>
    </StatRow>
    <FactTable
      v-if="zone.byBedrooms.length"
      class="mt-4"
      caption="Lo que se pide según los dormitorios"
      :headers="HEADERS"
      :items="zone.byBedrooms"
    >
      <template #[`item.bedrooms`]="{ item }">
        <strong v-if="item.bedrooms === 0">Monoambiente</strong>
        <strong v-else-if="item.bedrooms === 1">1 dormitorio</strong>
        <strong v-else>{{ formatNumber(item.bedrooms, 0) }} dormitorios</strong>
      </template>
      <template #[`item.usd`]="{ item }">{{ money(item.usd) }}</template>
      <template #[`item.range`]="{ item }"
        >{{ money(item.lowUsd) }} – {{ money(item.highUsd) }}</template
      >
      <template #[`item.n`]="{ item }">{{ formatNumber(item.n, 0) }}</template>
    </FactTable>
  </div>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import { propertyEstimateMoney, usualCurrency } from '~/utils/propertyEstimate'
import { panelWeeks, type PanelZone } from '~/utils/propertyPanel'

const props = defineProps<{ zone: PanelZone; usdUyu: number }>()
const HEADERS = [
  { key: 'bedrooms', title: 'Tamaño' },
  { key: 'usd', title: 'Precio del medio' },
  { key: 'range', title: 'La mitad pide entre' },
  { key: 'n', title: 'Publicadas' },
]
const money = (usd: number): string =>
  propertyEstimateMoney(
    usd,
    props.zone.operation,
    usualCurrency(props.zone.operation),
    props.usdUyu
  )
interface Stat {
  label: string
  value: string
  note?: string
  count?: number
}
const stats = computed<Stat[]>(() => {
  const { zone } = props
  const all: (Stat | false)[] = [
    {
      label: 'Publicadas hoy',
      value: formatNumber(zone.homes, 0),
      ...(zone.ageDays === null
        ? {}
        : { note: 'Semanas publicadas, la del medio:', count: panelWeeks(zone.ageDays) }),
    },
    { label: 'Entraron', value: formatNumber(zone.entered, 0), note: 'En 30 días' },
    { label: 'Bajaron el precio', value: formatNumber(zone.lowered, 0), note: 'En 30 días' },
    zone.left !== null && {
      label: 'Avisos que se fueron',
      value: formatNumber(zone.left, 0),
      count: zone.leftDays,
      note: 'Días medidos:',
    },
  ]
  return all.filter(stat => stat !== false)
})
</script>
