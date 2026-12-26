<!--
  "¿Vale lo que piden?": dónde cae el precio del aviso entre los autos iguales (la barra de la
  comparativa de Mercado Libre, pero con la cohorte a la vista), qué se pide por sus kilómetros y qué
  conviene más por la misma plata. Los números salen de utils/carInsight.ts#buildCarInsight.

  Con `offer`, el "aviso" es un auto que la persona escribió en el tasador
  (/cuanto-vale-mi-auto-uruguay) y no un aviso del directorio: el análisis es el mismo y sólo
  cambian las palabras ("te piden" en vez de "este aviso pide").
-->
<template>
  <section class="car-insight" data-testid="car-price-insight">
    <EngravedHead art="ficha-precio" class="mb-4">
      <h2 class="cu-block-title mb-0">
        {{
          offer
            ? '¿Vale lo que te piden?'
            : car.closed
              ? '¿Valía lo que pedían?'
              : '¿Vale lo que piden?'
        }}
      </h2>
      <div v-if="position" class="car-insight__verdict mt-2">
        <CarsVerdictBadge :verdict="position.verdict" />
        <span class="text-body-2 text-medium-emphasis">{{ cohortLabel }}</span>
      </div>
    </EngravedHead>

    <template v-if="position">
      <!-- Dos escalas con el mismo eje: arriba, los comparables tal cual; abajo, lo que se espera por
           los kilómetros de éste. Así se ve cuál de las dos cosas explica el precio. -->
      <h3 class="car-insight__label">
        Los {{ position.n }} comparables{{ isNew ? '' : ', sin deuda ni choque declarados' }}
      </h3>
      <RangeScale
        :min="domain.min"
        :max="domain.max"
        :band="[position.p25, position.p75]"
        :median="position.median"
        :marks="position.prices"
        :value="car.priceUsd"
        :value-label="`${offer ? 'Te piden' : 'Este'}: ${formatCarUsd(car.priceUsd)}`"
        :min-text="formatCarUsd(domain.min)"
        :max-text="formatCarUsd(domain.max)"
        :band-text="`mitad central ${formatCarUsd(position.p25)}–${formatCarUsd(position.p75)}`"
        :label="`Rango de ${formatCarUsd(position.min)} a ${formatCarUsd(position.max)}; mediana ${formatCarUsd(position.median)}; ${offer ? 'te piden' : 'este aviso'} ${formatCarUsd(car.priceUsd)}`"
        class="mb-4"
      />
      <template v-if="insight.km">
        <h3 class="car-insight__label" data-testid="car-insight-km">
          Lo esperable por sus {{ formatCarKm(car.km) }}
        </h3>
        <RangeScale
          :min="domain.min"
          :max="domain.max"
          :band="[insight.km.low, insight.km.high]"
          :median="insight.km.expected"
          :value="car.priceUsd"
          :band-text="`unos ${formatCarUsd(insight.km.expected)}, entre ${formatCarUsd(insight.km.low)} y ${formatCarUsd(insight.km.high)}`"
          :label="`Por sus ${formatCarKm(car.km)} se espera entre ${formatCarUsd(insight.km.low)} y ${formatCarUsd(insight.km.high)}; ${offer ? 'te piden' : car.closed ? 'este aviso pedía' : 'este aviso pide'} ${formatCarUsd(car.priceUsd)}`"
          class="mb-4"
        />
      </template>

      <FactsGrid :facts="evidence" class="mb-3" />
      <p v-if="insight.km" class="text-body-2 text-medium-emphasis mb-3">
        La mediana de {{ KM_BASIS_LABELS[insight.km.basis] }} tiene
        {{ formatCarKm(insight.km.kmMedian)
        }}<template v-if="position.verdictBasis === 'km'"
          >; el veredicto va contra lo esperable por los kilómetros</template
        >.
      </p>
      <VAlert
        v-if="position.verdict === 'muy-bajo' && !car.closed"
        type="warning"
        variant="outlined"
        density="compact"
        class="mb-2"
      >
        Un precio tan por debajo del resto suele tener un motivo:
        {{
          isNew
            ? 'que el número publicado sea una entrega, que no incluya el empadronamiento o que sea un modelo del año anterior.'
            : 'chapa, papeles, deudas, mecánica o que el número publicado sea una entrega.'
        }}
        Preguntá antes de entusiasmarte.
      </VAlert>
      <p v-if="declares" class="text-body-2 text-medium-emphasis mb-2">
        <template v-if="car.closed">
          Este aviso declaraba algo y se compara contra autos que no declaran nada: es esperable que
          pidiera menos.
        </template>
        <template v-else>
          Este aviso declara algo (ver arriba) y se compara contra autos que no declaran nada: es
          esperable que pida menos.
        </template>
      </p>
      <p v-if="car.currencyInferred && !car.closed" class="text-body-2 text-medium-emphasis mb-2">
        Ojo: el aviso no dice la moneda y la dedujimos. Si el vendedor pide pesos y no dólares (o al
        revés), esta comparación no vale: confirmalo antes de sacar conclusiones.
      </p>
    </template>
    <template v-else>
      <p v-if="cohort" class="text-body-1 mb-2">
        Para {{ car.brand }} {{ car.model }} {{ cohort.trim || '' }} {{ car.year }} hay
        {{ cohort.n }} avisos, contando los que declaran deuda o choque: la mitad pide menos de
        <strong>{{ formatCarUsd(cohort.median) }}</strong> y el rango central va de
        {{ formatCarUsd(cohort.p25) }} a {{ formatCarUsd(cohort.p75) }}. {{ asks }}
        {{ formatCarUsd(car.priceUsd) }}.
      </p>
      <p v-if="isNew && !car.trim" class="text-body-2 text-medium-emphasis mb-2">
        No pudimos identificar qué versión es, así que no damos un veredicto: entre versiones de un
        {{ car.model }} el precio cambia mucho.
      </p>
      <p v-else-if="isNew" class="text-body-2 text-medium-emphasis mb-2">
        Todavía no hay otros cinco avisos 0 km de la misma versión, así que no damos un veredicto:
        entre versiones de un {{ car.model }} el precio cambia mucho.
      </p>
      <p v-else class="text-body-2 text-medium-emphasis mb-2">
        Todavía no hay cinco avisos de {{ car.model }} {{ car.year }} sin deuda ni choque
        declarados, así que no damos un veredicto: con tan pocos, cualquier promedio es ruido.
      </p>
      <p v-if="insight.km" class="text-body-2 mb-2" data-testid="car-insight-km">
        Por sus {{ formatCarKm(car.km) }}, el mercado pide unos
        <strong>{{ formatCarUsd(insight.km.expected) }}</strong> (entre
        {{ formatCarUsd(insight.km.low) }} y {{ formatCarUsd(insight.km.high) }}).
      </p>
    </template>

    <p v-if="!insight.km && insight.kmDoubtful" class="text-body-2 text-medium-emphasis mb-2">
      Los {{ formatCarKm(car.km) }} que {{ offer ? 'pusiste' : 'dice el aviso' }} son pocos para un
      auto de {{ car.year }} (o parecen un número de relleno), así que no los usamos para
      comparar<template v-if="!car.closed">: preguntá el kilometraje real</template>.
    </p>

    <CarsInsightPicks v-if="picks" :insight="insight" :car="car" :offer="offer" class="mt-6" />
  </section>
</template>

<script setup lang="ts">
import { cheaperThanText, type CarInsight } from '~/utils/carInsight'
import { formatCarKm, formatCarUsd, type CarListing } from '~/utils/cars'
import { quickFacts } from '~/utils/directoryQuickView'
import type { PublicCarMarketRow } from '~/utils/carsPublic'

const props = withDefaults(
  defineProps<{
    insight: CarInsight
    car: CarListing
    /** La cohorte del snapshot de mercado (todos los avisos), para cuando no hay veredicto. */
    cohort?: PublicCarMarketRow | null
    /** El auto no es un aviso del directorio: lo escribió la persona en el tasador. */
    offer?: boolean
    /**
     * Las alternativas (CarsInsightPicks) debajo del análisis. La ficha las apaga y las muestra en su
     * propia sección al final; el tasador las deja acá.
     */
    picks?: boolean
  }>(),
  { cohort: null, offer: false, picks: true }
)

const position = computed(() => props.insight.position)
const isNew = computed(() => props.car.condition === 'new')
const asks = computed(() =>
  props.offer ? 'Te piden' : props.car.closed ? 'Este aviso pedía' : 'Este aviso pide'
)
const declares = computed(() => props.car.risks.length > 0 || props.car.flags.length > 0)

const KM_BASIS_LABELS: Record<NonNullable<CarInsight['km']>['basis'], string> = {
  version: 'su versión',
  year: 'su año',
  years: 'los años vecinos',
}

const cohortLabel = computed(() => {
  const value = position.value
  if (!value) return ''
  // Con los km a la vista, el veredicto ya no es contra la mediana pelada: se dice.
  const km = value.verdictBasis === 'km' ? ', para sus kilómetros' : ''
  if (isNew.value) return `contra otros 0 km de la versión ${value.trim}`
  if (value.basis === 'version') return `contra la versión ${value.trim} ${props.car.year}${km}`
  if (value.basis === 'year') return `contra los ${props.car.model} ${props.car.year}${km}`
  return `contra los ${props.car.model} ${value.yearFrom}–${value.yearTo}${km}`
})

/** El eje de las dos escalas: entra el aviso aunque pida más (o menos) que todos, y lo esperable. */
const domain = computed(() => {
  const value = position.value
  if (!value) return { min: 0, max: 1 }
  const km = props.insight.km
  return {
    min: Math.min(value.min, props.car.priceUsd, km?.low ?? Infinity),
    max: Math.max(value.max, props.car.priceUsd, km?.high ?? 0),
  }
})

const gapText = (gap: number): string =>
  Math.abs(gap) < 0.01
    ? 'igual que la mediana'
    : `${Math.round(Math.abs(gap) * 100)} % ${gap < 0 ? 'por debajo' : 'por encima'}`

/** Las cifras del veredicto, una por casillero; las que no hay, no se dibujan. */
const evidence = computed(() => {
  const value = position.value
  const km = props.insight.km
  const rank = props.insight.kmValue
  return quickFacts([
    ['Mediana', value && formatCarUsd(value.median)],
    ['Contra la mediana', value && gapText(value.gap)],
    ['Más barato que', value && cheaperThanText(value)],
    [
      'Cada 10.000 km de más',
      km?.perTenThousandUsd ? `${formatCarUsd(km.perTenThousandUsd)} menos` : null,
    ],
    // 1º es el que menos pide para su año y sus km, entre los del mismo modelo y años parecidos.
    ['Puesto por precio para su año y km', rank && `${rank.rank}º de ${rank.of}`],
  ])
})
</script>

<style scoped>
.car-insight__verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.car-insight__label {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
}
</style>
