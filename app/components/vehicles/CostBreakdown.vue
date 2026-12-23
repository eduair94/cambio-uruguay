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
    <EngravedHead art="ficha-costos" class="mb-4">
      <h2 class="cu-block-title mb-2">
        {{ heading || `Cuánto cuesta ${vehicle === 'moto' ? 'tenerla' : 'tenerlo'}` }}
      </h2>
      <p class="text-body-2 text-medium-emphasis ma-0">
        Calculado sobre {{ priceLabel }} ({{ priceText }}). Cambiá los kilómetros por los tuyos.
      </p>
    </EngravedHead>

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
        :label="`Consumo (${economyLabel})`"
        inputmode="decimal"
        placeholder="Opcional: el de tu vehículo"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="vehicle-cost-consumption"
      />
      <VTextField
        v-model="extraText"
        :label="covers.length ? 'Cochera y otros ($ por mes)' : 'Seguro y cochera ($ por mes)'"
        inputmode="numeric"
        placeholder="Opcional"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="vehicle-cost-extra"
      />
    </div>

    <VehiclesCoverPicker
      v-if="covers.length"
      v-model:cover="cover"
      v-model:own="ownText"
      v-model:zone="zone"
      :options="covers"
      :zones="insurance?.zones"
      class="mb-4"
    />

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

    <VehiclesCostTable :items="summary.items" :format="format" />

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
      {{ vehicleInsuranceNote(covers, cover, ownInsuranceUyu) }}
      De dónde sale cada cifra, en
      <NuxtLink :to="localePath('/conviene-auto-moto-o-omnibus-uruguay')"
        >¿conviene auto, moto u ómnibus?</NuxtLink
      >.
    </p>
    <slot />
  </section>
</template>

<script setup lang="ts">
import { CAR_COST_DEFAULT, carOwnInsurance, carParseUyu } from '~/utils/carOwnership'
import {
  CAR_ECONOMY_UNIT_LABELS,
  formatEconomyNumber,
  type CarEconomyUnit,
} from '~/utils/carEconomyUnits'
import { patenteAmounts, PATENTE_CALCULATOR_PATH } from '~/utils/patenteCalculator'
import {
  VEHICLE_COST_PERIODS,
  vehicleCostAmount,
  vehicleCostConsumption,
  vehicleCostFormat,
  vehicleCostKm,
  vehicleCostSummary,
  vehicleInsuranceNote,
  type CarCostChoice,
  type VehicleCostItem,
  type VehicleCostOptions,
  type VehicleCostPeriod,
  type VehicleCover,
  type VehicleInsuranceChoices,
  type VehicleZone,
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
  /** Los seguros que se pueden sumar y las zonas (`carInsuranceChoices`); una moto no tiene ninguno medido. */
  insurance?: VehicleInsuranceChoices
  /** Con qué kilómetros y seguro venía mirando la persona en el directorio. */
  preference?: CarCostChoice
}>()
const localePath = useLocalePath()

/** La de la persona si ya la dijo; si no, la del aviso. */
const zone = ref<VehicleZone>(props.preference?.zone ?? props.insurance?.zone ?? null)
const costPreference = useCarCostPreference()
// Elegida acá, la zona sigue en la próxima ficha y en los paneles del directorio.
watch(zone, next => {
  costPreference.value = {
    ...(costPreference.value ?? { km: CAR_COST_DEFAULT.km, cover: CAR_COST_DEFAULT.cover }),
    zone: next,
  }
})
const covers = computed(() => props.insurance?.covers(zone.value) ?? [])
const cover = ref<VehicleCover>(
  props.preference && covers.value.some(item => item.value === props.preference?.cover)
    ? props.preference.cover
    : CAR_COST_DEFAULT.cover
)
const startKmYear = props.preference?.km ?? props.defaultKmYear
const startKmMonth = String(Math.round(startKmYear / 12))
const kmMonthText = ref(startKmMonth)
const extraText = ref('')
const ownText = ref(
  props.preference?.own?.annualUyu ? props.preference.own.annualUyu.toLocaleString('es-UY') : ''
)
// El consumo propio se guarda como lo escribió y en qué unidad: al cambiarla se muestra convertido, y
// al volver, el número original sin el redondeo de ida y vuelta.
const { unit: economyUnit } = useCarEconomyUnit()
const economyLabel = computed(
  () =>
    CAR_ECONOMY_UNIT_LABELS[props.energyUnit === 'kWh' ? 'electric' : 'fuel'][economyUnit.value]
      .long
)
const typedConsumption = ref<{ text: string; unit: CarEconomyUnit }>({
  text: '',
  unit: economyUnit.value,
})
const ownConsumption = computed(() =>
  vehicleCostConsumption(typedConsumption.value.text, typedConsumption.value.unit)
)
const consumptionText = computed({
  get: () =>
    typedConsumption.value.unit === economyUnit.value || ownConsumption.value === null
      ? typedConsumption.value.text
      : formatEconomyNumber(ownConsumption.value, economyUnit.value),
  set: text => {
    typedConsumption.value = { text: text ?? '', unit: economyUnit.value }
  },
})
const period = ref<VehicleCostPeriod>('mes')

/** Sin tocar el campo manda el total del año: 8.000 km son 667 por mes, y 667 × 12 ya no da 8.000. */
const kmYear = computed(() =>
  kmMonthText.value === startKmMonth
    ? startKmYear
    : vehicleCostKm((carParseUyu(kmMonthText.value) ?? 0) * 12, props.defaultKmYear)
)
const extraMonthlyUyu = computed(() => Math.min(carParseUyu(extraText.value) ?? 0, 500_000))
const ownInsuranceUyu = computed(() => carOwnInsurance(ownText.value).annualUyu)

const summary = computed(() =>
  vehicleCostSummary(
    props.build({
      kmYear: kmYear.value,
      extraMonthlyUyu: extraMonthlyUyu.value,
      consumption: ownConsumption.value,
      economyUnit: economyUnit.value,
      cover: cover.value,
      ownInsuranceUyu: ownInsuranceUyu.value,
      zone: zone.value,
    }),
    kmYear.value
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
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 12px;
}
.vehicle-costs__chip--on {
  color: var(--cu-primary-ink);
  border-color: rgb(var(--v-theme-primary));
  font-weight: 700;
}
</style>
