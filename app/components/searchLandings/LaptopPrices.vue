<!--
  What a used laptop costs by brand, from the daily notebook report: the same figures as
  /precios-notebooks-usadas-uruguay, which has the rest (processor, RAM, year).
-->
<template>
  <section v-if="report?.brands.length" class="cu-gap-above" aria-labelledby="precio-laptops">
    <h2 id="precio-laptops" class="cu-section-title mb-2">Cuánto sale una laptop usada</h2>
    <p class="text-medium-emphasis mb-4">
      La mitad del medio pide entre {{ computerUsd(report.headline.p25Usd) }} y
      {{ computerUsd(report.headline.p75Usd) }}; la mediana es
      {{ computerUsd(report.headline.medianUsd) }}. Son precios pedidos en avisos. Por procesador,
      RAM y año están en
      <NuxtLink :to="localePath(COMPUTER_NOTEBOOKS_PATH)">precios de notebooks usadas</NuxtLink>.
    </p>
    <ComputadorasReportTable :rows="report.brands" first-column="Marca" :link="brandLink" />
  </section>
</template>

<script setup lang="ts">
import {
  COMPUTADORAS_PATH,
  COMPUTER_NOTEBOOKS_PATH,
  computerUsd,
  type ComputerNotebookReportResponse,
} from '~/utils/computadoras'
import { LAPTOP_LANDINGS } from '~/utils/searchLandings/computers'

const localePath = useLocalePath()
const { data: report } = await useAsyncData(
  'laptop-prices',
  () =>
    $fetch<ComputerNotebookReportResponse>('/api/computadoras/notebooks', {
      timeout: 3000,
      retry: 0,
    }).catch(() => null),
  // The report is large; the page draws two parts of it.
  {
    transform: response =>
      response?.report
        ? { headline: response.report.headline, brands: response.report.brands }
        : null,
  }
)

/** The brand's own page if it has one, else the directory with that brand. */
const brandLink = (row: { label: string }) =>
  LAPTOP_LANDINGS.find(
    ({ filters }) => filters.marcaEquipo === row.label && Object.keys(filters).length === 2
  )?.path ?? { path: COMPUTADORAS_PATH, query: { tipo: 'notebook', marcaEquipo: row.label } }
</script>
