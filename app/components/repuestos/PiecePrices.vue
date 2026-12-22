<template>
  <!-- Qué se pide por cada pieza de una marca o de un modelo. Usado y nuevo en columnas aparte: son
       dos mercados y un promedio no describe a ninguno. -->
  <DataTableTools
    :headers="headers"
    :items="items"
    :tools="items.length > 12"
    density="compact"
    data-testid="cr-piece-prices"
  >
    <template #item.label="{ item }">
      <!-- `nofollow`: son cientos de listas filtradas, todas `noindex` (nuxt.config.ts, robots). -->
      <NuxtLink :to="localePath(item.to)" rel="nofollow" class="cu-link">{{ item.label }}</NuxtLink>
    </template>
    <template #item.usedMedian="{ item }">{{ money(item.usedMedian) }}</template>
    <template #item.newMedian="{ item }">{{ money(item.newMedian) }}</template>
  </DataTableTools>
</template>

<script setup lang="ts">
import {
  carPartsLocation,
  carPartsMoney,
  carPartsNormalizeQuery,
  type CarPartsSummary,
} from '~/utils/carPartsDirectory'

const props = defineProps<{ summary: CarPartsSummary }>()
const localePath = useLocalePath()

const headers = [
  { title: 'Pieza', key: 'label' },
  { title: 'Avisos', key: 'count', align: 'end' as const },
  { title: 'Usado', key: 'usedMedian', align: 'end' as const },
  { title: 'Nuevo', key: 'newMedian', align: 'end' as const },
]
const money = (value: number | null): string => (value === null ? '—' : carPartsMoney(value))
const items = computed(() =>
  props.summary.pieces
    .filter(row => row.usedMedian !== null || row.newMedian !== null)
    .map(row => {
      const { path, query } = carPartsLocation(
        carPartsNormalizeQuery({
          marca: props.summary.brandSlug,
          modelo: props.summary.modelSlug ?? '',
          pieza: row.piece,
        })
      )
      return { ...row, to: `${path}?${new URLSearchParams(query)}` }
    })
)
</script>
