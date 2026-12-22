<!-- Los dos gráficos de la calculadora solar, cada uno con sus números en una tabla debajo. -->
<template>
  <div class="solar-charts">
    <section aria-labelledby="solar-grafico-meses">
      <h2 id="solar-grafico-meses" class="cu-block-title mb-1">Lo que generan y lo que consumís</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        {{ share(year.selfUsed, year.generation) }} % de lo que generan lo usás en el momento. El
        resto lo entregás a la red y lo cobrás.
      </p>
      <div class="solar-chart">
        <ClientOnly>
          <ChartsBarChart
            :key="`meses-${theme}`"
            :chart-data="monthlyData"
            :options="monthlyOptions"
            :aria-label="`Generación y consumo por mes, en kWh. En el año: ${formatNumber(year.generation, 0)} generados y ${formatNumber(year.consumption, 0)} consumidos.`"
          />
          <template #fallback><VSkeletonLoader type="image" /></template>
        </ClientOnly>
      </div>
      <CollapsibleSection title="Ver los números por mes" class="mt-3">
        <VTable density="compact" class="cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col" class="text-right">Generan</th>
              <th scope="col" class="text-right">Consumís</th>
              <th scope="col" class="text-right">Entregás</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(month, i) in year.months" :key="i">
              <td data-label="">{{ SOLAR_MONTHS[i] }}</td>
              <td data-label="Generan" class="cu-num">{{ formatNumber(month.generation, 0) }}</td>
              <td data-label="Consumís" class="cu-num">{{ formatNumber(month.consumption, 0) }}</td>
              <td data-label="Entregás" class="cu-num">{{ formatNumber(month.exported, 0) }}</td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-body-2 text-medium-emphasis mt-2 mb-0">En kWh, el primer año.</p>
      </CollapsibleSection>
    </section>

    <section aria-labelledby="solar-grafico-plata">
      <h2 id="solar-grafico-plata" class="cu-block-title mb-1">Tu plata, año por año</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Todo lo que pusiste y todo lo que ahorraste, sumado, en pesos de hoy. Cuando la línea cruza
        el cero, recuperaste la inversión.
      </p>
      <div class="solar-chart">
        <ClientOnly>
          <ChartsLineChart
            :key="`plata-${theme}`"
            :chart-data="cashData"
            :options="cashOptions"
            :aria-label="`Plata acumulada año por año. Empieza en ${formatUYU(first, 0)} y termina el año ${horizon} en ${formatUYU(last, 0)}.`"
          />
          <template #fallback><VSkeletonLoader type="image" /></template>
        </ClientOnly>
      </div>
      <CollapsibleSection title="Ver los números por año" class="mt-3">
        <VTable density="compact" class="cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Año</th>
              <th scope="col" class="text-right">Ahorro</th>
              <th scope="col" class="text-right">Gastos</th>
              <th scope="col" class="text-right">Acumulado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in plan.cashFlow" :key="row.year">
              <td data-label="Año">{{ row.year }}</td>
              <td data-label="Ahorro" class="cu-num">{{ formatNumber(row.saving, 0) }}</td>
              <td data-label="Gastos" class="cu-num">
                {{ formatNumber(row.saving - row.net, 0) }}
              </td>
              <td data-label="Acumulado" class="cu-num">{{ pesos(row.cumulative) }}</td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
          En pesos. El año 0 es la compra. Los gastos son la cuota (si hay préstamo), el
          mantenimiento y el cambio de inversor.
        </p>
      </CollapsibleSection>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber, formatUYU } from '~/utils/format'
import type { SolarPlan } from '~/utils/solarCalculator'
import { SOLAR_MONTHS } from '~/utils/solarText'

const props = defineProps<{ plan: SolarPlan }>()

const { applied: theme } = useThemeMode()

const year = computed(() => props.plan.firstYear)
const horizon = computed(() => props.plan.cashFlow.length - 1)
const first = computed(() => props.plan.cashFlow[0]!.cumulative)
const last = computed(() => props.plan.cashFlow[horizon.value]!.cumulative)
// `|| 0` evita el «-0» del año de la compra cuando se financia todo.
const pesos = (value: number) => formatNumber(Math.round(value) || 0, 0)
const share = (part: number, total: number) => formatNumber(total > 0 ? (part / total) * 100 : 0, 0)

// Dos tonos por tema, elegidos para distinguirse también con daltonismo sobre la superficie de cada
// uno (blanco y #121a2e). El naranja siempre es el sol; el azul, la casa.
const palette = computed(() =>
  theme.value === 'dark'
    ? { sun: '#e76624', home: '#338ced', ink: '#c3c9d6', grid: 'rgba(255,255,255,0.1)' }
    : { sun: '#f47230', home: '#257de0', ink: '#4b5563', grid: 'rgba(0,0,0,0.08)' }
)

const monthlyData = computed(() => {
  const bar = { borderRadius: 4, maxBarThickness: 18, categoryPercentage: 0.72, barPercentage: 0.9 }
  return {
    labels: SOLAR_MONTHS.map(m => m.slice(0, 3)),
    datasets: [
      {
        ...bar,
        label: 'Generan los paneles',
        data: year.value.months.map(m => Math.round(m.generation)),
        backgroundColor: palette.value.sun,
      },
      {
        ...bar,
        label: 'Consumís',
        data: year.value.months.map(m => Math.round(m.consumption)),
        backgroundColor: palette.value.home,
      },
    ],
  }
})

const cashData = computed(() => ({
  labels: props.plan.cashFlow.map(y => String(y.year)),
  datasets: [
    {
      label: 'Acumulado',
      data: props.plan.cashFlow.map(y => Math.round(y.cumulative)),
      borderColor: palette.value.home,
      backgroundColor: `${palette.value.home}1a`,
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHitRadius: 12,
      fill: 'origin',
      tension: 0,
    },
  ],
}))

const base = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index', intersect: false },
}))

const monthlyOptions = computed(() => ({
  ...base.value,
  plugins: {
    legend: {
      position: 'top',
      align: 'start',
      labels: { color: palette.value.ink, boxWidth: 12, boxHeight: 12 },
    },
    tooltip: {
      callbacks: {
        label: (item: { dataset: { label: string }; parsed: { y: number } }) =>
          `${item.dataset.label}: ${formatNumber(item.parsed.y, 0)} kWh`,
      },
    },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: palette.value.ink, maxRotation: 0 } },
    y: {
      beginAtZero: true,
      border: { display: false },
      grid: { color: palette.value.grid },
      ticks: {
        color: palette.value.ink,
        maxTicksLimit: 6,
        callback: (value: number) => formatNumber(Number(value), 0),
      },
    },
  },
}))

const cashOptions = computed(() => ({
  ...base.value,
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        title: (items: { label: string }[]) => `Año ${items[0]?.label ?? ''}`,
        label: (item: { parsed: { y: number } }) => `Acumulado: ${formatUYU(item.parsed.y, 0)}`,
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      title: { display: true, text: 'Años desde la compra', color: palette.value.ink },
      ticks: { color: palette.value.ink, maxRotation: 0, autoSkip: true, maxTicksLimit: 9 },
    },
    y: {
      // El cero se ve también cuando la plata no se recupera.
      suggestedMax: 0,
      border: { display: false },
      grid: {
        color: (context: { tick?: { value: number } }) =>
          context.tick?.value === 0 ? palette.value.ink : palette.value.grid,
      },
      ticks: {
        color: palette.value.ink,
        maxTicksLimit: 6,
        callback: (value: number) =>
          value === 0 ? '0' : `${formatNumber(Number(value) / 1000, 0)} mil`,
      },
    },
  },
}))
</script>

<style scoped>
/* Sin el mínimo en 0, el lienzo (300 px de fábrica) ensancha la columna y la tarjeta lo recorta a 360 px. */
.solar-charts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 32px;
}

.solar-chart {
  height: 260px;
}
</style>
