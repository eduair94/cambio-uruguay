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
    <h2 class="cu-block-title mb-4">
      {{ offer ? '¿Vale lo que te piden?' : '¿Vale lo que piden?' }}
    </h2>

    <template v-if="position">
      <div class="car-insight__verdict mb-3">
        <CarsVerdictBadge :verdict="position.verdict" />
        <span class="text-body-2 text-medium-emphasis">{{ cohortLabel }}</span>
      </div>

      <div
        class="car-insight__bar"
        role="img"
        :aria-label="`Rango de ${formatCarUsd(position.min)} a ${formatCarUsd(position.max)}; mediana ${formatCarUsd(position.median)}; ${offer ? 'te piden' : 'este aviso'} ${formatCarUsd(car.priceUsd)}`"
      >
        <div class="car-insight__track" />
        <div class="car-insight__rail">
          <div
            class="car-insight__band"
            :style="{
              left: `${at(position.p25)}%`,
              width: `${at(position.p75) - at(position.p25)}%`,
            }"
          />
          <div class="car-insight__median" :style="{ left: `${at(position.median)}%` }" />
          <div class="car-insight__marker" :style="{ left: `${at(car.priceUsd)}%` }">
            <span :class="['car-insight__marker-label', markerEdge]">
              {{ offer ? 'Te piden' : 'Este' }}: {{ formatCarUsd(car.priceUsd) }}
            </span>
          </div>
        </div>
      </div>
      <div class="car-insight__scale text-caption text-medium-emphasis mb-3">
        <span>{{ formatCarUsd(domain.min) }}</span>
        <span>mitad central {{ formatCarUsd(position.p25) }}–{{ formatCarUsd(position.p75) }}</span>
        <span>{{ formatCarUsd(domain.max) }}</span>
      </div>

      <!-- Las cifras que sostienen el veredicto, una por casillero: en dos párrafos de seis renglones
           había que leer todo para encontrar un número (2026-12-12). La oración de abajo las une. -->
      <FactsGrid :facts="evidence" class="mb-3" />
      <p class="text-body-1 mb-3" :data-testid="insight.km ? 'car-insight-km' : undefined">
        {{ position.n }} avisos comparables, sin deuda ni choque declarados. {{ asks }}
        <strong>{{ formatCarUsd(car.priceUsd) }}</strong
        >: {{ gapText(position.gap) }} la mediana<template v-if="insight.km">
          y {{ gapText(insight.km.gap) }} lo esperable por sus {{ formatCarKm(car.km) }} (la mediana
          de {{ KM_BASIS_LABELS[insight.km.basis] }} es
          {{ formatCarKm(insight.km.kmMedian) }})</template
        ><template v-if="position.verdictBasis === 'km'"
          >. El veredicto va contra lo esperable por sus kilómetros</template
        >.
      </p>
      <VAlert
        v-if="position.verdict === 'muy-bajo'"
        type="warning"
        variant="outlined"
        density="compact"
        class="mb-2"
      >
        Un precio tan por debajo del resto suele tener un motivo: chapa, papeles, deudas, mecánica o
        que el número publicado sea una entrega. Preguntá antes de entusiasmarte.
      </VAlert>
      <p v-if="declares" class="text-body-2 text-medium-emphasis mb-2">
        Este aviso declara algo (ver arriba) y se compara contra autos que no declaran nada: es
        esperable que pida menos.
      </p>
      <p v-if="car.currencyInferred" class="text-body-2 text-medium-emphasis mb-2">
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
      <p class="text-body-2 text-medium-emphasis mb-2">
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
      auto de {{ car.year }} (o parecen un número de relleno), así que no los usamos para comparar:
      preguntá el kilometraje real.
    </p>

    <CarsInsightPicks v-if="picks" :insight="insight" :car="car" :offer="offer" class="mt-6" />
  </section>
</template>

<script setup lang="ts">
import type { CarInsight } from '~/utils/carInsight'
import { formatCarKm, formatCarUsd } from '~/utils/cars'
import { quickFacts } from '~/utils/directoryQuickView'
import type { PublicCarListing, PublicCarMarketRow } from '~/utils/carsPublic'

const props = withDefaults(
  defineProps<{
    insight: CarInsight
    car: PublicCarListing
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
const asks = computed(() => (props.offer ? 'Te piden' : 'Este aviso pide'))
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
  if (value.basis === 'version') return `contra la versión ${value.trim} ${props.car.year}${km}`
  if (value.basis === 'year') return `contra los ${props.car.model} ${props.car.year}${km}`
  return `contra los ${props.car.model} ${value.yearFrom}–${value.yearTo}${km}`
})

/** El dominio de la barra incluye al aviso aunque pida más (o menos) que todos. */
const domain = computed(() => {
  const value = position.value
  if (!value) return { min: 0, max: 1 }
  return {
    min: Math.min(value.min, props.car.priceUsd),
    max: Math.max(value.max, props.car.priceUsd),
  }
})
const at = (price: number): number => {
  const { min, max } = domain.value
  if (max <= min) return 50
  return Math.min(100, Math.max(0, ((price - min) / (max - min)) * 100))
}

/** Cerca de un borde la etiqueta se apoya hacia adentro para no salirse de la página. */
const markerEdge = computed(() => {
  const left = at(props.car.priceUsd)
  return left < 15
    ? 'car-insight__marker-label--start'
    : left > 85
      ? 'car-insight__marker-label--end'
      : ''
})

const percent = (value: number): string => `${Math.round(Math.abs(value) * 100)} %`
const gapText = (gap: number): string =>
  Math.abs(gap) < 0.01
    ? 'justo en'
    : gap < 0
      ? `${percent(gap)} por debajo de`
      : `${percent(gap)} por encima de`

/** «Más barato que…» en pocas palabras, para su casillero. */
const cheaperShort = computed(() => {
  const value = position.value
  if (!value) return ''
  if (value.cheaperShare === 0) return 'todos los comparables'
  // Hacia abajo y nunca 10: si hay un solo comparable más barato, "10 de cada 10" sería falso.
  const ofTen = Math.min(9, Math.floor((1 - value.cheaperShare) * 10))
  return ofTen <= 0 ? 'casi ninguno' : `${ofTen} de cada 10`
})

/** Las cifras del veredicto, una por casillero; las que no hay, no se dibujan. */
const evidence = computed(() => {
  const value = position.value
  const km = props.insight.km
  const rank = props.insight.kmValue
  return quickFacts([
    [`Mediana de ${value?.n ?? 0} comparables`, value && formatCarUsd(value.median)],
    ['Más barato que', cheaperShort.value],
    ['Esperable por sus km', km && formatCarUsd(km.expected)],
    [
      'Rango por sus km',
      km && `${formatCarUsd(km.low)}–${Math.round(km.high).toLocaleString('es-UY')}`,
    ],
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
.car-insight__bar {
  position: relative;
  height: 44px;
  margin: 28px 0 4px;
}
/* El riel va 8px adentro de cada punta para que el marcador (16px) en un extremo no se salga, y la
   pista va al ras: así la barra arranca y termina exactamente donde el texto de arriba y de abajo. */
.car-insight__rail {
  position: absolute;
  inset: 0 8px;
}
.car-insight__track {
  position: absolute;
  left: 0;
  right: 0;
  top: 18px;
  height: 8px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.car-insight__band {
  position: absolute;
  top: 18px;
  height: 8px;
  border-radius: 4px;
  background: rgba(var(--v-theme-primary), 0.45);
}
.car-insight__median {
  position: absolute;
  top: 12px;
  width: 2px;
  height: 20px;
  margin-left: -1px;
  background: rgb(var(--v-theme-on-surface));
}
.car-insight__marker {
  position: absolute;
  top: 10px;
  width: 16px;
  height: 24px;
  margin-left: -8px;
  border-radius: 8px;
  background: rgb(var(--v-theme-primary));
  border: 2px solid rgb(var(--v-theme-surface));
}
.car-insight__marker-label {
  position: absolute;
  bottom: 28px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.8rem;
  font-weight: 700;
}
.car-insight__marker-label--start {
  left: 0;
  transform: none;
}
.car-insight__marker-label--end {
  left: auto;
  right: 0;
  transform: none;
}
/* Las puntas quedan en sus bordes y la mitad central se parte en su columna: con `flex-wrap` el
   máximo caía solo al renglón de abajo en el teléfono (2026-12-12). */
.car-insight__scale {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'min mid max';
  gap: 4px 8px;
  font-variant-numeric: tabular-nums;
}
.car-insight__scale > :nth-child(1) {
  grid-area: min;
}
.car-insight__scale > :nth-child(2) {
  grid-area: mid;
  text-align: center;
}
.car-insight__scale > :nth-child(3) {
  grid-area: max;
  text-align: end;
}
/* En el teléfono la mitad central no entra entre las puntas sin partirse en dos renglones: baja a su
   propio renglón, centrada bajo la barra. */
@media (max-width: 599.98px) {
  .car-insight__scale {
    grid-template-columns: auto auto;
    grid-template-areas: 'min max' 'mid mid';
    justify-content: space-between;
  }
}
</style>
