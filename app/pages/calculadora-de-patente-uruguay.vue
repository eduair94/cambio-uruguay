<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Autos usados', to: localePath(CARS_PATH) },
        { title: 'Calculadora de patente' },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <h1 class="text-h4 font-weight-bold mb-2">Calculadora de patente 2027: autos y motos</h1>
      <p class="text-body-1 mb-3">
        En 2027 los autos, camionetas y motos a nafta o gasoil ya empadronados pagan
        <strong>lo mismo que en 2026</strong>: el Congreso de Intendentes mantuvo los valores, sin
        ajustes. Poné el tipo de vehículo y su valor y te decimos la patente del año, cada una de
        las seis cuotas y cuánto ahorrás pagando contado, con la fórmula del Texto Ordenado del
        SUCIVE.
      </p>
      <VAlert type="info" variant="outlined" density="comfortable">
        La fórmula es pública; el valor sobre el que se aplica, no. El <strong>aforo</strong> de
        cada vehículo lo fija el SUCIVE y sólo se ve con la matrícula y el padrón. Si no lo sabés,
        lo estimamos con lo que se pide hoy por ese modelo, y el resultado es una estimación.
      </VAlert>
    </header>

    <VRow>
      <VCol cols="12" md="5">
        <form class="patente__form" @submit.prevent>
          <VSelect
            v-model="choiceId"
            :items="choiceItems"
            label="Tipo de vehículo"
            density="comfortable"
            variant="outlined"
            hide-details
            data-testid="patente-kind"
          />

          <VSelect
            v-if="isUsedElectric"
            v-model="electricRegistration"
            :items="electricRegistrationItems"
            label="Cuándo se empadronó el eléctrico"
            hint="No es el año del modelo."
            persistent-hint
            density="comfortable"
            variant="outlined"
            data-testid="patente-electric-registration"
          />

          <VBtnToggle
            v-if="canEstimate"
            v-model="mode"
            mandatory
            divided
            density="comfortable"
            variant="outlined"
            color="primary"
            class="patente__mode"
            aria-label="De dónde sale el valor"
          >
            <VBtn value="valor">Sé el valor</VBtn>
            <VBtn value="mercado" data-testid="patente-mode-market">Estimarlo</VBtn>
          </VBtnToggle>

          <template v-if="mode === 'valor' || !canEstimate">
            <div class="patente__value">
              <VTextField
                v-model="amountText"
                :label="amountLabel"
                :disabled="isUsedElectric && !electricRegistration"
                inputmode="decimal"
                density="comfortable"
                variant="outlined"
                hide-details="auto"
                :error-messages="
                  invalidAmount ? 'Usá un importe como 20000 o 20.000,00, sin símbolo.' : undefined
                "
                data-testid="patente-value"
              />
              <VSelect
                v-model="currency"
                :items="CURRENCY_ITEMS"
                label="Moneda"
                density="comfortable"
                variant="outlined"
                hide-details
                class="patente__currency"
              />
            </div>
          </template>
          <template v-else>
            <VAutocomplete
              v-model="marketBrand"
              :items="brandItems"
              :loading="brandsLoading"
              :label="brandsLoading ? 'Cargando marcas…' : 'Marca'"
              density="comfortable"
              variant="outlined"
              hide-details
              auto-select-first
            />
            <VAutocomplete
              v-model="marketModel"
              :items="modelItems"
              :disabled="!marketBrand || !modelItems.length"
              :loading="modelsLoading"
              :label="modelsLoading ? 'Cargando modelos…' : 'Modelo'"
              density="comfortable"
              variant="outlined"
              hide-details
              auto-select-first
            />
            <VSelect
              v-model="marketYear"
              :items="yearItems"
              :disabled="!yearItems.length"
              :loading="marketLoading"
              :label="marketLoading ? 'Cargando años…' : marketMissing ? 'Año (sin datos)' : 'Año'"
              density="comfortable"
              variant="outlined"
              hide-details
            />
            <!-- Un modelo con pocos avisos no tiene foto de mercado (`/api/cars/market/<modelo>`
                 contesta 404) y el campo Año quedaba deshabilitado sin decir por qué: en Clarity
                 (33ywfa/80nesz, 16/12) una persona elige Mitsubishi Triton y toca «Tipo de
                 vehículo» y «Elegí marca, modelo y año» con furor hasta pasarse a «Sé el valor». -->
            <VAlert
              v-if="marketMissing"
              type="info"
              variant="tonal"
              density="compact"
              data-testid="patente-no-market"
            >
              Hay muy pocos avisos de este modelo para estimar su valor. Elegí otro modelo o
              <VBtn
                variant="text"
                density="compact"
                color="primary"
                class="px-1 text-none"
                @click="mode = 'valor'"
              >
                poné el valor
              </VBtn>
            </VAlert>
          </template>

          <VTextField
            v-if="mode === 'valor' || !canEstimate"
            v-model="yearText"
            label="Año del modelo"
            inputmode="numeric"
            placeholder="Ej. 2018"
            density="comfortable"
            variant="outlined"
            :hint="rule.moto ? '' : 'Los modelos de 1991 o anteriores pagan un monto fijo.'"
            :persistent-hint="!rule.moto"
            :hide-details="rule.moto"
          />
          <VTextField
            v-if="rule.moto"
            v-model="ccText"
            label="Cilindrada (cc)"
            inputmode="numeric"
            placeholder="Ej. 650"
            density="comfortable"
            variant="outlined"
            hide-details
            data-testid="patente-cc"
          />
        </form>
      </VCol>

      <VCol cols="12" md="7">
        <section v-if="result" class="patente__panel" data-testid="patente-result">
          <p class="text-body-2 text-medium-emphasis mb-1">{{ resultLabel }}</p>
          <p class="text-h4 font-weight-bold mb-1" data-testid="patente-annual">
            {{ uyu(result.annualUyu) }}
            <span class="text-body-1 font-weight-regular">por año</span>
          </p>
          <p class="text-body-1 mb-4">{{ basisText }}</p>
          <p
            v-if="showSameModelFloorNote"
            class="text-body-2 mb-4"
            data-testid="patente-2026-floor"
          >
            Esta estimación no incluye el mínimo de patente del 0 km de la misma marca y modelo
            empadronado en 2026. La patente oficial puede ser mayor. Confirmala en la
            <a :href="PATENTE_CONSULTA_URL" v-bind="NEW_TAB">consulta del SUCIVE</a>.
          </p>

          <div class="patente__options">
            <div class="patente__option">
              <p class="text-caption text-medium-emphasis mb-1">Seis cuotas, pagadas en fecha</p>
              <p class="text-h6 font-weight-bold mb-0">
                {{ uyu(result.instalmentOnTimeUyu) }} <span class="text-body-2">cada una</span>
              </p>
              <p class="text-caption mt-3 mb-0">
                10 % menos que la cuota de {{ uyu(result.instalmentUyu) }}. En el año:
                {{ uyu(result.yearOnTimeUyu) }}.
              </p>
            </div>
            <div class="patente__option patente__option--main">
              <p class="text-caption text-medium-emphasis mb-1">Contado, con la primera cuota</p>
              <p class="text-h6 font-weight-bold mb-0">
                {{ uyu(result.yearUpfrontUyu) }} <span class="text-body-2">el año</span>
              </p>
              <p class="text-caption mt-3 mb-0">
                20 % menos. Ahorrás {{ uyu(result.upfrontSavingUyu) }} contra las cuotas en fecha.
              </p>
            </div>
          </div>

          <ul class="text-body-2 pl-5 mt-4 mb-0">
            <li v-if="estimated && declared" data-testid="patente-declared">
              <strong>Es lo que declaran los avisos:</strong> la mediana de
              {{ declared.adverts }} avisos de {{ estimatedLabel }}, que van de
              {{ uyu(declared.minUyu) }} a {{ uyu(declared.maxUyu) }} según la versión.
            </li>
            <li v-else-if="estimated" data-testid="patente-estimated">
              <strong>Es una estimación:</strong> usamos la mediana de lo que se pide hoy por
              {{ estimatedLabel }} ({{ usd(valueUsd) }}, {{ marketRow?.n }} avisos). El aforo
              oficial suele ser <strong>más alto</strong>: para 2027 quedó congelado en los valores
              de 2026, que se fijaron con precios de setiembre de 2025, y lo que se pide por los
              usados bajó desde entonces. En los {{ aforoGap.cases }} casos con valor imponible
              publicado que pudimos comparar, quedó entre {{ percent(aforoGap.low) }} y
              {{ percent(aforoGap.high) }} por encima de la mediana de hoy. Por eso el cálculo ya
              suma un {{ percent(CAR_PATENTE_DEFAULT_FACTOR - 1) }}, lo que los avisos que declaran
              su patente muestran de más en la mediana.
              <NuxtLink :to="aforoTo">Ver los casos</NuxtLink>.
            </li>
            <li v-if="exerciseNote">{{ exerciseNote }}</li>
            <li>
              El número exacto, con la matrícula y el padrón, sale de la
              <a :href="PATENTE_CONSULTA_URL" v-bind="NEW_TAB">consulta del SUCIVE</a>.
            </li>
          </ul>
        </section>

        <VAlert v-else-if="miss && miss !== 'sin-valor'" type="warning" variant="outlined">
          {{ PATENTE_MISS_TEXT[miss] }}
          <a :href="PATENTE_CONSULTA_URL" v-bind="NEW_TAB">Consultala en el SUCIVE</a>.
        </VAlert>

        <section v-else class="patente__panel">
          <p class="text-body-1 mb-0">
            {{
              mode === 'mercado' && canEstimate
                ? marketMissing
                  ? 'Ese modelo no tiene avisos suficientes: elegí otro o poné el valor del vehículo.'
                  : 'Elegí marca, modelo y año: usamos la mediana de los avisos de hoy como valor.'
                : 'Poné el valor del vehículo para ver la patente.'
            }}
          </p>
        </section>
      </VCol>
    </VRow>

    <section id="patente-2027" class="mt-10">
      <h2 class="text-h5 mb-3">Qué se resolvió para 2027</h2>
      <ul class="text-body-1 pl-5">
        <li>
          <strong>Vehículos a nafta o gasoil:</strong> si ya estaban empadronados, mantienen los
          valores de 2026 sin ajuste. Si vas a empadronar un 0 km en 2027, se aplica la regla de su
          categoría.
        </li>
        <li>
          <strong>Eléctricos 0 km empadronados en 2027:</strong> pagan 3%, 4% o 5% según el valor de
          mercado sin IVA. Para los límites donde difieren las fuentes oficiales, consultá el
          importe en SUCIVE.
        </li>
        <li><strong>Eléctricos usados:</strong> {{ SUCIVE_2027_USED_EV_TEXT }}</li>
        <li>
          El dólar de cálculo es <strong>$ 41,826 por US$ 1</strong>. {{ SUCIVE_2027_BONUS_TEXT }}
          {{ SUCIVE_2027_DUE_TEXT }}
        </li>
      </ul>
      <p class="text-body-2 mb-0">
        Fuente:
        <a :href="PATENTE_2027.sourceUrl" v-bind="NEW_TAB">{{ PATENTE_2027.source }}</a
        >, publicado el 9 de diciembre de 2026.
      </p>
    </section>

    <section class="mt-10">
      <h2 class="text-h5 mb-3">Cómo se calcula, paso a paso</h2>
      <StepList class="text-body-1">
        <StepListItem :n="1">
          Se parte del <strong>valor de mercado</strong> del vehículo. El SUCIVE usa su aforo, un
          promedio de valores de comercialización que el Congreso de Intendentes aprueba una vez por
          año para cada marca, modelo y año.
        </StepListItem>
        <StepListItem :n="2">
          Si el valor está en dólares, se pasa a pesos con el dólar que fija el propio texto
          ordenado —<strong>{{ uyuDecimals(PATENTE_2027.usdUyu) }}</strong
          >, el promedio interbancario de octubre de 2024 a setiembre de 2025—, no con el de hoy.
          {{ usd(EXAMPLE_USD) }} son {{ uyu(example.valueUyu) }}.
        </StepListItem>
        <StepListItem :n="3">
          Se aplica la alícuota. A un usado a nafta o gasoil,
          {{ percent(PATENTE_2026.usedRate) }} sobre ese valor <strong>entero</strong>:
          {{ uyu(example.result.annualUyu) }} por año. Para los eléctricos usados, usá la base que
          corresponde al empadronamiento.
        </StepListItem>
        <StepListItem :n="4">
          Se divide en seis cuotas bimestrales de {{ uyu(example.result.instalmentUyu) }}. Pagando
          cada una en fecha tiene 10 % de bonificación:
          {{ uyu(example.result.instalmentOnTimeUyu) }}.
        </StepListItem>
        <StepListItem :n="5">
          O se paga el año entero con la primera cuota, con 20 %:
          {{ uyu(example.result.yearUpfrontUyu) }}. Las dos bonificaciones no se suman, y el pago
          contado tiene que hacerse en un solo acto.
        </StepListItem>
      </StepList>
    </section>

    <section class="mt-10">
      <h2 class="text-h5 mb-3">Alícuotas de la patente</h2>
      <VTable class="cu-mobile-cards cu-roomy" density="comfortable">
        <thead>
          <tr>
            <th scope="col">Vehículo</th>
            <th scope="col" class="text-end">Alícuota</th>
            <th scope="col">Sobre qué</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rateRows" :key="row.label">
            <td data-label="">{{ row.label }}</td>
            <td data-label="Alícuota" class="text-end">{{ row.rate }}</td>
            <td data-label="Sobre qué" class="cu-cell-prose">{{ row.base }}</td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
        Piso: ningún modelo 1992 o posterior paga menos de
        {{ uyuDecimals(PATENTE_2026.floorUyu) }} por año. Los modelos de 1991 o anteriores pagan un
        monto fijo: {{ fixedBands }}.
      </p>
    </section>

    <section class="mt-10">
      <h2 class="text-h5 mb-3">Patente según el valor del auto</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Auto o camioneta usado a nafta o gasoil. Vale para 2026 y para 2027.
      </p>
      <VTable class="cu-mobile-cards" density="comfortable" data-testid="patente-value-table">
        <thead>
          <tr>
            <th scope="col">Valor de mercado</th>
            <th scope="col" class="text-end">Por año</th>
            <th scope="col" class="text-end">Cuota en fecha</th>
            <th scope="col" class="text-end">Contado</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in valueRows" :key="row.valueUsd">
            <td data-label="">{{ usd(row.valueUsd) }}</td>
            <td data-label="Por año" class="text-end">{{ uyu(row.annualUyu) }}</td>
            <td data-label="Cuota en fecha" class="text-end">
              {{ uyu(row.instalmentOnTimeUyu) }}
            </td>
            <td data-label="Contado" class="text-end">{{ uyu(row.yearUpfrontUyu) }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <section v-if="modelRows.length" class="mt-10">
      <h2 class="text-h5 mb-3">Patente estimada de los autos más publicados</h2>
      <p class="text-body-2 text-medium-emphasis mb-3">
        Con el precio mediano que se pide hoy por cada modelo en su año más común, más lo que el
        aforo suele quedar por encima. Es una estimación: en la página de cada modelo está la
        patente que declaran sus avisos, año por año.
      </p>
      <DataTableTools
        :tools="false"
        :headers="modelHeaders"
        :items="modelRows"
        data-testid="patente-model-table"
      >
        <template #item.name="{ item }">
          <NuxtLink :to="localePath(carMarketPath(item.slug))">{{ item.name }}</NuxtLink>
          <span class="text-caption text-medium-emphasis ml-1">{{ item.year }}</span>
        </template>
        <template #item.priceUsd="{ item }">{{ usd(item.priceUsd) }}</template>
        <template #item.annualUyu="{ item }">{{ uyu(item.annualUyu) }}</template>
        <template #item.instalmentOnTimeUyu="{ item }">
          {{ uyu(item.instalmentOnTimeUyu) }}
        </template>
        <template #item.yearUpfrontUyu="{ item }">{{ uyu(item.yearUpfrontUyu) }}</template>
      </DataTableTools>
      <p class="text-body-2 mt-3 mb-0">
        Para un auto en particular, con sus kilómetros y lo que cuesta tenerlo por mes:
        <NuxtLink :to="localePath(CAR_VALUATION_PATH)">tasador de autos usados</NuxtLink>.
      </p>
    </section>

    <section class="mt-10">
      <h2 class="text-h5 mb-3">Cuándo vence cada cuota</h2>
      <p class="text-body-1 mb-2">
        Como referencia, las seis cuotas bimestrales de 2026 vencieron en estas fechas:
        {{ dueDates }}.
      </p>
      <p class="text-body-2 text-medium-emphasis mb-0">
        {{ SUCIVE_2027_DUE_TEXT }} Qué pasa si no pagás, cómo consultar la deuda y por dónde se
        paga, en
        <NuxtLink :to="localePath('/multas-de-transito-y-patente-uruguay')"
          >multas de tránsito y patente</NuxtLink
        >.
      </p>
    </section>

    <section id="motos" class="mt-10">
      <h2 class="text-h5 mb-3">La patente de las motos</h2>
      <p class="text-body-1 mb-3">
        En 2027, las motos usadas mantienen el importe de 2026. Para las 0 km desde 500 cc rige el
        5% del valor de mercado sin IVA; hasta 499 cc la intendencia fija el monto inicial.
      </p>
      <p class="text-body-2 text-medium-emphasis mb-2">
        Como referencia, lo que fijó Montevideo para las motos de hasta 500 cc empadronadas 0 km
        desde 2024, con los valores de {{ PATENTE_MOTO_MONTEVIDEO.year }} (la norma los actualiza
        cada año por IPC más 5 %, y la tabla actualizada no está publicada):
      </p>
      <VTable class="cu-mobile-cards patente__moto-table" density="compact">
        <thead>
          <tr>
            <th scope="col">Cilindrada</th>
            <th scope="col" class="text-end">Por año ({{ PATENTE_MOTO_MONTEVIDEO.year }})</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in PATENTE_MOTO_MONTEVIDEO.rows" :key="row.cc">
            <td data-label="">{{ row.cc }}</td>
            <td :data-label="`Por año (${PATENTE_MOTO_MONTEVIDEO.year})`" class="text-end">
              {{ uyu(row.amount) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 mt-2 mb-0">
        Fuente:
        <a :href="PATENTE_MOTO_MONTEVIDEO.sourceUrl" target="_blank" rel="noopener noreferrer">{{
          PATENTE_MOTO_MONTEVIDEO.source
        }}</a
        >. ¿Cuánto vale la moto?
        <NuxtLink :to="localePath(MOTO_VALUATION_PATH)">Tasador de motos usadas</NuxtLink>.
      </p>
    </section>

    <FaqSection
      :items="[...PATENTE_CALCULATOR_FAQ]"
      heading="Preguntas frecuentes"
      :expanded="true"
      class="mt-10"
    />

    <section class="mt-10">
      <h2 class="text-h6 mb-2">Fuentes</h2>
      <ul class="text-body-2 pl-5 mb-0">
        <li v-for="source in SOURCES" :key="source.href">
          <a :href="source.href" v-bind="NEW_TAB">{{ source.label }}</a
          >{{ source.note }}
        </li>
        <li>
          Precios de los modelos: avisos vigentes del
          <NuxtLink :to="localePath(CARS_PATH)">directorio de autos usados</NuxtLink>.
        </li>
      </ul>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import { CAR_PATENTE_DEFAULT_FACTOR } from '~/utils/carOwnership'
import { PATENTE_2026 } from '~/utils/carAdvisorFigures'
import { CARS_PATH, carMarketPath } from '~/utils/cars'
import type { PublicCarMarketSnapshot } from '~/utils/carsPublic'
import type { CarReportResponse } from '~/utils/carsReport'
import { CAR_VALUATION_PATH, carValuationYears } from '~/utils/carsValuation'
import { MOTO_VALUATION_PATH } from '~/utils/motoValuation'
import {
  calculatePatente,
  parsePatenteAmount,
  type ElectricRegistrationPeriod,
  PATENTE_2027,
  PATENTE_CALCULATOR_FAQ,
  PATENTE_CALCULATOR_PATH,
  PATENTE_CHOICES,
  PATENTE_MISS_TEXT,
  PATENTE_MOTO_MONTEVIDEO,
  PATENTE_TABLE_VALUES_USD,
  patenteKindRule,
  patenteValueFromUsd,
} from '~/utils/patenteCalculator'
import {
  SUCIVE_2027_BONUS_TEXT,
  SUCIVE_2027_DUE_TEXT,
  SUCIVE_2027_USED_EV_TEXT,
} from '~/utils/sucive2027'
import { PATENTE_CONSULTA_URL, PATENTE_DUE_DATES } from '~/utils/trafficFines'
import { VALUATION_COMPARISON_PATH, valuationAforoGap } from '~/utils/valuationComparison'

interface CarFacet {
  slug: string
  name: string
  count: number
}
interface CarsFacetsResponse {
  facets: { brands: CarFacet[]; models: CarFacet[] }
}

const localePath = useLocalePath()
// En el teléfono ninguna tabla se desliza de costado: la de modelos es un VDataTable que apila cada
// fila con su rótulo, y las demás llevan `cu-mobile-cards`.
const END = 'end' as const
const modelHeaders = [
  { title: 'Modelo', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Precio típico', key: 'priceUsd', align: END },
  { title: 'Por año', key: 'annualUyu', align: END },
  { title: 'Cuota en fecha', key: 'instalmentOnTimeUyu', align: END },
  { title: 'Contado', key: 'yearUpfrontUyu', align: END },
]

/** Los enlaces a las fuentes oficiales abren en otra pestaña. */
const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' }
const SOURCES = [
  {
    href: PATENTE_2027.sourceUrl,
    label: PATENTE_2027.source,
    note: ', artículos 2.1 y 2.3 (vehículos), 8 (dólar) y 31 (bonificaciones).',
  },
  {
    href: 'https://www.gub.uy/congreso-intendentes/sites/congreso-intendentes/files/2026-12/CSS_R.155-26_%2816.11.26%29.pdf',
    label: 'Resolución CSS 155/26',
    note: ', antecedente para las franjas de los eléctricos 0 km.',
  },
]

/** El ejemplo del «paso a paso» y el valor con que abre la calculadora. */
const EXAMPLE_USD = 15_000
const CURRENCY_ITEMS = [
  { title: 'US$', value: 'USD' },
  { title: '$ (pesos)', value: 'UYU' },
]

const choiceId = ref(PATENTE_CHOICES[0]!.id)
const mode = ref<'valor' | 'mercado'>('valor')
const amountText = ref(String(EXAMPLE_USD))
const parsedAmount = computed(() => parsePatenteAmount(amountText.value))
const invalidAmount = computed(
  () => Boolean(amountText.value.trim()) && parsedAmount.value === null
)
const currency = ref<'USD' | 'UYU'>('USD')
const yearText = ref('')
const ccText = ref('')
const electricRegistration = ref<ElectricRegistrationPeriod | null>(null)
const electricRegistrationItems = [
  { title: 'En 2026', value: '2026' },
  { title: 'Hasta 2025 inclusive', value: 'hasta-2025' },
]
const marketBrand = ref('')
const marketModel = ref('')
const marketYear = ref<number | null>(null)

const choice = computed(
  () => PATENTE_CHOICES.find(item => item.id === choiceId.value) ?? PATENTE_CHOICES[0]!
)
const rule = computed(() => patenteKindRule(choice.value.kind))
const isUsedElectric = computed(() => choice.value.kind === 'electrico-usado')
const amountLabel = computed(() => {
  if (!isUsedElectric.value)
    return rule.value.zeroKm ? 'Precio de lista (con IVA)' : 'Valor de mercado (aforo)'
  if (electricRegistration.value === '2026') return 'Valor de compra como 0 km (sin IVA)'
  if (electricRegistration.value === 'hasta-2025') return 'Valor de mercado al 30/09/2025'
  return 'Base para calcular la patente'
})
watch(isUsedElectric, active => {
  amountText.value = ''
  if (active) electricRegistration.value = null
})
watch(electricRegistration, () => {
  if (isUsedElectric.value) amountText.value = ''
})
const choiceItems = PATENTE_CHOICES.map(item => ({ title: item.label, value: item.id }))
/** Sólo un usado tiene avisos de usados con que estimar su valor. */
const canEstimate = computed(() => choice.value.kind === 'auto-usado')

const digits = (value: string): number => Number(String(value).replace(/\D/g, '')) || 0

// Los datos del mercado se piden recién cuando la persona elige «Estimarlo»: la calculadora abre
// sin ningún pedido extra.
const { data: brandsData, status: brandsStatus } = await useLazyAsyncData(
  'patente-brands',
  () =>
    mode.value === 'mercado'
      ? $fetch<CarsFacetsResponse>('/api/cars', { query: { perPage: 1 } })
      : Promise.resolve(null),
  { watch: [mode] }
)
const { data: modelsData, status: modelsStatus } = await useLazyAsyncData(
  'patente-models',
  () =>
    marketBrand.value
      ? $fetch<CarsFacetsResponse>('/api/cars', { query: { brand: marketBrand.value, perPage: 1 } })
      : Promise.resolve(null),
  { watch: [marketBrand] }
)
const { data: marketData, status: marketStatus } = await useLazyAsyncData(
  'patente-market',
  () =>
    marketModel.value
      ? $fetch<{ market: PublicCarMarketSnapshot }>(`/api/cars/market/${marketModel.value}`).catch(
          () => null
        )
      : Promise.resolve(null),
  { watch: [marketModel] }
)
const { data: reportData } = await useAsyncData('car-report', () =>
  $fetch<CarReportResponse>('/api/car-report').catch(() => null)
)

// Mientras llega la lista siguiente, el campo lo dice (barra y rótulo) y no muestra la de la marca o
// el modelo anterior: en Clarity (sesión js1i84, 15/12) una persona tocaba el campo deshabilitado
// una y otra vez después de elegir la marca, sin nada que dijera que estaba cargando.
const brandsLoading = computed(() => brandsStatus.value === 'pending')
const modelsLoading = computed(() => modelsStatus.value === 'pending')
const marketLoading = computed(() => marketStatus.value === 'pending')

const brandItems = computed(() =>
  (brandsData.value?.facets.brands ?? []).map(item => ({
    title: `${item.name} (${item.count})`,
    value: item.slug,
  }))
)
const modelItems = computed(() =>
  (modelsLoading.value ? [] : (modelsData.value?.facets.models ?? [])).map(item => ({
    title: `${item.name} (${item.count})`,
    value: item.slug,
  }))
)
const market = computed(() => (marketLoading.value ? null : (marketData.value?.market ?? null)))
const yearItems = computed(() => (market.value ? carValuationYears(market.value) : []))
/** Modelo elegido y ya leído, pero sin ningún año con mediana: no hay con qué estimar. */
const marketMissing = computed(
  () => Boolean(marketModel.value) && !marketLoading.value && !yearItems.value.length
)
const marketRow = computed(
  () => market.value?.years.find(row => row.year === marketYear.value) ?? null
)
watch(marketBrand, () => {
  marketModel.value = ''
  marketYear.value = null
})
watch(marketModel, () => {
  marketYear.value = null
})

const estimated = computed(() => canEstimate.value && mode.value === 'mercado')
// Lo que le falta a una patente estimada con avisos, con los casos a la vista en la comparativa.
const aforoGap = valuationAforoGap()
const aforoTo = computed(() => ({
  path: localePath(VALUATION_COMPARISON_PATH),
  hash: '#patente',
}))
const estimatedLabel = computed(() =>
  market.value && marketYear.value
    ? `un ${market.value.brand} ${market.value.model} ${marketYear.value}`
    : ''
)
/** Lo que declaran los avisos de ese modelo y año (dos o más). */
const declared = computed(
  () => market.value?.patentes?.find(row => row.year === marketYear.value && !row.electric) ?? null
)
/** El valor en dólares cuando se conoce en dólares (para decirlo y para la franja de eléctricos). */
const valueUsd = computed(() => {
  if (estimated.value) return marketRow.value?.median ?? 0
  return currency.value === 'USD' ? (parsedAmount.value ?? 0) : 0
})
const valueUyu = computed(() => {
  if (estimated.value) {
    // Con avisos que declaran la patente, el valor es el que la explica: la fórmula al revés.
    if (declared.value) return declared.value.medianUyu / PATENTE_2026.usedRate
    return patenteValueFromUsd((marketRow.value?.median ?? 0) * CAR_PATENTE_DEFAULT_FACTOR)
  }
  const amount = parsedAmount.value ?? 0
  return currency.value === 'USD' ? patenteValueFromUsd(amount, choice.value.exercise) : amount
})
const modelYear = computed(() => {
  if (estimated.value) return marketYear.value
  const year = digits(yearText.value)
  return year >= 1900 && year <= new Date().getFullYear() + 1 ? year : null
})

const outcome = computed(() =>
  calculatePatente({
    kind: choice.value.kind,
    exercise: choice.value.exercise,
    valueUyu: valueUyu.value,
    modelYear: modelYear.value,
    electricRegistration: electricRegistration.value,
    displacement: rule.value.moto ? digits(ccText.value) || null : null,
  })
)
const result = computed(() => outcome.value.result)
const miss = computed(() => outcome.value.miss)

const uyu = (value: number): string => `$ ${Math.round(value).toLocaleString('es-UY')}`
const uyuDecimals = (value: number): string =>
  `$ ${value.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`
const usd = (value: number): string => `US$ ${Math.round(value).toLocaleString('es-UY')}`
const percent = (value: number): string =>
  `${(Math.round(value * 10_000) / 100).toLocaleString('es-UY')} %`

const showSameModelFloorNote = computed(
  () => rule.value.zeroKm && (!rule.value.moto || digits(ccText.value) > 500)
)
const resultLabel = computed(() => {
  if (rule.value.zeroKm) return 'Estimación de patente 2027'
  if (choice.value.kind === 'auto-usado') return 'Patente 2027 (la misma que en 2026)'
  return 'Patente 2027'
})
const basisText = computed(() => {
  const value = result.value
  if (!value) return ''
  if (value.basis === 'banda')
    return `Es el monto fijo de los modelos de ${modelYear.value}: no depende del valor del vehículo.`
  if (value.basis === 'piso')
    return `Es el piso del sistema: el ${percent(value.rate)} de ${uyu(value.taxableUyu)} da menos de ${uyuDecimals(value.floorUyu)}, y ningún modelo 1992 o posterior paga menos que eso.`
  return `Es el ${percent(value.rate)} de ${uyu(value.taxableUyu)}${value.withoutIva ? ', el valor sin IVA' : ''}.`
})
const exerciseNote = computed(() => {
  if (isUsedElectric.value)
    return 'Usá la base indicada según el empadronamiento, no el precio actual del usado.'
  if (choice.value.id === 'electrico-0km-2027')
    return 'La franja se decide con el valor de mercado sin IVA, convertido al dólar oficial del ejercicio.'
  return ''
})

const example = computed(() => {
  const exampleValue = patenteValueFromUsd(EXAMPLE_USD)
  return {
    valueUyu: exampleValue,
    result: calculatePatente({ kind: 'auto-usado', valueUyu: exampleValue, modelYear: null })
      .result!,
  }
})

const rateRows = computed(() => [
  {
    label: 'Auto o camioneta usado',
    rate: percent(PATENTE_2026.usedRate),
    base: 'Valor de mercado',
  },
  {
    label: 'Auto o camioneta 0 km',
    rate: percent(PATENTE_2026.newRate),
    base: 'Valor de mercado sin IVA',
  },
  {
    label: 'Eléctrico empadronado hasta 2025',
    rate: percent(PATENTE_2027.electricRegisteredThrough2025Rate),
    base: 'Valor de mercado al 30/09/2025',
  },
  {
    label: 'Eléctrico empadronado en 2026',
    rate: percent(PATENTE_2027.electricRegistered2026Rate),
    base: 'Valor de compra como 0 km sin IVA',
  },
  {
    label: 'Eléctrico 0 km empadronado en 2027',
    rate: `${percent(PATENTE_2027.electricNew.lowRate)}, ${percent(PATENTE_2027.electricNew.midRate)} o ${percent(PATENTE_2027.electricNew.highRate)}`,
    base: 'Valor sin IVA: menos de US$ 19.000; US$ 19.001 a 25.000; US$ 25.001 o más. Si el valor queda entre esos tramos, consultá SUCIVE.',
  },
  {
    label: 'Moto usada',
    rate: 'Sin nuevo cálculo',
    base: 'Importe de 2026',
  },
  {
    label: 'Moto 0 km desde 500 cc',
    rate: percent(PATENTE_2026.newRate),
    base: 'Valor de mercado sin IVA',
  },
  {
    label: 'Moto 0 km hasta 499 cc',
    rate: 'Sin alícuota',
    base: 'La fija la intendencia del primer empadronamiento',
  },
])

const fixedBands = PATENTE_2026.bands
  .map((band, index) => {
    const from = index === 0 ? null : PATENTE_2026.bands[index - 1]!.to + 1
    const years = from === null ? `hasta ${band.to}` : `${from} a ${band.to}`
    return `${years}, ${band.amount === 0 ? 'no pagan' : uyuDecimals(band.amount)}`
  })
  .join('; ')

const valueRows = computed(() =>
  PATENTE_TABLE_VALUES_USD.map(valueUsdRow => ({
    valueUsd: valueUsdRow,
    ...calculatePatente({
      kind: 'auto-usado',
      valueUyu: patenteValueFromUsd(valueUsdRow),
      modelYear: null,
    }).result!,
  }))
)

const modelRows = computed(() =>
  (reportData.value?.data.models ?? [])
    .slice(0, 20)
    .map(model => {
      const outcomeRow = calculatePatente({
        kind: 'auto-usado',
        valueUyu: patenteValueFromUsd(model.price.median * CAR_PATENTE_DEFAULT_FACTOR),
        modelYear: model.medianYear,
      }).result
      return outcomeRow
        ? {
            slug: model.marketSlug,
            name: `${model.brand} ${model.model}`,
            year: model.medianYear,
            priceUsd: model.price.median,
            ...outcomeRow,
          }
        : null
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
)

const dueDates = computed(() => {
  const list = [...PATENTE_DUE_DATES]
  return `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`
})

const canonical = `https://cambio-uruguay.com${PATENTE_CALCULATOR_PATH}`
const title = 'Calculadora de patente 2027: autos y motos'
const description =
  'Calculá la patente 2027 con la fórmula del SUCIVE: importe del año, cada cuota y el ahorro por pago contado. Sin el aforo, lo estimamos con el mercado.'

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  robots: 'index, follow',
})

useHead({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: title,
            description,
            url: canonical,
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Any',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'UYU' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Autos usados',
                item: `https://cambio-uruguay.com${CARS_PATH}`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Calculadora de patente',
                item: canonical,
              },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.patente__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.patente__mode {
  width: 100%;
}
.patente__mode .v-btn {
  flex: 1;
}
.patente__value {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 132px;
  gap: 12px;
}
.patente__panel {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 20px;
}
.patente__options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.patente__option {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 12px;
}
.patente__option--main {
  border-color: rgb(var(--v-theme-primary));
  border-width: 2px;
}
/* Sin `overflow-x`: en el teléfono las tablas se apilan, no se deslizan. */
.v-table :deep(td),
.v-table :deep(th) {
  font-variant-numeric: tabular-nums;
}
.patente__moto-table {
  max-width: 420px;
}
@media (max-width: 599px) {
  .patente__options {
    grid-template-columns: 1fr;
  }
}
</style>
