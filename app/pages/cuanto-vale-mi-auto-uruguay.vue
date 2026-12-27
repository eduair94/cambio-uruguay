<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Autos usados', to: localePath(CARS_PATH) },
        { title: '¿Cuánto vale mi auto?' },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <h1 class="cu-page-title mb-2">¿Cuánto vale mi auto usado en Uruguay?</h1>
      <p class="text-body-1 mb-3">
        Elegí marca, modelo, año y kilómetros, y te decimos cuánto están pidiendo
        <strong>hoy</strong> por autos como el tuyo, corregido por kilometraje. Sale de los avisos
        vigentes de Mercado Libre, Facebook Marketplace y ocho webs de automotoras y clasificados,
        que leemos todos los días.
      </p>
      <p class="text-body-1 mb-3">
        ¿Te lo están ofreciendo? Poné también <strong>el precio que te piden</strong> y te decimos
        si está caro contra los avisos iguales, qué más hay por esa plata y
        <strong>cuánto cuesta tenerlo</strong> por mes: nafta, patente, seguro obligatorio y
        mantenimiento.
      </p>
      <VAlert type="info" variant="outlined" density="comfortable">
        Es lo que se <strong>pide</strong>, no lo que se paga. Si vendés a una automotora que te lo
        toma, la oferta va a ser menor que estos números: ellos también lo tienen que vender. Debajo
        del resultado calculamos cuánto menor, renglón por renglón.
      </VAlert>
    </header>

    <VRow>
      <VCol cols="12" md="4">
        <form class="valuation-form" @submit.prevent="apply">
          <VSelect
            :model-value="draft.brand || null"
            :items="brandItems"
            label="Marca"
            density="comfortable"
            variant="outlined"
            hide-details
            @update:model-value="draft.brand = $event ?? ''"
          />
          <VSelect
            :model-value="draft.model || null"
            :items="modelItems"
            :disabled="!draft.brand || !modelItems.length"
            label="Modelo"
            density="comfortable"
            variant="outlined"
            hide-details
            @update:model-value="draft.model = $event ?? ''"
          />
          <VSelect
            v-model="draft.year"
            :items="yearItems"
            :disabled="!yearItems.length"
            label="Año"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VTextField
            v-model="draft.km"
            label="Kilómetros"
            inputmode="numeric"
            placeholder="Ej. 85000"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VSelect
            v-if="versionItems.length > 1"
            v-model="draft.version"
            :items="versionItems"
            label="Versión (opcional)"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VTextField
            v-model="draft.price"
            label="Precio que te piden (US$)"
            inputmode="numeric"
            placeholder="Ej. 11500"
            density="comfortable"
            variant="outlined"
            hint="Opcional. Si lo estás por comprar: te decimos si está caro."
            persistent-hint
            data-testid="valuation-price"
          />
          <VSelect
            v-model="draft.fuel"
            :items="fuelItems"
            label="Combustible (opcional)"
            density="comfortable"
            variant="outlined"
            clearable
            hide-details
          />
          <VBtn type="submit" color="primary" block :disabled="!draft.model || !draft.year">
            Calcular
          </VBtn>
        </form>
      </VCol>

      <VCol cols="12" md="8">
        <VAlert v-if="marketError" type="info" variant="outlined">
          No pudimos leer el mercado de ese modelo. Probá de nuevo en unos minutos.
        </VAlert>

        <template v-else-if="estimate">
          <section class="valuation-result">
            <p class="text-body-2 text-medium-emphasis mb-1">
              {{ market?.brand }} {{ market?.model }} {{ query.year }}
              <template v-if="query.km !== null"> · {{ formatCarKm(query.km) }}</template>
              <template v-if="estimate.basis === 'version'">
                · {{ estimate.row.trim }} {{ estimate.row.engine }}
                {{ estimate.row.transmission === 'automatica' ? 'automática' : 'manual' }}
              </template>
            </p>
            <p class="text-h4 font-weight-bold mb-1">
              {{ formatCarUsd(estimate.suggested.market) }}
            </p>
            <p class="text-body-1 mb-4">
              es lo que se pide hoy por un auto como el tuyo. La mitad de los avisos parecidos está
              entre <strong>{{ formatCarUsd(estimate.low) }}</strong> y
              <strong>{{ formatCarUsd(estimate.high) }}</strong
              >.
            </p>

            <div class="valuation-prices">
              <div class="valuation-price">
                <p class="text-caption text-medium-emphasis mb-1">Para vender rápido</p>
                <p class="text-h6 font-weight-bold mb-0">
                  {{ formatCarUsd(estimate.suggested.quick) }}
                </p>
                <p class="text-caption mb-0">Más barato que tres de cada cuatro avisos iguales.</p>
              </div>
              <div class="valuation-price valuation-price--main">
                <p class="text-caption text-medium-emphasis mb-1">Precio de mercado</p>
                <p class="text-h6 font-weight-bold mb-0">
                  {{ formatCarUsd(estimate.suggested.market) }}
                </p>
                <p class="text-caption mb-0">La mediana de los avisos iguales.</p>
              </div>
              <div class="valuation-price">
                <p class="text-caption text-medium-emphasis mb-1">Tope realista</p>
                <p class="text-h6 font-weight-bold mb-0">
                  {{ formatCarUsd(estimate.suggested.ceiling) }}
                </p>
                <p class="text-caption mb-0">Arriba de esto competís con los más caros.</p>
              </div>
            </div>

            <BulletList class="text-body-2 mt-4 mb-0">
              <li v-if="estimate.basis === 'years'" data-testid="valuation-neighbours">
                No hay cinco avisos de {{ query.year }}: sale de
                <strong>{{ estimate.row.n }} avisos de {{ neighbourYears }}</strong
                >, llevados a {{ query.year }} con lo que el mercado paga por cada año de diferencia
                ({{ carReportPercent(CAR_VALUATION_YEAR_STEP, 1) }}), con
                {{ formatCarKm(estimate.row.kmMedian) }} de mediana.
              </li>
              <li v-else>
                Sale de <strong>{{ estimate.row.n }} avisos</strong> de
                {{ estimate.row.sellers }} vendedores
                {{
                  estimate.basis === 'version'
                    ? 'de la misma versión, motor y caja'
                    : 'del mismo modelo y año, de todas las versiones'
                }}, con {{ formatCarKm(estimate.row.kmMedian) }} de mediana.
              </li>
              <li data-testid="valuation-margin">
                Margen medido: tasando cada aviso del directorio con todos los demás, este cálculo
                queda a <strong>{{ carReportPercent(measuredError, 0) }}</strong> de lo que el aviso
                pide (mediana){{
                  estimate.basis === 'years'
                    ? '; con el año propio es ' +
                      carReportPercent(CAR_VALUATION_MEASURED_ERROR.year, 0)
                    : ''
                }}. Tomá el número como un centro, no como un precio exacto.
              </li>
              <li v-if="query.km !== null && estimate.kmFactor !== 1">
                Tus kilómetros {{ estimate.kmFactor < 1 ? 'restan' : 'suman' }}
                {{ carReportPercent(Math.abs(1 - estimate.kmFactor), 1) }} contra esa mediana: en
                este mercado cada 10.000 km de diferencia pesan
                {{ carReportPercent(coefficients?.km.value ?? null, 1) }} en el precio del mismo
                modelo y año.
                <template v-if="estimate.kmCapped">
                  La corrección está topeada: tan lejos del kilometraje típico, el número es menos
                  confiable.
                </template>
              </li>
              <li v-if="estimate.basis === 'year' && automaticNote">{{ automaticNote }}</li>
              <li v-if="yearlyLoss !== null">
                Este modelo se pide unos {{ carReportPercent(modelDrop, 1) }} más barato por cada
                año de antigüedad: esperar un año a vender cuesta alrededor de
                {{ formatCarUsd(yearlyLoss) }}.
              </li>
              <li v-if="negotiationCut !== null">
                De los avisos que vimos cambiar de precio, la mayoría bajó, y el recorte mediano fue
                de
                {{ carReportPercent(negotiationCut, 1) }}. Contá con ese margen al publicar.
              </li>
            </BulletList>
            <p class="text-body-2 mt-4 mb-0">
              <NuxtLink :to="localePath(carMarketPath(query.model))">
                Ver los precios de {{ market?.brand }} {{ market?.model }} año por año
              </NuxtLink>
              ·
              <NuxtLink :to="localePath(CAR_SELL_PATH)">Guía para vender tu auto</NuxtLink>
            </p>
          </section>
        </template>

        <VAlert v-else-if="market && query.year" type="warning" variant="outlined">
          No hay {{ CAR_VALUATION_MIN_SAMPLE }} avisos de {{ market.brand }} {{ market.model }}
          {{ query.year }} ni sumando los de hasta tres años de distancia, y con menos que eso
          cualquier número sería una anécdota. Mirá
          <NuxtLink :to="localePath(carMarketPath(query.model))"
            >todos los años de este modelo</NuxtLink
          >.
        </VAlert>

        <section v-else class="valuation-empty">
          <p class="text-body-1 mb-2">
            Elegí el auto en el formulario. Si el año no junta avisos suficientes, lo calculamos con
            los años vecinos y te lo decimos: en la lista aparecen marcados.
          </p>
          <p v-if="deepestModels" class="text-body-2 text-medium-emphasis mb-0">
            Los modelos con más avisos hoy son {{ deepestModels }}: para esos el rango es más fino.
          </p>
        </section>

        <template v-if="appraisal">
          <CarsPriceInsight
            v-if="appraisal.insight && appraisal.priceFrom === 'pedido'"
            :insight="appraisal.insight"
            :car="appraisal.subject"
            :cohort="appraisal.cohort"
            offer
            class="valuation-panel mt-6"
          />
          <p
            v-else-if="appraisal.priceFrom === 'estimado'"
            class="text-body-2 text-medium-emphasis mt-4 mb-0"
            data-testid="valuation-price-prompt"
          >
            ¿Te lo están ofreciendo? Poné en el formulario el precio que te piden y te decimos si
            está caro, y qué otros autos hay por esa plata.
          </p>

          <VehiclesCostBreakdown
            v-if="appraisal.insight?.costs"
            :key="costKey"
            vehicle="auto"
            :build="buildCosts"
            :default-km-year="VEHICLE_COST_DEFAULT_KM.auto"
            :price-label="
              appraisal.priceFrom === 'pedido' ? 'el precio que te piden' : 'el precio de mercado'
            "
            :price-text="formatCarUsd(appraisal.subject.priceUsd)"
            :energy-unit="appraisal.insight.costs.fuel === 'electrico' ? 'kWh' : 'L'"
            :insurance="costInsurance"
            class="valuation-panel mt-6"
          />

          <CarsOwnershipInsight
            v-if="ownership"
            :insight="ownership"
            :car="appraisal.subject"
            class="valuation-panel mt-6"
          />

          <CarsDealerOffer
            id="automotora"
            :seller="{
              offer: appraisal.dealerOffer,
              askingUsd: query.priceUsd,
              model: `${appraisal.market.brand} ${appraisal.market.model}`,
            }"
            class="valuation-panel valuation-dealer mt-6"
          >
            <CarsSellRequestForm
              class="mt-6"
              :market-slug="appraisal.market.slug"
              :year="appraisal.subject.year"
              :km="query.km"
              :version="query.version"
              :expected-usd="query.priceUsd"
            />
          </CarsDealerOffer>

          <section v-if="appraisal.comparables.length" class="mt-8" data-testid="valuation-similar">
            <h2 class="cu-block-title mb-1">
              {{ appraisal.market.brand }} {{ appraisal.market.model }} parecidos a la venta
            </h2>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Los más cercanos en año y kilómetros, sin deuda ni choque declarados. Cada uno abre su
              ficha con su propio análisis de precio.
            </p>
            <div class="cu-listing-grid">
              <CarsListingCard v-for="item in appraisal.comparables" :key="item.key" :car="item" />
            </div>
            <p class="text-body-2 mt-3 mb-0">
              <NuxtLink :to="localePath(similarPath)">
                Ver todos los {{ appraisal.market.brand }} {{ appraisal.market.model }}
                {{ query.year }} del directorio
              </NuxtLink>
            </p>
          </section>
        </template>
      </VCol>
    </VRow>

    <section class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Cómo se calcula</h2>
      <BulletList class="text-body-1">
        <li>
          Se toman los avisos vigentes del <strong>mismo modelo y año</strong> —o de la misma
          versión, motor y caja, si la elegís y hay avisos suficientes— y se miran sus precios: la
          mediana es el precio de mercado, y el cuarto más barato y el más caro marcan el rango.
        </li>
        <li>
          Esos precios se corrigen por tus kilómetros con lo que el propio mercado dice que pesan:
          en autos del mismo modelo y año, cada 10.000 km de diferencia se piden
          {{ carReportPercent(coefficients?.km.value ?? null, 1) }} más baratos (mediana de
          {{ coefficients?.km.cohorts ?? 'varias' }} cohortes). La corrección nunca pasa del
          25&nbsp;%.
        </li>
        <li>
          Los precios sugeridos se redondean a como redondea el mercado: seis de cada diez avisos
          terminan en 900, 500 o 990.
        </li>
        <li>
          <ProseText class="mb-0"
            ><p>
              Si el año pedido tiene menos de {{ CAR_VALUATION_MIN_SAMPLE }} avisos, se suman los de
              los años vecinos: a uno, dos o hasta tres de distancia, lo primero que junte cinco.
            </p>
            <p>
              Cada uno se lleva al año pedido con lo que el mercado paga por un año de diferencia a
              igualdad de kilómetros ({{ carReportPercent(CAR_VALUATION_YEAR_STEP, 1) }}).
            </p>
            <p>
              Es menos fino y la página lo dice. Medido sobre los avisos del directorio, el cálculo
              queda a esta distancia de lo que el aviso pide:
            </p>
            <BulletList
              ><li>
                <strong>Con el año propio:</strong> a
                {{ carReportPercent(CAR_VALUATION_MEASURED_ERROR.year, 0) }}.
              </li>
              <li>
                <strong>Con un año de distancia:</strong> a
                {{ carReportPercent(CAR_VALUATION_MEASURED_ERROR[1], 0) }}.
              </li>
              <li>
                <strong>Con tres:</strong> a
                {{ carReportPercent(CAR_VALUATION_MEASURED_ERROR[3], 0) }}.
              </li></BulletList
            >
            <p>
              Más lejos que tres años no damos número: un precio inventado es peor que ninguno.
            </p></ProseText
          >
        </li>
        <li>
          Un mismo auto publicado en varias fuentes cuenta una vez, y quedan afuera los avisos con
          kilómetros de relleno (111.111), en pesos o de chocados declarados.
        </li>
        <li>
          <ProseText class="mb-0"
            ><p>
              <strong>Si ponés el precio que te piden</strong>, se lo compara con avisos que no
              declaran deuda ni choque: los de la misma versión y año, o los del mismo año, o los de
              un año de diferencia, lo primero que junte cinco.
            </p>
            <p>
              Es el mismo análisis que muestra la ficha de cada aviso del
              <NuxtLink :to="localePath(CARS_PATH)">directorio de autos usados</NuxtLink>: hasta
              5&nbsp;% es «en precio», y más de 15&nbsp;% es «muy por encima» o «muy por debajo».
            </p>
            <p>
              Si pusiste los kilómetros, el veredicto va contra el precio esperable para esos
              kilómetros y no contra la mediana pelada: un auto con muchos más km que sus pares no
              es una ganga por pedir menos.
            </p></ProseText
          >
        </li>
        <li>
          ¿Otro tasador te dio otro número?
          <NuxtLink :to="localePath(VALUATION_COMPARISON_PATH)"
            >Comparamos el nuestro con Usado Justo</NuxtLink
          >, con los mismos autos, y explicamos de dónde sale cada diferencia.
        </li>
        <li>
          <strong>Lo que cuesta tenerlo</strong> suma el combustible (con el consumo del modelo y el
          precio de ANCAP de hoy), la patente estimada con el Texto Ordenado del SUCIVE, el seguro
          obligatorio y el mantenimiento. La pérdida de valor va aparte: no sale del bolsillo todos
          los meses, pero es plata. El detalle de la patente, en la
          <NuxtLink :to="localePath(PATENTE_CALCULATOR_PATH)">calculadora de patente</NuxtLink>.
        </li>
      </BulletList>
      <p class="text-body-2 mb-0">
        ¿Es una moto?
        <NuxtLink :to="localePath(MOTO_VALUATION_PATH)">Tasador de motos usadas</NuxtLink>.
      </p>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import {
  carAppraisalQueryParams,
  normalizeCarAppraisalQuery,
  type CarAppraisalResponse,
} from '~/utils/carAppraisal'
import type { PublicCarMarketSnapshot } from '~/utils/carsPublic'
import {
  CAR_FUEL_LABELS,
  CAR_FUELS,
  CARS_PATH,
  carMarketPath,
  formatCarKm,
  formatCarUsd,
} from '~/utils/cars'
import { carReportPercent, type CarReportResponse } from '~/utils/carsReport'
import {
  CAR_SELL_PATH,
  CAR_VALUATION_MEASURED_ERROR,
  CAR_VALUATION_MIN_SAMPLE,
  CAR_VALUATION_PATH,
  CAR_VALUATION_YEAR_STEP,
  carValuationMeasuredError,
  carValuationRowKey,
  carValuationVersions,
  carValuationYearlyLoss,
  carValuationYearOptions,
  estimateCarValue,
} from '~/utils/carsValuation'
import { MOTO_VALUATION_PATH } from '~/utils/motoValuation'
import { PATENTE_CALCULATOR_PATH } from '~/utils/patenteCalculator'
import { VALUATION_COMPARISON_PATH } from '~/utils/valuationComparison'
import {
  carCostItems,
  carInsuranceChoices,
  VEHICLE_COST_DEFAULT_KM,
  type VehicleCostOptions,
} from '~/utils/vehicleCosts'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

interface CarFacet {
  slug: string
  name: string
  count: number
}
interface CarsFacetsResponse {
  facets: { brands: CarFacet[]; models: CarFacet[] }
}

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

// La elección vive en la URL: un resultado se comparte y se abre ya calculado desde el servidor.
// La misma función valida del lado del endpoint: lo que la página acepta, el análisis lo recibe.
const query = computed(() => normalizeCarAppraisalQuery(route.query))

const { data: brandsData } = await useAsyncData('valuation-brands', () =>
  $fetch<CarsFacetsResponse>('/api/cars', { query: { perPage: 1 } })
)
const { data: reportData } = await useAsyncData('car-report', () =>
  $fetch<CarReportResponse>('/api/car-report')
)

const draft = reactive({
  brand: query.value.brand,
  model: query.value.model,
  year: query.value.year,
  km: query.value.km === null ? '' : String(query.value.km),
  version: query.value.version,
  price: query.value.priceUsd === null ? '' : String(query.value.priceUsd),
  fuel: query.value.fuel,
})

const { data: modelsData } = await useAsyncData(
  'valuation-models',
  () =>
    draft.brand
      ? $fetch<CarsFacetsResponse>('/api/cars', { query: { brand: draft.brand, perPage: 1 } })
      : Promise.resolve(null),
  { watch: [() => draft.brand] }
)
const { data: marketData, error: marketError } = await useAsyncData(
  'valuation-market',
  () =>
    draft.model
      ? $fetch<{ market: PublicCarMarketSnapshot }>(`/api/cars/market/${draft.model}`)
      : Promise.resolve(null),
  { watch: [() => draft.model] }
)

// El análisis del auto pedido: el mismo de la ficha de un aviso, sobre un aviso armado con lo que
// se escribió. Si falla o no hay con qué (ni precio ni cohorte), la página sigue con el rango.
const { data: appraisal } = await useAsyncData(
  'valuation-appraisal',
  () =>
    query.value.model && query.value.year
      ? $fetch<CarAppraisalResponse>('/api/cars/tasar', {
          query: carAppraisalQueryParams(query.value),
        }).catch(() => null)
      : Promise.resolve(null),
  { watch: [() => route.fullPath] }
)

const market = computed(() => marketData.value?.market ?? null)
const coefficients = computed(() => reportData.value?.data.valuation ?? null)

const brandItems = computed(() =>
  (brandsData.value?.facets.brands ?? []).map(brand => ({
    title: `${brand.name} (${brand.count})`,
    value: brand.slug,
  }))
)
const modelItems = computed(() =>
  (modelsData.value?.facets.models ?? []).map(model => ({
    title: `${model.name} (${model.count})`,
    value: model.slug,
  }))
)
// Los años con muestra propia y, marcados, los que se calculan con los vecinos.
const yearItems = computed(() =>
  market.value
    ? carValuationYearOptions(market.value).map(option => ({
        title: option.direct ? String(option.year) : `${option.year} · por años vecinos`,
        value: option.year,
      }))
    : []
)
const fuelItems = CAR_FUELS.map(fuel => ({ title: CAR_FUEL_LABELS[fuel], value: fuel }))
const versionItems = computed(() => {
  if (!market.value || !draft.year) return []
  const versions = carValuationVersions(market.value, draft.year).map(row => ({
    title: [
      row.trim,
      row.engine,
      row.transmission === 'automatica' ? 'automática' : 'manual',
      `(${row.n})`,
    ]
      .filter(Boolean)
      .join(' '),
    value: carValuationRowKey(row),
  }))
  return versions.length ? [{ title: 'Todas las versiones', value: '' }, ...versions] : []
})

// Cambiar de marca invalida el modelo, y cambiar de modelo invalida el año y la versión.
watch(
  () => draft.brand,
  (next, previous) => {
    if (previous !== undefined && next !== previous) {
      draft.model = ''
      draft.year = null
      draft.version = ''
    }
  }
)
watch(
  () => draft.model,
  (next, previous) => {
    if (previous !== undefined && next !== previous) {
      draft.year = null
      draft.version = ''
    }
  }
)

const estimate = computed(() => {
  if (!market.value || !query.value.year || query.value.model !== market.value.slug) return null
  return estimateCarValue(market.value, coefficients.value, {
    year: query.value.year,
    km: query.value.km,
    rowKey: query.value.version || null,
  })
})

const measuredError = computed(() =>
  estimate.value ? carValuationMeasuredError(estimate.value) : null
)
const neighbourYears = computed(() => {
  const value = estimate.value
  if (!value) return ''
  return value.yearFrom === value.yearTo
    ? String(value.yearFrom)
    : `${value.yearFrom} a ${value.yearTo}`
})

const modelDrop = computed(
  () =>
    reportData.value?.data.models.find(model => model.marketSlug === query.value.model)
      ?.annualDrop ?? null
)
const yearlyLoss = computed(() =>
  estimate.value ? carValuationYearlyLoss(estimate.value.suggested.market, modelDrop.value) : null
)
const negotiationCut = computed(() => reportData.value?.data.negotiation.medianCut ?? null)
const automaticNote = computed(() => {
  const premium = coefficients.value?.automatic.value ?? null
  if (premium === null) return ''
  return `El rango mezcla cajas. En el mismo modelo, año y versión, la automática se pide ${carReportPercent(premium, 1)} más que la manual: si el tuyo es automático, estás en la mitad de arriba.`
})

// Los costos se rearman en el navegador cuando la persona mueve sus kilómetros: no vuelve al
// servidor. La `key` reinicia el bloque cuando cambia el auto, no cuando cambian los km.
const buildCosts = (options: VehicleCostOptions) =>
  appraisal.value?.insight?.costs ? carCostItems(appraisal.value.insight.costs, options) : []
const costInsurance = computed(() =>
  appraisal.value?.insight?.costs ? carInsuranceChoices(appraisal.value.insight.costs) : undefined
)
const costKey = computed(() =>
  appraisal.value
    ? [
        appraisal.value.market.slug,
        appraisal.value.subject.year,
        appraisal.value.subject.priceUsd,
      ].join('|')
    : ''
)
// «Lo que el precio no dice» sin su tabla de costos, que acá es el bloque de arriba.
const ownership = computed(() => {
  const insight = appraisal.value?.insight
  if (!insight) return null
  const rest = { ...insight, costs: null }
  return rest.depreciation || rest.parts || rest.safety.ncap.length || rest.negotiation
    ? rest
    : null
})
const similarPath = computed(() => ({
  path: CARS_PATH,
  query: {
    model: query.value.model,
    ...(query.value.year
      ? { yearMin: String(query.value.year), yearMax: String(query.value.year) }
      : {}),
  },
}))

// Sale del informe, no de un texto fijo: los modelos con más oferta cambian.
const deepestModels = computed(() => {
  const names = (reportData.value?.data.models ?? [])
    .slice(0, 5)
    .map(model => `${model.brand} ${model.model}`)
  return names.length ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : ''
})

function apply() {
  // Pasa por la misma validación que la lectura de la URL: un precio fuera de rango no viaja.
  router.replace({
    query: carAppraisalQueryParams(
      normalizeCarAppraisalQuery({
        marca: draft.brand,
        modelo: draft.model,
        anio: draft.year ? String(draft.year) : '',
        km: draft.km,
        version: draft.version,
        precio: draft.price,
        combustible: draft.fuel ?? '',
      })
    ),
  })
}

const canonical = `https://cambio-uruguay.com${CAR_VALUATION_PATH}`
const title = '¿Cuánto vale mi auto usado en Uruguay?'
const description =
  'Tasá un auto usado con los avisos de hoy: cuánto se pide por modelo, año y km, si el precio que te piden está caro y cuánto cuesta tenerlo por mes.'

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  robots: () => (Object.keys(route.query).length ? 'noindex, follow' : ROBOTS_INDEXABLE),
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
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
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
              { '@type': 'ListItem', position: 2, name: '¿Cuánto vale mi auto?', item: canonical },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.valuation-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
@media (min-width: 960px) {
  .valuation-form {
    position: sticky;
    top: 80px;
  }
}
.valuation-result,
.valuation-empty {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 20px;
}
.valuation-dealer {
  scroll-margin-top: 80px;
}
.valuation-panel {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 20px;
}
.valuation-prices {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.valuation-price {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 12px;
}
.valuation-price--main {
  border-color: rgb(var(--v-theme-primary));
  border-width: 2px;
}
@media (max-width: 599px) {
  .valuation-prices {
    grid-template-columns: 1fr;
  }
}
</style>
