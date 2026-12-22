<!-- El resultado de la calculadora solar: primero si conviene, después los números que lo explican. -->
<template>
  <div>
    <div
      class="solar-verdict cu-panel pa-4 pa-sm-5"
      :class="`solar-verdict--${headline.tone}`"
      data-testid="solar-veredicto"
    >
      <h2 class="solar-verdict__title">
        <VIcon :icon="headline.icon" size="28" aria-hidden="true" class="solar-verdict__icon" />
        {{ headline.title }}
      </h2>
      <p class="cu-measure mb-0">{{ headline.body }}</p>
      <p v-if="tariffTip" class="cu-measure mt-3 mb-0">{{ tariffTip }}</p>
      <VBtn
        v-if="tooBig"
        class="mt-4"
        color="primary"
        variant="flat"
        @click="emit('use-recommended')"
      >
        Calcular el tamaño que entra
      </VBtn>
    </div>

    <div class="solar-tiles mt-5" data-testid="solar-numeros">
      <StatTile
        label="Sistema"
        :value="solarPanels(plan.panels)"
        :note="`${solarNumber(plan.kwp)} kWp, unos ${formatNumber(plan.panels * ROOF_M2_PER_PANEL, 0)} m² de techo`"
      />
      <StatTile label="Cuesta" :value="priceText" :note="priceNote" />
      <StatTile
        label="Ahorro por mes"
        :value="formatUYU(plan.monthlySaving, 0)"
        :note="`La factura baja de ${formatUYU(billBefore, 0)} a ${formatUYU(billBefore - plan.monthlySaving, 0)}`"
      />
      <StatTile
        v-if="plan.loan"
        label="Cuota por mes"
        :value="formatUYU(plan.loan.monthlyUyu, 0)"
        :note="installmentNote"
      />
      <StatTile
        label="Se recupera en"
        :value="solarYears(plan.paybackYears, horizon)"
        note="Con mantenimiento y un cambio de inversor"
      />
    </div>
    <p v-if="plan.priceRange.belowPublished && !plan.priceIsQuoted" class="text-body-2 mt-4 mb-0">
      Nadie publica precios de sistemas tan chicos: usamos el del más chico publicado (3 kWp),
      porque el viaje, la firma técnica y el trámite cuestan casi lo mismo.
    </p>

    <VAlert v-if="reform" type="info" density="compact" class="cu-links mt-5">
      <strong>Ojo con 2027.</strong> Según la prensa, el gobierno estudia pagar mucho menos la
      energía que entregás a quienes se conecten desde ese año. Con esa regla, este sistema
      {{
        reform.paybackYears === null
          ? `no se recuperaría en ${horizon} años`
          : `se recuperaría en ${solarYears(reform.paybackYears, horizon)}, o más`
      }}. También se habla de un cargo sobre lo que generás para vos. Todavía no hay decreto.
      <a :href="solarSourceUrl('reforma-2027')" target="_blank" rel="noopener">Leer la nota</a>
    </VAlert>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber, formatUYU } from '~/utils/format'
import { ROOF_M2_PER_PANEL, solarSourceUrl } from '~/utils/solarAssumptions'
import {
  MONTHS_PER_YEAR,
  solarVerdict,
  type SolarInputs,
  type SolarPlan,
  type SolarTariffSwitch,
  type SolarWhatIf,
} from '~/utils/solarCalculator'
import {
  solarNumber,
  solarPanels,
  solarTariffTip,
  solarYears,
  type SolarHeadline,
} from '~/utils/solarText'

const props = defineProps<{
  inputs: SolarInputs
  plan: SolarPlan
  headline: SolarHeadline
  whatIfs: readonly SolarWhatIf[]
  tariffSwitch: SolarTariffSwitch
  /** UTE no habilitaría el sistema escrito a mano. */
  tooBig: boolean
}>()
const emit = defineEmits<{ 'use-recommended': [] }>()

const horizon = computed(() => props.inputs.assumptions.horizonYears)
const billBefore = computed(() => props.plan.firstYear.billBefore / MONTHS_PER_YEAR)
const reform = computed(() => props.whatIfs.find(w => w.id === 'reforma-2027'))

const usd = (amount: number) => formatNumber(amount, 0)
const priceText = computed(() =>
  props.plan.priceIsQuoted
    ? `USD ${usd(props.plan.priceUsd)}`
    : `USD ${usd(props.plan.priceRange.low)} a ${usd(props.plan.priceRange.high)}`
)
const priceNote = computed(() =>
  props.plan.priceIsQuoted
    ? 'Tu presupuesto, con IVA'
    : `Instalado y con IVA. La cuenta usa USD ${usd(props.plan.priceUsd)}`
)

const installmentNote = computed(() => {
  const loan = props.plan.loan
  if (!loan) return ''
  const gap = formatUYU(Math.abs(loan.gapUyu), 0)
  return loan.gapUyu > 0 ? `${gap} más de lo que ahorrás` : `${gap} menos de lo que ahorrás`
})

const tariffTip = computed(() =>
  solarTariffTip(props.tariffSwitch, solarVerdict(props.plan.paybackYears), horizon.value)
)
</script>

<style scoped>
.solar-verdict--success {
  --solar-tone: var(--v-theme-success);
}

.solar-verdict--warning {
  --solar-tone: var(--v-theme-warning);
}

.solar-verdict--error {
  --solar-tone: var(--v-theme-error);
}

.solar-verdict {
  background: rgba(var(--solar-tone), 0.08);
  border-color: rgba(var(--solar-tone), 0.4);
}

.solar-verdict__title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 8px;
  font-size: var(--cu-font-stat);
  font-weight: 700;
  line-height: 1.25;
}

.solar-verdict__icon {
  flex-shrink: 0;
  color: rgb(var(--solar-tone));
}

.solar-tiles {
  display: grid;
  gap: 20px 24px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11.5rem), 1fr));
}
</style>
