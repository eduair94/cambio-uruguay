<!-- Los datos de la calculadora solar. Arriba lo mínimo para tener una respuesta (consumo, tarifa y
     cómo se paga); el resto, plegado, con un valor de partida en cada campo. -->
<template>
  <div>
    <VBtnToggle
      v-model="form.consumptionBy"
      mandatory
      color="primary"
      class="cu-btn-grid mb-4"
      aria-label="Qué dato tenés de tu consumo"
    >
      <VBtn value="kwh">Sé los kWh</VBtn>
      <VBtn value="pesos">Sé cuánto pago</VBtn>
    </VBtnToggle>

    <VRow>
      <VCol cols="12" sm="6">
        <DecimalField
          v-if="form.consumptionBy === 'kwh'"
          :model-value="form.kwhMonthly"
          thousands
          label="Consumo de un mes promedio"
          suffix="kWh"
          :hint="hintFor('kwhMonthly', 'Está en la factura de UTE. Mejor el promedio del año.')"
          persistent-hint
          data-testid="solar-kwh"
          @update:model-value="setMonthlyAverage(form, $event)"
        />
        <DecimalField
          v-else
          v-model="form.billUyu"
          thousands
          label="Factura de UTE de un mes promedio"
          prefix="$"
          :hint="billHint"
          persistent-hint
          data-testid="solar-importe"
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VSelect
          v-model="form.tariff"
          :items="TARIFF_ITEMS"
          label="Tarifa residencial"
          :hint="hintFor('tariff', 'Si nunca pediste el cambio, tenés la Simple.')"
          persistent-hint
        />
      </VCol>
    </VRow>

    <h3 id="solar-pago" class="text-subtitle-2 mt-5 mb-2">Cómo lo pagarías</h3>
    <VBtnToggle
      v-model="form.withLoan"
      mandatory
      color="primary"
      class="cu-btn-grid"
      aria-labelledby="solar-pago"
    >
      <VBtn :value="false">Al contado</VBtn>
      <VBtn :value="true">En cuotas</VBtn>
    </VBtnToggle>

    <div v-if="form.withLoan" class="mt-4">
      <VRow>
        <VCol cols="12" sm="4">
          <VSelect
            :model-value="form.loan.currency"
            :items="CURRENCY_ITEMS"
            label="Moneda del préstamo"
            hide-details
            @update:model-value="setCurrency"
          />
        </VCol>
        <VCol cols="6" sm="4">
          <DecimalField v-model="form.loan.months" label="Cuotas" suffix="meses" hide-details />
        </VCol>
        <VCol cols="6" sm="4">
          <DecimalField
            v-model="form.loan.teaPct"
            label="Tasa anual (TEA)"
            suffix="%"
            hide-details
          />
        </VCol>
        <VCol cols="6" sm="4">
          <DecimalField
            v-model="form.loan.financedPct"
            label="Parte financiada"
            suffix="%"
            hide-details
          />
        </VCol>
        <VCol cols="6" sm="4">
          <DecimalField v-model="form.loan.feePct" label="Comisión" suffix="%" hide-details />
        </VCol>
        <VCol cols="12" sm="4">
          <VSwitch
            v-model="form.loan.ivaOnInterest"
            color="primary"
            density="comfortable"
            label="IVA sobre los intereses"
            hide-details
          />
        </VCol>
      </VRow>
      <p class="text-body-2 text-medium-emphasis cu-links mt-3 mb-0">
        La tasa de partida es la media de mercado que publica el
        <a :href="solarSourceUrl('bcu-tasas')" target="_blank" rel="noopener">BCU</a>
        para préstamos al consumo de más de un año. Itaú publica
        <a :href="solarSourceUrl('itau-solar')" target="_blank" rel="noopener">tasa cero</a>
        en dólares a 24 y 36 meses con un instalador asociado: preguntá la comisión y pedí también
        el precio al contado.
      </p>
    </div>

    <CollapsibleSection
      v-model:open="advancedOpen"
      class="mt-5"
      title="Afinar: tu casa y el presupuesto"
      icon="mdi-tune-variant"
    >
      <section aria-labelledby="solar-busco">
        <h3 id="solar-busco" class="text-subtitle-2 mb-2">Qué buscás</h3>
        <VBtnToggle
          v-model="form.goal"
          mandatory
          color="primary"
          class="cu-btn-grid"
          aria-labelledby="solar-busco"
          :disabled="form.panels !== null"
        >
          <VBtn v-for="goal in SOLAR_GOALS" :key="goal.id" :value="goal.id">{{ goal.label }}</VBtn>
        </VBtnToggle>
        <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
          {{
            form.panels === null
              ? goalHint
              : 'La cantidad de paneles la pusiste vos. Borrala para que la elija la cuenta.'
          }}
        </p>
      </section>

      <section class="mt-6" aria-labelledby="solar-casa">
        <h3 id="solar-casa" class="text-subtitle-2 mb-3">Tu casa</h3>
        <VRow>
          <VCol cols="12" sm="6">
            <DecimalField
              v-model="form.contractedKw"
              label="Potencia contratada"
              suffix="kW"
              :hint="hintFor('contractedKw', 'También está en la factura.')"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VSelect
              v-model="form.phase"
              :items="PHASE_ITEMS"
              label="Conexión"
              hint="Casi todas las casas son monofásicas."
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="4">
            <VSelect
              v-model="form.departmentId"
              :items="DEPARTMENT_ITEMS"
              label="Departamento"
              hide-details
            />
          </VCol>
          <VCol cols="6" sm="4">
            <VSelect
              v-model="form.orientation"
              :items="ORIENTATION_ITEMS"
              label="El techo mira al"
              hide-details
            />
          </VCol>
          <VCol cols="6" sm="4">
            <VSelect v-model="form.tiltDeg" :items="TILT_ITEMS" label="Inclinación" hide-details />
          </VCol>
        </VRow>
      </section>

      <section class="mt-6" aria-labelledby="solar-presupuesto">
        <h3 id="solar-presupuesto" class="text-subtitle-2 mb-1">El presupuesto que te pasaron</h3>
        <p class="text-body-2 text-medium-emphasis mb-3">
          Lo que dejes vacío lo calcula la herramienta.
        </p>
        <VRow>
          <VCol cols="6" sm="4">
            <DecimalField
              v-model="form.panels"
              label="Paneles"
              clearable
              hide-details
              data-testid="solar-paneles"
            />
          </VCol>
          <VCol cols="6" sm="4">
            <DecimalField v-model="form.panelWatts" label="Cada panel" suffix="W" hide-details />
          </VCol>
          <VCol cols="12" sm="4">
            <DecimalField
              v-model="form.inverterKw"
              label="Inversor"
              suffix="kW"
              clearable
              hide-details
            />
          </VCol>
          <VCol cols="12" sm="6">
            <DecimalField
              v-model="form.priceUsd"
              thousands
              label="Precio total"
              prefix="USD"
              clearable
              hide-details
              data-testid="solar-precio"
            />
          </VCol>
          <VCol cols="12" sm="6">
            <DecimalField
              v-model="form.annualGenerationKwh"
              thousands
              label="Generación prometida"
              suffix="kWh/año"
              clearable
              hide-details
            />
          </VCol>
        </VRow>
        <VSwitch
          v-model="form.priceIncludesIva"
          color="primary"
          density="comfortable"
          class="mt-2"
          label="El precio ya incluye IVA"
          hide-details
        />
      </section>

      <section class="mt-6" aria-labelledby="solar-uso">
        <h3 id="solar-uso" class="text-subtitle-2 mb-1">Cómo usás la luz</h3>
        <VSwitch
          v-model="form.shiftToMidday"
          color="primary"
          density="comfortable"
          label="Puedo pasar el calefón, el lavarropas o la bomba al mediodía"
          hide-details
        />
        <VRow class="mt-1">
          <VCol cols="12" sm="4">
            <DecimalField
              v-model="form.selfUsePct"
              label="Lo que usás en el momento"
              suffix="%"
              clearable
              hint="De lo que generan los paneles. Vacío, lo estimamos."
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="4">
            <DecimalField
              v-model="form.puntaPct"
              label="Consumo en la punta"
              suffix="%"
              :hint="hintFor('puntaPct', 'Cuatro horas entre las 17 y las 23, días hábiles.')"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="4">
            <DecimalField
              v-model="form.vallePct"
              label="Consumo en el valle"
              suffix="%"
              :hint="hintFor('vallePct', 'De 0 a 7. Sólo cuenta en la Triple.')"
              persistent-hint
            />
          </VCol>
        </VRow>
        <template v-if="form.consumptionBy === 'kwh'">
          <VSwitch
            v-model="byMonth"
            color="primary"
            density="comfortable"
            class="mt-2"
            label="Tengo el consumo de los 12 meses"
            hide-details
          />
          <div v-if="form.monthlyProfile" class="months-grid mt-3">
            <DecimalField
              v-for="(name, i) in SOLAR_MONTHS"
              :key="name"
              :model-value="form.monthlyProfile[i]"
              thousands
              :label="name"
              suffix="kWh"
              hide-details
              @update:model-value="setMonth(i, $event)"
            />
          </div>
          <p v-if="fromBill('monthlyProfile')" class="text-body-2 text-medium-emphasis mt-2 mb-0">
            Los meses salieron del gráfico de tu factura.
          </p>
        </template>
      </section>
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatNumber } from '~/utils/format'
import { UTE_TARIFFS } from '~/utils/householdBills'
import {
  MARKET_LOAN_TEA,
  ROOF_ORIENTATIONS,
  ROOF_TILTS,
  SOLAR_DEPARTMENTS,
  solarSourceUrl,
} from '~/utils/solarAssumptions'
import {
  setMonthlyAverage,
  type AppliedReading,
  type SolarForm,
  type SolarFormField,
} from '~/utils/solarForm'
import { SOLAR_MONTHS, SOLAR_GOALS } from '~/utils/solarText'

const form = defineModel<SolarForm>({ required: true })
const props = defineProps<{
  /** El consumo que usa la cuenta, para mostrarlo cuando se escribió el importe. */
  kwhMonthly: number
  /** Qué campos completó la factura leída. */
  reading: AppliedReading | null
}>()

const advancedOpen = ref(false)

const TARIFF_ITEMS = UTE_TARIFFS.map(t => ({ title: t.shortName, value: t.id }))
const CURRENCY_ITEMS = [
  { title: 'Unidades indexadas', value: 'UI' },
  { title: 'Dólares', value: 'USD' },
  { title: 'Pesos', value: 'UYU' },
]
const PHASE_ITEMS = [
  { title: 'Monofásica', value: 'mono' },
  { title: 'Trifásica', value: 'tri' },
]
const DEPARTMENT_ITEMS = SOLAR_DEPARTMENTS.map(d => ({ title: d.name, value: d.id }))
const ORIENTATION_ITEMS = ROOF_ORIENTATIONS.map(o => ({ title: o.label, value: o.id }))
const TILT_ITEMS = ROOF_TILTS.map(t => ({ title: t === 0 ? 'Plano' : `${t}°`, value: t }))

const goalHint = computed(() => SOLAR_GOALS.find(g => g.id === form.value.goal)?.hint ?? '')
const billHint = computed(() =>
  form.value.billUyu && props.kwhMonthly > 0
    ? `Son unos ${formatNumber(props.kwhMonthly, 0)} kWh. Sin deuda ni otros cargos.`
    : 'El total con IVA, sin deuda ni otros cargos.'
)

const fromBill = (field: SolarFormField) => props.reading?.fields.includes(field) ?? false
const hintFor = (field: SolarFormField, text: string) =>
  fromBill(field) ? 'De tu factura. Corregilo si no coincide.' : text

function setCurrency(currency: SolarForm['loan']['currency']) {
  form.value.loan.currency = currency
  form.value.loan.teaPct = MARKET_LOAN_TEA[currency]
}

const byMonth = computed({
  get: () => form.value.monthlyProfile !== null,
  set: on => {
    form.value.monthlyProfile = on ? SOLAR_MONTHS.map(() => form.value.kwhMonthly) : null
  },
})

function setMonth(index: number, kwh: number | null) {
  const profile = form.value.monthlyProfile
  if (!profile) return
  profile[index] = kwh
  form.value.kwhMonthly = Math.round(profile.reduce<number>((a, k) => a + (k ?? 0), 0) / 12)
}
</script>

<style scoped>
.months-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
}
</style>
