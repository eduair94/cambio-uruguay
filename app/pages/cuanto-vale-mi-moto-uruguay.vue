<template>
  <VContainer class="py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Motos usadas', to: localePath(MOTOS_PATH) },
        { title: '¿Cuánto vale mi moto?' },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <h1 class="cu-page-title mb-2">¿Cuánto vale mi moto usada en Uruguay?</h1>
      <p class="text-body-1 mb-3">
        Elegí marca, modelo, año y kilómetros, y te decimos cuánto están pidiendo
        <strong>hoy</strong> por motos como la tuya. Si te la están ofreciendo, poné también
        <strong>el precio que te piden</strong>: te decimos si está cara y
        <strong>cuánto cuesta tenerla</strong> por mes. Sale de los
        {{ options?.listings ? grouped(options.listings) : '' }} avisos vigentes del
        <NuxtLink :to="localePath(MOTOS_PATH)">directorio de motos usadas</NuxtLink>, que leemos
        todos los días.
      </p>
      <VAlert type="info" variant="outlined" density="comfortable">
        Es lo que se <strong>pide</strong>, no lo que se paga, y de motos hay muchos menos avisos
        que de autos: cuando no alcanzan los de tu modelo comparamos con motos de la misma marca y
        cilindrada, y lo decimos. Si no alcanza ni eso, no damos número.
      </VAlert>
    </header>

    <VRow>
      <VCol cols="12" md="4">
        <form class="moto-val__form" @submit.prevent="apply">
          <VAutocomplete
            v-model="draft.brand"
            :items="brandItems"
            label="Marca"
            density="comfortable"
            variant="outlined"
            hide-details
            auto-select-first
            data-testid="moto-val-brand"
          />
          <VAutocomplete
            v-model="draft.model"
            :items="modelItems"
            :disabled="!draft.brand"
            label="Modelo"
            density="comfortable"
            variant="outlined"
            hint="Si no está en la lista, dejá «Otro modelo» y poné la cilindrada."
            persistent-hint
            auto-select-first
            data-testid="moto-val-model"
          />
          <VTextField
            v-model="draft.cc"
            label="Cilindrada (cc)"
            inputmode="numeric"
            placeholder="Ej. 125"
            density="comfortable"
            variant="outlined"
            hide-details
            data-testid="moto-val-cc"
          />
          <VTextField
            v-model="draft.year"
            label="Año"
            inputmode="numeric"
            placeholder="Ej. 2019"
            density="comfortable"
            variant="outlined"
            hide-details
            data-testid="moto-val-year"
          />
          <VTextField
            v-model="draft.km"
            label="Kilómetros"
            inputmode="numeric"
            placeholder="Ej. 25000"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VTextField
            v-model="draft.price"
            label="Precio que te piden"
            inputmode="numeric"
            placeholder="Ej. 1500"
            density="comfortable"
            variant="outlined"
            :hint="pesosHint"
            persistent-hint
            data-testid="moto-val-price"
          />
          <VBtn type="submit" color="primary" block :disabled="!draft.brand || !draftYearOk">
            Tasar
          </VBtn>
        </form>
      </VCol>

      <VCol cols="12" md="8">
        <VAlert v-if="optionsError" type="info" variant="outlined">
          No pudimos leer el catálogo de motos. Probá de nuevo en unos minutos.
        </VAlert>

        <template v-else-if="appraisal && estimate">
          <section class="moto-val__panel" data-testid="moto-val-result">
            <p class="text-body-2 text-medium-emphasis mb-1">{{ subjectLabel }}</p>
            <p class="text-h4 font-weight-bold mb-1">{{ motoUsd(estimate.mid) }}</p>
            <p class="text-body-1 mb-2">
              es lo que se pide hoy por una moto como ésa<template v-if="pesos(estimate.mid)">
                (unos {{ pesos(estimate.mid) }})</template
              >. La mitad de los avisos comparables está entre
              <strong>{{ motoUsd(estimate.low) }}</strong> y
              <strong>{{ motoUsd(estimate.high) }}</strong
              >.
            </p>

            <VehiclesMarketStrip
              :prices="estimate.prices"
              :low="estimate.low"
              :mid="estimate.mid"
              :high="estimate.high"
              :asking="appraisal.request.priceUsd"
              :format="motoUsd"
            />

            <template v-if="appraisal.position && appraisal.request.priceUsd">
              <div class="moto-val__verdict mt-4 mb-2">
                <span
                  :class="['moto-val__badge', `moto-val__badge--${appraisal.position.verdict}`]"
                >
                  {{ MOTO_VALUATION_VERDICT_LABELS[appraisal.position.verdict] }}
                </span>
              </div>
              <p class="text-body-1 mb-2" data-testid="moto-val-verdict">
                Te piden <strong>{{ motoUsd(appraisal.request.priceUsd) }}</strong
                >, {{ gapText(appraisal.position.gap) }} la mediana de los comparables, y es
                <strong>{{ cheaperText }}</strong
                >.{{ rangeNote }}
              </p>
              <VAlert
                v-if="appraisal.position.verdict === 'muy-bajo'"
                type="warning"
                variant="outlined"
                density="compact"
                class="mb-2"
              >
                Un precio tan por debajo del resto suele tener un motivo: papeles, patente impaga
                (va con la moto, no con la persona), mecánica o que el número publicado sea una
                entrega. Preguntá antes de entusiasmarte.
              </VAlert>
            </template>
            <p v-else class="text-body-2 text-medium-emphasis mt-3 mb-2">
              ¿Te la están ofreciendo? Poné en el formulario el precio que te piden y te decimos si
              está cara.
            </p>

            <div class="moto-val__prices mt-4">
              <div class="moto-val__price">
                <p class="text-caption text-medium-emphasis mb-1">Para vender rápido</p>
                <p class="text-h6 font-weight-bold mb-0">{{ motoUsd(estimate.low) }}</p>
                <p class="text-caption mb-0">Más barata que tres de cada cuatro comparables.</p>
              </div>
              <div class="moto-val__price moto-val__price--main">
                <p class="text-caption text-medium-emphasis mb-1">Precio de mercado</p>
                <p class="text-h6 font-weight-bold mb-0">{{ motoUsd(estimate.mid) }}</p>
                <p class="text-caption mb-0">La mediana de los comparables.</p>
              </div>
              <div class="moto-val__price">
                <p class="text-caption text-medium-emphasis mb-1">Tope realista</p>
                <p class="text-h6 font-weight-bold mb-0">{{ motoUsd(estimate.high) }}</p>
                <p class="text-caption mb-0">Arriba de esto competís con las más caras.</p>
              </div>
            </div>

            <BulletList class="text-body-2 mt-4 mb-0">
              <li data-testid="moto-val-basis">{{ basisText }}</li>
              <li>
                Cada aviso se llevó a tu año{{ estimate.kmAdjusted ? ' y a tus kilómetros' : '' }}
                con lo que el propio catálogo dice que pesan: un año más de antigüedad se pide
                {{ percent(appraisal.coefficients.annualDrop) }} menos y cada 10.000 km,
                {{ percent(appraisal.coefficients.perTenThousandKm) }} menos.
                <template v-if="!estimate.kmAdjusted && appraisal.request.km !== null">
                  Los kilómetros que pusiste son muy pocos para su año (o parecen de relleno), así
                  que no los usamos.
                </template>
              </li>
              <li v-if="accuracyText">{{ accuracyText }}</li>
            </BulletList>
          </section>

          <VehiclesCostBreakdown
            v-if="costsReady"
            :key="costKey"
            vehicle="moto"
            :build="buildCosts"
            :default-km-year="VEHICLE_COST_DEFAULT_KM.moto"
            :price-label="
              appraisal.request.priceUsd ? 'el precio que te piden' : 'el precio de mercado'
            "
            :price-text="motoUsd(costPriceUsd)"
            :energy-unit="appraisal.request.electric ? 'kWh' : 'L'"
            class="moto-val__panel mt-6"
          />

          <section class="mt-8" data-testid="moto-val-similar">
            <h2 class="cu-block-title mb-1">Los avisos más parecidos</h2>
            <p class="text-body-2 text-medium-emphasis mb-3">
              Sin deuda, choque ni problemas de papeles declarados. Al lado de cada precio, lo que
              equivale con tu año y tus kilómetros.
            </p>
            <ul class="moto-val__list cu-list-reset">
              <li v-for="item in estimate.comparables" :key="item.row.key">
                <NuxtLink :to="localePath(motoAvisoPath(item.row.key))" class="moto-val__row">
                  <img
                    v-if="item.row.picture"
                    :src="item.row.picture"
                    alt=""
                    width="88"
                    height="66"
                    loading="lazy"
                    decoding="async"
                    class="moto-val__thumb"
                  />
                  <span v-else class="moto-val__thumb moto-val__thumb--empty" aria-hidden="true" />
                  <span class="moto-val__row-main">
                    <strong>{{ item.row.brand }} {{ item.row.model }}</strong>
                    <span class="d-block text-caption text-medium-emphasis">
                      {{ rowFacts(item.row) }}
                    </span>
                  </span>
                  <span class="moto-val__row-price cu-num">
                    <strong>{{ motoMoney(item.row.price, item.row.currency) }}</strong>
                    <span class="d-block text-caption text-medium-emphasis">
                      ≈ {{ motoUsd(item.adjustedUsd) }} como la tuya
                    </span>
                  </span>
                </NuxtLink>
              </li>
            </ul>
            <p class="text-body-2 mt-3 mb-0">
              <NuxtLink :to="localePath(directoryPath)">{{ directoryLabel }}</NuxtLink>
            </p>
          </section>
        </template>

        <VAlert v-else-if="appraisal" type="warning" variant="outlined" data-testid="moto-val-miss">
          {{ missText }}
          <NuxtLink :to="localePath(directoryPath)">{{ directoryLabel }}</NuxtLink
          >.
        </VAlert>

        <VAlert v-else-if="query.brand && query.year" type="info" variant="outlined">
          No pudimos tasar esa moto ahora. Probá de nuevo en unos minutos.
        </VAlert>

        <section v-else class="moto-val__panel">
          <p class="text-body-1 mb-2">
            Elegí la moto en el formulario. Con la marca, la cilindrada y el año alcanza; el modelo
            y los kilómetros afinan el número.
          </p>
          <p v-if="deepestModels" class="text-body-2 text-medium-emphasis mb-0">
            Los modelos con más avisos hoy son {{ deepestModels }}: para esos el rango es más fino.
          </p>
        </section>
      </VCol>
    </VRow>

    <section class="cu-gap-above">
      <h2 class="cu-section-title mb-3">Cómo se calcula</h2>
      <BulletList class="text-body-1">
        <li>
          Primero se buscan los avisos vigentes del <strong>mismo modelo</strong>, de un año de
          diferencia; si no llegan a {{ MOTO_VALUATION_MIN_SAMPLE }}, de dos, de tres y por último
          de cualquier año. La mediana es el precio de mercado, y el cuarto más barato y el más caro
          marcan el rango.
        </li>
        <li>
          Si el modelo no junta {{ MOTO_VALUATION_MIN_SAMPLE }} avisos —pasa seguido: hay cientos de
          nombres de modelo y pocos avisos de cada uno— se compara con motos de la
          <strong>misma marca y una cilindrada a ±10 %</strong>. Mezclar marcas no: una moto de 125
          cc de una marca no cuesta lo que la de otra, y cuando probamos ese atajo el error se
          duplicó.
        </li>
        <li v-if="stats">
          Cada comparable se lleva a tu año y tus kilómetros con lo que el propio catálogo dice que
          pesan{{
            stats.coefficients.measured
              ? ` (medido hoy sobre ${grouped(stats.coefficients.rows)} avisos)`
              : ''
          }}: {{ percent(stats.coefficients.annualDrop) }} menos por cada año y
          {{ percent(stats.coefficients.perTenThousandKm) }} menos por cada 10.000 km. La corrección
          por kilómetros nunca pasa del 25 %.
        </li>
        <li v-if="stats && stats.accuracy.modelo.covered">
          <strong>El margen, medido:</strong> tasamos cada aviso del catálogo con todos los demás y
          lo comparamos con lo que pide. Por modelo, la mitad de las veces el error fue menor a
          {{ percent(stats.accuracy.modelo.medianError) }}; por marca y cilindrada, menor a
          {{ percent(stats.accuracy['marca-cilindrada'].medianError) }}. Entre los dos escalones se
          puede tasar {{ percent(coveredShare) }} de los avisos.
        </li>
        <li>
          El veredicto mira el rango, no la mediana: dentro de la mitad central es «dentro del
          rango», y «muy» por debajo o por encima es recién a más de 15 % del borde. Con ese margen,
          decir «5 % cara» sería afirmar más de lo que el dato sostiene.
        </li>
        <li>
          Quedan afuera los avisos que declaran deuda, choque o problemas de papeles, los de moneda
          dudosa y los kilómetros de relleno (12.345).
        </li>
      </BulletList>
      <p class="text-body-2 mb-0">
        ¿Es un auto?
        <NuxtLink :to="localePath(CAR_VALUATION_PATH)">Tasador de autos usados</NuxtLink>
        · <NuxtLink :to="localePath(PATENTE_CALCULATOR_PATH)">Calculadora de patente</NuxtLink> ·
        <NuxtLink :to="localePath(MOTOS_COMPARADOR_PATH)">¿Conviene auto, moto u ómnibus?</NuxtLink>
        ·
        <NuxtLink :to="localePath(VALUATION_COMPARISON_PATH)"
          >Comparativa con otro tasador</NuxtLink
        >
      </p>
    </section>

    <FaqSection :items="[...MOTO_VALUATION_FAQ]" heading="Preguntas frecuentes" :expanded="true" />
  </VContainer>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import { CAR_VALUATION_PATH } from '~/utils/carsValuation'
import {
  MOTOS_COMPARADOR_PATH,
  MOTOS_PATH,
  motoAvisoPath,
  motoKmLabel,
  motoMoney,
  motoUsd,
} from '~/utils/motos'
import {
  MOTO_VALUATION_CC_TOLERANCE,
  MOTO_VALUATION_FAQ,
  MOTO_VALUATION_MIN_SAMPLE,
  MOTO_VALUATION_PATH,
  MOTO_VALUATION_VERDICT_LABELS,
  motoAppraisalQueryParams,
  normalizeMotoAppraisalQuery,
  type MotoAppraisalOptionsResponse,
  type MotoAppraisalResponse,
  type MotoValuationRow,
} from '~/utils/motoValuation'
import { PATENTE_CALCULATOR_PATH } from '~/utils/patenteCalculator'
import { VALUATION_COMPARISON_PATH } from '~/utils/valuationComparison'
import {
  motoCostItems,
  VEHICLE_COST_DEFAULT_KM,
  type VehicleCostOptions,
} from '~/utils/vehicleCosts'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

/** «Otro modelo»: se tasa por marca y cilindrada. */
const OTHER_MODEL = ''

// La elección vive en la URL: un resultado se comparte y se abre ya calculado desde el servidor.
const query = computed(() => normalizeMotoAppraisalQuery(route.query))

const { data: options, error: optionsError } = await useAsyncData('moto-valuation-options', () =>
  $fetch<MotoAppraisalOptionsResponse>('/api/motos/tasar-opciones')
)
const { data: appraisal } = await useAsyncData(
  'moto-valuation',
  () =>
    query.value.brand && query.value.year
      ? $fetch<MotoAppraisalResponse>('/api/motos/tasar', {
          query: motoAppraisalQueryParams(query.value),
        }).catch(() => null)
      : Promise.resolve(null),
  { watch: [() => route.fullPath] }
)

// Un modelo eléctrico y uno de nafta pueden llamarse igual: la propulsión va en el valor.
const modelValue = (slug: string, electric: boolean): string =>
  slug ? `${slug}|${electric ? 'e' : 'c'}` : OTHER_MODEL

const draft = reactive({
  brand: query.value.brand,
  model: modelValue(query.value.model, query.value.electric),
  cc: query.value.displacement === null ? '' : String(query.value.displacement),
  year: query.value.year === null ? '' : String(query.value.year),
  km: query.value.km === null ? '' : String(query.value.km),
  price: query.value.priceUsd === null ? '' : String(query.value.priceUsd),
})

// Los modelos viajan de a una marca: todos juntos son cientos.
const { data: modelsData } = await useAsyncData(
  'moto-valuation-models',
  () =>
    draft.brand
      ? $fetch<MotoAppraisalOptionsResponse>('/api/motos/tasar-opciones', {
          query: { marca: draft.brand },
        }).catch(() => null)
      : Promise.resolve(null),
  { watch: [() => draft.brand] }
)
const brandModels = computed(() => modelsData.value?.models ?? [])
const brandItems = computed(() =>
  (options.value?.brands ?? []).map(item => ({
    title: `${item.name} (${item.listings})`,
    value: item.slug,
  }))
)
const modelItems = computed(() => [
  { title: 'Otro modelo', value: OTHER_MODEL },
  ...brandModels.value.map(item => ({
    title: `${item.name}${item.electric ? ' eléctrica' : ''} (${item.listings})`,
    value: modelValue(item.slug, item.electric),
  })),
])
const draftModel = computed(
  () => brandModels.value.find(item => modelValue(item.slug, item.electric) === draft.model) ?? null
)
const draftYearOk = computed(() => normalizeMotoAppraisalQuery({ anio: draft.year }).year !== null)

// Cambiar de marca invalida el modelo; elegir un modelo trae su cilindrada (se puede corregir).
watch(
  () => draft.brand,
  (next, previous) => {
    if (previous !== undefined && next !== previous) {
      draft.model = OTHER_MODEL
      draft.cc = ''
    }
  }
)
watch(
  draftModel,
  (model, previous) => {
    // Al elegir otro modelo manda su cilindrada; al abrir un enlace, sólo si no vino ninguna.
    if (model?.displacement && (previous !== undefined || !draft.cc))
      draft.cc = String(model.displacement)
  },
  { immediate: true }
)

function apply() {
  // Pasa por la misma validación que la lectura de la URL: lo que no es válido no viaja.
  router.replace({
    query: motoAppraisalQueryParams(
      normalizeMotoAppraisalQuery({
        marca: draft.brand,
        modelo: draftModel.value?.slug ?? '',
        electrica: draftModel.value?.electric ? '1' : '',
        cc: draft.cc,
        anio: draft.year,
        km: draft.km,
        precio: draft.price,
      })
    ),
  })
}

const estimate = computed(() => appraisal.value?.estimate ?? null)
const stats = computed(() => appraisal.value ?? options.value ?? null)

const grouped = (value: number): string => Math.round(value).toLocaleString('es-UY')
const percent = (value: number): string =>
  `${(Math.round(Math.abs(value) * 1000) / 10).toLocaleString('es-UY')} %`
const usdUyu = computed(() => appraisal.value?.usdUyu ?? null)
const pesos = (usd: number): string =>
  usdUyu.value ? `$ ${grouped(Math.round((usd * usdUyu.value) / 100) * 100)}` : ''
// Muchas motos se publican en pesos: al lado del campo, cuánto es en dólares lo que se escribe.
const pesosHint = computed(() =>
  usdUyu.value
    ? `En dólares, opcional. Si te la ofrecen en pesos, dividí entre ${usdUyu.value.toLocaleString('es-UY')}.`
    : 'En dólares, opcional.'
)

const subjectLabel = computed(() => {
  const value = appraisal.value
  if (!value) return ''
  return [
    value.brand.name,
    value.model?.name ?? (value.displacement ? `${value.displacement} cc` : ''),
    value.request.year,
    value.request.km === null ? '' : `· ${motoKmLabel(value.request.km)}`,
  ]
    .filter(Boolean)
    .join(' ')
})

const yearsText = (from: number, to: number): string =>
  from === to ? `de ${from}` : `de ${from} a ${to}`
const basisText = computed(() => {
  const value = appraisal.value
  const data = estimate.value
  if (!value || !data) return ''
  if (data.basis === 'modelo') {
    return `Sale de ${data.n} avisos de ${value.brand.name} ${value.model?.name ?? ''} ${yearsText(data.yearFrom, data.yearTo)}, el mismo modelo.`
  }
  const cc = data.displacement ?? 0
  const from = Math.ceil(cc * (1 - MOTO_VALUATION_CC_TOLERANCE))
  const to = Math.floor(cc * (1 + MOTO_VALUATION_CC_TOLERANCE))
  const why = value.model
    ? `De ${value.model.name} hay ${value.modelListings === 1 ? 'un solo aviso' : `${value.modelListings} avisos`}, que no alcanzan`
    : 'No elegiste un modelo'
  return `${why}: sale de ${data.n} motos ${value.brand.name} de ${from} a ${to} cc ${yearsText(data.yearFrom, data.yearTo)}. Es una referencia más gruesa que la del mismo modelo.`
})
const accuracyText = computed(() => {
  const value = appraisal.value
  const data = estimate.value
  if (!value || !data) return ''
  const accuracy = value.accuracy[data.basis]
  if (!accuracy.covered) return ''
  return `Margen: tasando así cada aviso del catálogo con todos los demás, la mitad de las veces el error fue menor a ${percent(accuracy.medianError)}.`
})
const coveredShare = computed(() => {
  const accuracy = stats.value?.accuracy
  if (!accuracy || !accuracy.modelo.total) return 0
  return (accuracy.modelo.covered + accuracy['marca-cilindrada'].covered) / accuracy.modelo.total
})

const gapText = (gap: number): string =>
  Math.abs(gap) < 0.01
    ? 'justo en'
    : gap < 0
      ? `${percent(gap)} por debajo de`
      : `${percent(gap)} por encima de`
const cheaperText = computed(() => {
  const cheaper = appraisal.value?.position?.cheaperShare ?? 0
  if (cheaper === 0) return 'más barata que todos los comparables'
  // Hacia abajo y nunca 10: con un solo comparable más barato, «10 de cada 10» sería falso.
  const ofTen = Math.min(9, Math.floor((1 - cheaper) * 10))
  if (ofTen <= 0) return 'de las más caras de los comparables'
  return `más barata que ${ofTen} de cada 10`
})

// «Dentro del rango» con pocos comparables puede ser un rango ancho: se dice de qué lado cae.
const rangeNote = computed(() => {
  const position = appraisal.value?.position
  if (!position || position.verdict !== 'justo' || Math.abs(position.gap) < 0.1) return ''
  return position.gap > 0
    ? ' Está dentro del rango, pero en la mitad cara: hay margen para negociar.'
    : ' Está dentro del rango, en la mitad barata.'
})

const missText = computed(() => {
  const value = appraisal.value
  if (!value) return ''
  if (value.miss === 'sin-cilindrada') {
    return `Poné la cilindrada: de ${value.model?.name ?? 'ese modelo'} no hay ${MOTO_VALUATION_MIN_SAMPLE} avisos, y sin la cilindrada no podemos compararla con otras ${value.brand.name}.`
  }
  return `Hoy hay menos de ${MOTO_VALUATION_MIN_SAMPLE} avisos comparables de ${value.brand.name}${value.displacement ? ` de unos ${value.displacement} cc` : ''}, y con menos que eso cualquier número sería una anécdota.`
})

const directoryPath = computed(() => {
  const value = appraisal.value
  return {
    path: MOTOS_PATH,
    query: {
      marca: value?.brand.slug ?? query.value.brand,
      ...(value?.model && value.estimate?.basis === 'modelo'
        ? { modelo: value.model.marketSlug }
        : {}),
    },
  }
})
const directoryLabel = computed(() => {
  const value = appraisal.value
  if (!value) return 'Ver el directorio de motos usadas'
  return value.model && value.estimate?.basis === 'modelo'
    ? `Ver todas las ${value.brand.name} ${value.model.name} del directorio`
    : `Ver todas las ${value.brand.name} del directorio`
})

const rowFacts = (row: MotoValuationRow): string =>
  [
    String(row.year),
    motoKmLabel(row.km),
    row.displacement ? `${row.displacement} cc` : '',
    row.department ?? '',
  ]
    .filter(Boolean)
    .join(' · ')

// Lo que cuesta tenerla se calcula sobre lo que te piden o, si no pusiste precio, sobre la mediana.
const costPriceUsd = computed(() => appraisal.value?.request.priceUsd ?? estimate.value?.mid ?? 0)
const costsReady = computed(
  () => costPriceUsd.value > 0 && !!appraisal.value?.usdUyu && !!appraisal.value?.fuel
)
const buildCosts = (costOptions: VehicleCostOptions) => {
  const value = appraisal.value
  if (!value || !value.usdUyu || !value.fuel) return []
  return motoCostItems(
    {
      priceUsd: costPriceUsd.value,
      year: value.request.year,
      displacement: value.displacement,
      electric: value.request.electric,
      litersPer100Km: null,
      coefficients: value.coefficients,
      usdUyu: value.usdUyu,
      super95: value.fuel.super95,
    },
    costOptions
  )
}
// Reinicia el bloque cuando cambia la moto, no cuando la persona mueve sus kilómetros.
const costKey = computed(() =>
  [query.value.brand, query.value.model, query.value.year, costPriceUsd.value].join('|')
)

// Sale del catálogo, no de un texto fijo: los modelos con más avisos cambian.
const deepestModels = computed(() => {
  const names = options.value?.topModels ?? []
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : ''
})

const canonical = `https://cambio-uruguay.com${MOTO_VALUATION_PATH}`
const title = '¿Cuánto vale mi moto usada en Uruguay?'
const description =
  'Tasá una moto usada con los avisos de hoy: cuánto se pide por marca, cilindrada, año y km, si te la ofrecen cara y cuánto cuesta tenerla por mes.'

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
                name: 'Motos usadas',
                item: `https://cambio-uruguay.com${MOTOS_PATH}`,
              },
              { '@type': 'ListItem', position: 2, name: '¿Cuánto vale mi moto?', item: canonical },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.moto-val__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
@media (min-width: 960px) {
  .moto-val__form {
    position: sticky;
    top: 80px;
  }
}
.moto-val__panel {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 20px;
}
.moto-val__badge {
  display: inline-block;
  font-weight: 700;
  font-size: 0.875rem;
  border-radius: 999px;
  padding: 4px 12px;
  border: 1px solid currentColor;
}
.moto-val__badge--muy-bajo,
.moto-val__badge--bajo {
  color: var(--cu-success-ink);
}
.moto-val__badge--justo {
  color: var(--cu-info-ink);
}
.moto-val__badge--alto,
.moto-val__badge--muy-alto {
  color: var(--cu-warning-ink);
}
.moto-val__prices {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.moto-val__price {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 12px;
}
.moto-val__price--main {
  border-color: rgb(var(--v-theme-primary));
  border-width: 2px;
}
.moto-val__list {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  overflow: hidden;
}
.moto-val__list li + li {
  border-top: 1px solid rgba(var(--v-border-color), 0.2);
}
.moto-val__row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 8px 12px;
  color: inherit;
  text-decoration: none;
}
.moto-val__row:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.moto-val__thumb {
  width: 88px;
  height: 66px;
  object-fit: cover;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.moto-val__thumb--empty {
  display: block;
}
.moto-val__row-main {
  min-width: 0;
}
@media (max-width: 599px) {
  .moto-val__prices {
    grid-template-columns: 1fr;
  }
  .moto-val__row {
    grid-template-columns: 64px minmax(0, 1fr);
  }
  .moto-val__thumb {
    width: 64px;
    height: 48px;
  }
  .moto-val__row-price {
    grid-column: 2;
    text-align: left;
  }
}
/* La foto manda en el teléfono, como en toda lista (assets/css/listing-cards.css). */
@media (min-width: 360px) and (max-width: 599px) {
  .moto-val__list {
    display: grid;
    gap: 16px;
    overflow: visible;
    border: 0;
  }
  .moto-val__list li {
    overflow: hidden;
    border: 1px solid var(--cu-panel-stroke);
    border-radius: 12px;
    background: rgb(var(--v-theme-surface));
  }
  .moto-val__list li + li {
    border-top: 1px solid var(--cu-panel-stroke);
  }
  .moto-val__row {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 0 16px 16px;
  }
  .moto-val__row:focus-visible {
    outline-offset: -2px;
  }
  .moto-val__thumb {
    width: calc(100% + 32px);
    max-width: none;
    height: auto;
    margin-inline: -16px;
    aspect-ratio: 4 / 3;
    border-radius: 0;
  }
  .moto-val__thumb--empty {
    height: 8px;
    aspect-ratio: auto;
    background: none;
  }
  .moto-val__row-price {
    grid-column: 1;
  }
}
</style>
