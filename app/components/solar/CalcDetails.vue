<!-- Debajo del resultado solar: qué pide UTE, qué tarifa conviene antes de gastar y qué cambia la
     cuenta si cambia un dato. -->
<template>
  <div class="solar-details">
    <section aria-labelledby="solar-ute">
      <h2 id="solar-ute" class="cu-block-title mb-3">Lo que mira UTE</h2>
      <ul class="cu-list-reset solar-checks">
        <li v-for="check in checks" :key="check.id" class="solar-check">
          <VIcon
            :icon="check.ok ? 'mdi-check-circle-outline' : 'mdi-alert-circle-outline'"
            :color="check.ok ? 'success' : 'warning'"
            size="22"
            aria-hidden="true"
          />
          <div>
            <strong>{{ check.title }}</strong>
            <p class="text-body-2 text-medium-emphasis mt-0 mb-0">{{ check.body }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section aria-labelledby="solar-tarifa">
      <h2 id="solar-tarifa" class="cu-block-title mb-1">Antes de gastar: la tarifa</h2>
      <p class="text-body-2 text-medium-emphasis mb-3 cu-measure">{{ switchText }}</p>
      <VTable density="compact" class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Tarifa</th>
            <th scope="col" class="text-right">Factura sin paneles</th>
            <th scope="col" class="text-right">Factura con paneles</th>
            <th scope="col" class="text-right">Se recuperan en</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in tariffs" :key="row.tariff">
            <td data-label="Tarifa">
              {{ uteTariff(row.tariff).shortName }}{{ row.isCurrent ? ' (la tuya)' : '' }}
            </td>
            <template v-if="row.ineligibleReason && !row.isCurrent">
              <td colspan="3" data-label="No disponible">{{ row.ineligibleReason }}</td>
            </template>
            <template v-else>
              <td data-label="Factura sin paneles" class="cu-num">
                {{ formatUYU(row.billWithout, 0) }}
              </td>
              <td data-label="Factura con paneles" class="cu-num">
                {{ formatUYU(row.billWith, 0) }}
              </td>
              <td data-label="Se recuperan en" class="cu-num">
                {{ solarYears(row.paybackYears, horizon) }}
              </td>
            </template>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 text-medium-emphasis mt-3 mb-0 cu-measure cu-links">
        Por mes, con IVA. Supone {{ solarNumber(inputs.puntaPct) }} % del consumo en la punta y
        {{ solarNumber(inputs.vallePct) }} % en el valle. Para comparar sólo tarifas está el
        <NuxtLink :to="localePath('/factura-de-ute-uruguay')"
          >comparador de la factura de UTE</NuxtLink
        >.
      </p>
    </section>

    <section aria-labelledby="solar-cambios">
      <h2 id="solar-cambios" class="cu-block-title mb-1">Qué pasa si algo cambia</h2>
      <p class="text-body-2 text-medium-emphasis mb-3 cu-measure">
        El mismo sistema, cambiando una sola cosa por vez.
      </p>
      <VTable density="compact" class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Si…</th>
            <th scope="col" class="text-right">Ahorro por mes</th>
            <th scope="col" class="text-right">Se recupera en</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in whatIfs" :key="row.id">
            <td data-label="Si…">{{ SOLAR_WHAT_IF_LABELS[row.id] }}</td>
            <td data-label="Ahorro por mes" class="cu-num">
              {{ formatUYU(row.monthlySaving, 0) }}
            </td>
            <td data-label="Se recupera en" class="cu-num">
              {{ solarYears(row.paybackYears, horizon) }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatUYU } from '~/utils/format'
import { uteTariff } from '~/utils/householdBills'
import type {
  SolarInputs,
  SolarObstacle,
  SolarPlan,
  SolarTariffRow,
  SolarTariffSwitch,
  SolarWhatIf,
} from '~/utils/solarCalculator'
import { SOLAR_WHAT_IF_LABELS, solarCheck, solarNumber, solarYears } from '~/utils/solarText'

const props = defineProps<{
  inputs: SolarInputs
  plan: SolarPlan
  obstacles: readonly SolarObstacle[]
  tariffs: readonly SolarTariffRow[]
  tariffSwitch: SolarTariffSwitch
  whatIfs: readonly SolarWhatIf[]
}>()

const localePath = useLocalePath()

const horizon = computed(() => props.inputs.assumptions.horizonYears)
const checks = computed(() => props.obstacles.map(o => solarCheck(o, props.inputs, props.plan)))

const switchText = computed(() => {
  const { tariff, monthlySaving, paybackYears } = props.tariffSwitch
  const current = uteTariff(props.inputs.tariff).shortName
  if (monthlySaving < 1) return `Con este consumo, la ${current} ya es la más barata.`
  return `Pasarte a la ${uteTariff(tariff).shortName} bajaría la factura unos ${formatUYU(monthlySaving, 0)} por mes sin comprar nada. Si contás sólo lo que los paneles suman por encima de eso, se recuperan en ${solarYears(paybackYears, horizon.value)}.`
})
</script>

<style scoped>
.solar-details {
  display: grid;
  gap: 32px;
}

.solar-checks {
  display: grid;
  gap: 16px;
}

.solar-check {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  gap: 12px;
}
</style>
