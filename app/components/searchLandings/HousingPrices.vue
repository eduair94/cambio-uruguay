<!--
  What is asked in the place of a search page, and the questions that table answers. The figures are
  the ones `currency-market-series` measured today; without them nothing is drawn.
-->
<template>
  <div v-if="landing.prices && lines.length">
    <section class="cu-gap-above" aria-labelledby="precios-pedidos">
      <h2 id="precios-pedidos" class="cu-section-title mb-2">{{ landing.prices.heading }}</h2>
      <p class="text-medium-emphasis mb-4">
        Precios pedidos en avisos vigentes al {{ marketDay(lines[0]!.day) }}. Un renglón aparece si
        tiene avisos suficientes para una mediana.
      </p>
      <VTable class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">{{ landing.prices.column }}</th>
            <th scope="col">Mediana</th>
            <th scope="col">La mitad del medio</th>
            <th v-if="withArea" scope="col">Por m²</th>
            <th scope="col">Avisos</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in lines" :key="line.key">
            <td data-label="">
              <strong>{{ line.label }}</strong>
            </td>
            <td data-label="Mediana">{{ money(line, line.med) }}</td>
            <td data-label="La mitad del medio">
              {{ money(line, line.p25) }} a {{ money(line, line.p75) }}
            </td>
            <td v-if="withArea" data-label="Por m²">{{ money(line, line.m2) }}</td>
            <td data-label="Avisos">{{ line.n.toLocaleString('es-UY') }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>
    <!-- :ad="false": the directory above already carries its unit in the grid. -->
    <FaqSection
      v-if="faq.length"
      :items="faq"
      heading="Preguntas frecuentes"
      :expanded="true"
      :ad="false"
    />
  </div>
</template>

<script setup lang="ts">
import { marketDay, marketMoney } from '~/utils/marketSeries'
import type { SearchLanding } from '~/utils/searchLandings/core'
import {
  landingPriceCurrency,
  landingPriceFaq,
  landingPriceLines,
  type LandingPriceLine,
  type LandingPriceValue,
} from '~/utils/searchLandings/housing'

const props = defineProps<{ landing: SearchLanding }>()

const { data } = await useAsyncData(`search-landing-prices:${props.landing.path}`, () =>
  props.landing.prices
    ? $fetch<{ values: LandingPriceValue[] }>('/api/market-series/latest', {
        query: { keys: props.landing.prices.rows.map(row => row.key).join(',') },
        timeout: 3000,
        retry: 0,
      }).catch(() => ({ values: [] }))
    : Promise.resolve({ values: [] })
)
const lines = computed(() =>
  props.landing.prices ? landingPriceLines(props.landing.prices, data.value?.values ?? []) : []
)
const withArea = computed(() => lines.value.some(line => line.m2 !== null))
const faq = computed(() => landingPriceFaq(props.landing, lines.value))
const money = (line: LandingPriceLine, value: number | null) =>
  marketMoney(value, landingPriceCurrency(line.key))
</script>
