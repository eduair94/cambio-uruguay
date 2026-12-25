<!--
  The BCU's caps month by month: one line per amount and term, for the loans the borrower pays and, with
  the switch, for those withheld from the salary. The legend is HTML and not Chart.js's, because what is
  painted on the canvas is never translated; the tooltip reads its names from it.
-->
<template>
  <div class="caps">
    <VBtnToggle v-model="kind" mandatory color="primary" class="cu-btn-grid" :aria-label="SWITCH">
      <VBtn value="own">Pagás la cuota vos</VBtn>
      <VBtn value="withheld">Te la retienen del sueldo</VBtn>
      <VBtn value="payroll">Crédito de Nómina</VBtn>
    </VBtnToggle>

    <SurfaceCard>
      <ul ref="legend" class="caps__legend">
        <li v-for="(title, i) in SERIES" :key="title">
          <span class="caps__key" :class="{ 'caps__key--long': i > 1 }" :style="keyStyle(i)" />
          <span>{{ title }}</span>
        </li>
      </ul>
      <div class="caps__chart">
        <ClientOnly>
          <LineChart
            :chart-data="chartData"
            :options="OPTIONS"
            aria-label="Tope de la tasa anual de los préstamos, según el monto y el plazo, desde 2020"
          />
          <template #fallback><VSkeletonLoader type="image" /></template>
        </ClientOnly>
      </div>
    </SurfaceCard>

    <CollapsibleSection title="Los mismos topes en una tabla" icon="mdi-table">
      <DataTableTools
        :headers="HEADERS"
        :items="newestFirst"
        :tools="false"
        noun="tablas"
        label="los topes de usura"
      >
        <template #item.from="{ item }">
          <a
            v-if="item.source"
            :href="item.source"
            target="_blank"
            rel="noopener noreferrer"
            class="cu-link"
            >{{ formatIsoDay(item.from, locale) }}</a
          >
          <template v-else>{{ formatIsoDay(item.from, locale) }}</template>
        </template>
      </DataTableTools>
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import { useTheme } from 'vuetify'
// Explicit: components/charts/ is not auto-imported by this name (it would be `ChartsLineChart`).
import LineChart from '~/components/charts/LineChart.vue'
import { formatIsoDay } from '~/utils/format'
import type { CapMonth } from '~/utils/rateHistory'
import type { DataTableToolsHeader } from '~/utils/tableTools'
import { dayLabel } from '~/utils/trafficSources'
import { usuryPct } from '~/utils/usuryCaps'

const props = defineProps<{ caps: CapMonth[] }>()
const { locale } = useI18n()
const theme = useTheme()

const SWITCH = 'Cómo se paga la cuota'
/** In the order of `CapMonth.own`. */
const SERIES = [
  'Chico, hasta un año',
  'Grande, hasta un año',
  'Chico, más de un año',
  'Grande, más de un año',
]

const kind = ref<'own' | 'withheld' | 'payroll'>('own')
const newestFirst = computed(() => props.caps.toReversed())

const HEADERS: DataTableToolsHeader<CapMonth>[] = [
  { key: 'from', title: 'Vigente desde', sortValue: cap => Date.parse(cap.from) },
  ...SERIES.map((title, i) => ({
    key: `cap${i}`,
    title,
    align: 'end' as const,
    text: (cap: CapMonth) => usuryPct(cap[kind.value][i]!),
  })),
]

/** Small loan, large loan. The two pairs keep their contrast on each theme's surface. */
const INK = { light: ['#257de0', '#f47230'], dark: ['#338ced', '#e76624'] }
const ink = (i: number) => INK[theme.current.value.dark ? 'dark' : 'light'][i % 2]!
const keyStyle = (i: number) => ({ borderColor: ink(i) })

const chartData = computed(() => ({
  datasets: SERIES.map((_, i) => ({
    data: props.caps.map(cap => ({ x: Date.parse(cap.from), y: cap[kind.value][i]! })),
    borderColor: ink(i),
    backgroundColor: ink(i),
    borderWidth: 2,
    borderDash: i > 1 ? [6, 4] : [],
    pointRadius: 3,
    pointHoverRadius: 6,
  })),
}))

const legend = ref<HTMLElement>()
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** «2024» and the air around it. */
const YEAR_LABEL_PX = 44

const OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'x', intersect: false },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        title: ([item]: { parsed: { x: number } }[]) =>
          item ? dayLabel(isoDay(item.parsed.x)) : '',
        label: ({ datasetIndex, parsed }: { datasetIndex: number; parsed: { y: number } }) =>
          `${legend.value?.children[datasetIndex]?.textContent?.trim()}: ${usuryPct(parsed.y)}`,
      },
    },
  },
  scales: {
    x: {
      type: 'linear',
      grid: { display: false },
      ticks: { maxRotation: 0, callback: (ms: number) => new Date(ms).getUTCFullYear() },
      // Ticks on the first day of a year: a linear axis would choose round milliseconds. On a phone,
      // every other year; Chart.js only skips the ones that overlap on the first drawing.
      afterBuildTicks: (axis: {
        min: number
        max: number
        width: number
        ticks: { value: number }[]
      }) => {
        const first = new Date(axis.min).getUTCFullYear() + 1
        const years = new Date(axis.max).getUTCFullYear() - first + 1
        const step = Math.ceil((years * YEAR_LABEL_PX) / axis.width)
        axis.ticks = Array.from({ length: Math.ceil(years / step) }, (_, i) => ({
          value: Date.UTC(first + i * step, 0, 1),
        }))
      },
    },
    y: { beginAtZero: true, ticks: { callback: (value: number) => `${value} %` } },
  },
}
</script>

<style scoped>
.caps {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.caps__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px var(--cu-space-4);
  margin-bottom: var(--cu-space-3);
  padding: 0;
  font-size: var(--cu-font-meta);
  list-style: none;
}
.caps__legend > li {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
}
.caps__key {
  width: 24px;
  border-top: 3px solid;
}
.caps__key--long {
  border-top-style: dashed;
}
.caps__chart {
  height: clamp(240px, 44vw, 360px);
}
</style>
