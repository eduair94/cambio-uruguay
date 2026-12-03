<!--
  «Cuánto cuesta tenerlo» de los dos tasadores. Los renglones los arma el padre (`build`, con
  utils/vehicleCosts.ts) y acá la persona mueve lo que es suyo: los kilómetros que hace, lo que
  paga de seguro voluntario o cochera, y cómo quiere ver la cuenta (por mes, por bimestre —como se
  paga la patente—, por año o por kilómetro). Nada de esto vuelve al servidor.

  Un renglón sin número (la patente de casi todas las motos usadas) se muestra con su motivo y el
  total dice qué le falta: un hueco no vale cero.
-->
<template>
  <section class="vehicle-costs" data-testid="vehicle-cost-breakdown">
    <h2 class="text-h6 mb-1">
      {{ heading || `Cuánto cuesta ${vehicle === 'moto' ? 'tenerla' : 'tenerlo'}` }}
    </h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Calculado sobre {{ priceLabel }} ({{ priceText }}). Cambiá los kilómetros por los tuyos.
    </p>

    <div class="vehicle-costs__controls mb-4">
      <VTextField
        v-model="kmMonthText"
        label="Kilómetros por mes"
        inputmode="numeric"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="vehicle-cost-km"
      />
      <VTextField
        v-model="consumptionText"
        :label="`Consumo (${energyUnit ?? 'L'} cada 100 km)`"
        inputmode="decimal"
        placeholder="Opcional: el de tu vehículo"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="vehicle-cost-consumption"
      />
      <VTextField
        v-model="extraText"
        :label="covers.length > 1 ? 'Cochera y otros ($ por mes)' : 'Seguro y cochera ($ por mes)'"
        inputmode="numeric"
        placeholder="Opcional"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="vehicle-cost-extra"
      />
    </div>

    <div v-if="covers.length > 1" class="mb-4">
      <p :id="coverLabel" class="text-body-2 font-weight-bold mb-2">Sumar seguro</p>
      <VBtnToggle
        v-model="cover"
        mandatory
        divided
        density="comfortable"
        variant="outlined"
        color="primary"
        class="vehicle-costs__cover"
        :aria-labelledby="coverLabel"
        data-testid="vehicle-cost-cover"
      >
        <VBtn v-for="item in covers" :key="item" :value="item">{{
          CAR_COST_COVER_LABELS[item]
        }}</VBtn>
      </VBtnToggle>
    </div>

    <VChipGroup
      v-model="period"
      mandatory
      column
      selected-class="vehicle-costs__chip--on"
      class="mb-3"
      aria-label="Ver el costo"
    >
      <VChip
        v-for="option in VEHICLE_COST_PERIODS"
        :key="option.value"
        :value="option.value"
        variant="outlined"
      >
        {{ option.label }}
      </VChip>
    </VChipGroup>

    <p class="text-h5 font-weight-bold mb-1" data-testid="vehicle-cost-cash">
      {{ format(summary.cashAnnualUyu) }}
      <span class="text-body-1 font-weight-regular">{{ phrase }} de bolsillo</span>
    </p>
    <p v-if="hasDepreciation" class="text-body-2 mb-3" data-testid="vehicle-cost-total">
      Contando lo que pierde de valor: <strong>{{ format(summary.totalAnnualUyu) }}</strong>
      {{ phrase }}.
    </p>
    <VAlert
      v-if="missingPatente"
      type="info"
      variant="outlined"
      density="compact"
      class="mb-3"
      data-testid="vehicle-cost-missing"
    >
      El total no incluye la patente: para esta moto no hay una fórmula publicada.
    </VAlert>

    <div class="vehicle-costs__bar mb-3" aria-hidden="true">
      <span
        v-for="item in cashItems"
        :key="item.id"
        :class="`vehicle-costs__tone--${item.id}`"
        :style="{ flexGrow: Math.round(item.annualUyu) }"
      />
    </div>

    <VTable density="compact" class="vehicle-costs__table">
      <tbody>
        <tr v-for="item in summary.items" :key="item.id">
          <th scope="row">
            <span
              v-if="item.cash && item.annualUyu"
              class="vehicle-costs__swatch"
              :class="`vehicle-costs__tone--${item.id}`"
              aria-hidden="true"
            />{{ item.label }}
            <span class="d-block text-caption text-medium-emphasis">{{ item.note }}</span>
          </th>
          <td class="text-end">
            {{ item.annualUyu === null ? 'Sin fórmula' : format(item.annualUyu) }}
          </td>
        </tr>
      </tbody>
    </VTable>

    <!-- Con algo en el slot (la ficha: «Lo que se viene»), las cuotas de la patente las dice quien lo llena. -->
    <p
      v-if="patente && !$slots.default"
      class="text-body-2 mt-3 mb-0"
      data-testid="vehicle-cost-patente"
    >
      La patente se paga en seis cuotas bimestrales: unos
      <strong>{{ uyu(patente.instalmentOnTimeUyu) }} cada una</strong> pagando en fecha (10 %
      menos), o <strong>{{ uyu(patente.yearUpfrontUyu) }} el año entero</strong> con la primera
      cuota (20 % menos). Para 2027 el Congreso de Intendentes mantuvo los valores de 2026 en los
      vehículos a combustión.
      <NuxtLink :to="localePath(PATENTE_CALCULATOR_PATH)">Calculadora de patente</NuxtLink>.
    </p>
    <p class="text-caption text-medium-emphasis mt-3 mb-0">
      {{
        covers.length > 1
          ? 'El seguro voluntario es un rango de lo que declaran los avisos, no una cotización. El estacionamiento no está incluido.'
          : 'Sin seguro voluntario ni estacionamiento salvo que los escribas arriba: no hay una tarifa publicada y un porcentaje del valor sería un número inventado.'
      }}
      De dónde sale cada cifra, en
      <NuxtLink :to="localePath('/conviene-auto-moto-o-omnibus-uruguay')"
        >¿conviene auto, moto u ómnibus?</NuxtLink
      >.
    </p>
    <slot />
  </section>
</template>

<script setup lang="ts">
import {
  CAR_COST_COVER_LABELS,
  CAR_COST_DEFAULT,
  type CarCostPreference,
} from '~/utils/carOwnership'
import type { PublicCarCover } from '~/utils/carsPublic'
import { patenteAmounts, PATENTE_CALCULATOR_PATH } from '~/utils/patenteCalculator'
import {
  VEHICLE_COST_PERIODS,
  vehicleCostAmount,
  vehicleCostConsumption,
  vehicleCostFormat,
  vehicleCostKm,
  vehicleCostSummary,
  type VehicleCostItem,
  type VehicleCostOptions,
  type VehicleCostPeriod,
} from '~/utils/vehicleCosts'

const props = defineProps<{
  vehicle: 'auto' | 'moto'
  /** Arma los renglones para los km y el extra que eligió la persona. */
  build: (options: VehicleCostOptions) => VehicleCostItem[]
  /** Km por año que se asumen hasta que la persona escribe los suyos. */
  defaultKmYear: number
  /** «el precio que te piden» o «el precio de mercado». */
  priceLabel: string
  /** Ese precio ya escrito como lo escribe la página («US$ 11.500», «USD 1.500»). */
  priceText: string
  /** En qué se mide el consumo: litros, o kWh en un eléctrico. */
  energyUnit?: 'L' | 'kWh'
  heading?: string
  /** Las coberturas con rango medido: con más de una se ofrece sumarlas. */
  covers?: readonly PublicCarCover[]
  /** Con qué kilómetros y cobertura venía mirando la persona en el directorio. */
  preference?: CarCostPreference
}>()
const localePath = useLocalePath()

const covers = computed(() => props.covers ?? [])
const coverLabel = useId()
const cover = ref<PublicCarCover>(
  props.preference && covers.value.includes(props.preference.cover)
    ? props.preference.cover
    : CAR_COST_DEFAULT.cover
)
const kmMonthText = ref(String(Math.round((props.preference?.km ?? props.defaultKmYear) / 12)))
const extraText = ref('')
const consumptionText = ref('')
const period = ref<VehicleCostPeriod>('mes')

const digits = (value: string): number => Number(String(value).replace(/\D/g, '')) || 0
const kmYear = computed(() => vehicleCostKm(digits(kmMonthText.value) * 12, props.defaultKmYear))
const extraMonthlyUyu = computed(() => Math.min(digits(extraText.value), 500_000))

const summary = computed(() =>
  vehicleCostSummary(
    props.build({
      kmYear: kmYear.value,
      extraMonthlyUyu: extraMonthlyUyu.value,
      consumption: vehicleCostConsumption(consumptionText.value),
      cover: cover.value,
    }),
    kmYear.value
  )
)
const cashItems = computed(() =>
  summary.value.items.filter(
    (item): item is VehicleCostItem & { annualUyu: number } => item.cash && !!item.annualUyu
  )
)
const hasDepreciation = computed(() =>
  summary.value.items.some(item => item.id === 'depreciacion' && item.annualUyu !== null)
)
const missingPatente = computed(() => summary.value.missing.includes('patente'))
const patente = computed(() => {
  const annual = summary.value.items.find(item => item.id === 'patente')?.annualUyu
  return annual ? patenteAmounts(annual) : null
})
const phrase = computed(
  () => VEHICLE_COST_PERIODS.find(option => option.value === period.value)?.phrase ?? 'por mes'
)

const format = (annualUyu: number): string =>
  vehicleCostFormat(vehicleCostAmount(annualUyu, period.value, kmYear.value), period.value)
const uyu = (value: number): string => `$ ${Math.round(value).toLocaleString('es-UY')}`
</script>

<style scoped>
.vehicle-costs__controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.vehicle-costs__chip--on {
  color: var(--cu-primary-ink);
  border-color: rgb(var(--v-theme-primary));
  font-weight: 700;
}
.vehicle-costs__cover {
  width: 100%;
  max-width: 480px;
}
.vehicle-costs__cover :deep(.v-btn) {
  flex: 1 1 0;
  min-width: 0;
  padding-inline: 8px;
  text-transform: none;
  letter-spacing: 0;
}
/* El reparto de lo que sale del bolsillo, en tonos de la misma tinta; el ámbar es sólo del seguro que se suma. */
.vehicle-costs__bar {
  display: flex;
  gap: 2px;
  height: 16px;
  border-radius: 4px;
  overflow: hidden;
}
.vehicle-costs__bar span {
  flex-basis: 0;
  min-width: 4px;
}
.vehicle-costs__swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 8px;
  border-radius: 4px;
}
.vehicle-costs__tone--energia {
  background: rgb(var(--v-theme-primary));
}
.vehicle-costs__tone--patente {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 70%, rgb(var(--v-theme-surface)));
}
.vehicle-costs__tone--mantenimiento {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 48%, rgb(var(--v-theme-surface)));
}
.vehicle-costs__tone--seguro {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 28%, rgb(var(--v-theme-surface)));
}
.vehicle-costs__tone--voluntario {
  background: rgb(var(--v-theme-secondary));
}
.vehicle-costs__tone--extra {
  background: rgba(var(--v-theme-on-surface), 0.3);
}
.vehicle-costs__table th {
  font-weight: 500;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}
.vehicle-costs__table td {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
</style>
