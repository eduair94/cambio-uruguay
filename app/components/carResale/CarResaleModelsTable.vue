<!-- What each model keeps of its price in three years, and how many of its adverts go early. -->
<template>
  <DataTableTools
    :headers="HEADERS"
    :items="models"
    item-value="marketSlug"
    noun="modelos"
    noun-gender="m"
    label="los modelos"
  >
    <template #item.name="{ item }">
      <NuxtLink
        :to="localePath(carMarketPath(item.marketSlug))"
        class="cu-link notranslate"
        translate="no"
        >{{ resaleModelName(item) }}</NuxtLink
      >
    </template>
    <template #item.keep3="{ item }">
      <strong>{{ carReportPercent(item.keep3) }}</strong>
    </template>
    <template #item.loss="{ item }">{{ formatCarUsd(resaleLossUsd(item)) }}</template>
    <template #item.early="{ item }">{{ carReportPercent(item.early?.share ?? null) }}</template>
    <template #item.medianUsd="{ item }">{{ formatCarUsd(item.medianUsd) }}</template>
  </DataTableTools>
</template>

<script setup lang="ts">
import { resaleLossUsd, resaleModelName } from '~/utils/carResale'
import { carReportPercent } from '~/utils/carsReport'
import { carMarketPath, formatCarUsd } from '~/utils/cars'
import type { PublicCarResaleModel } from '~/utils/carsPublic'
import type { DataTableToolsHeader } from '~/utils/tableTools'

defineProps<{ models: readonly PublicCarResaleModel[] }>()

const localePath = useLocalePath()

const HEADERS: DataTableToolsHeader<PublicCarResaleModel>[] = [
  { key: 'name', title: 'Modelo', text: resaleModelName },
  {
    key: 'keep3',
    title: 'Conserva a 3 años',
    align: 'end',
    text: item => carReportPercent(item.keep3),
    sortValue: item => item.keep3,
  },
  {
    key: 'loss',
    title: 'Baja en dólares',
    align: 'end',
    text: item => formatCarUsd(resaleLossUsd(item)),
    sortValue: resaleLossUsd,
  },
  {
    key: 'early',
    title: 'Se van en 4 semanas',
    align: 'end',
    text: item => carReportPercent(item.early?.share ?? null),
    sortValue: item => item.early?.share ?? null,
  },
  {
    key: 'medianUsd',
    title: 'Se pide hoy',
    align: 'end',
    text: item => formatCarUsd(item.medianUsd),
    sortValue: item => item.medianUsd,
  },
  { key: 'adverts', title: 'Avisos', align: 'end' },
]
</script>
