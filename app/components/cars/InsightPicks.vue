<!--
  Las alternativas que arma utils/carInsight.ts#buildCarInsight para un auto: lo mejor del mismo
  modelo («el más barato del mismo año», «por esta plata, el de menos km»…), lo mejor de otros
  modelos por la misma plata y la tabla de esos modelos.

  El tasador las muestra debajo de su análisis (CarsPriceInsight). La ficha de un aviso las lleva a su
  propia sección al final, «Alternativas»: dentro de «¿Vale lo que piden?» eran ~3.500 px de tarjetas
  entre el veredicto y el resto de la página, y repetían los autos de «parecidos» (2026-12-12).
-->
<template>
  <div class="car-picks">
    <template v-if="sameModelPicks.length">
      <h3 class="text-subtitle-1 font-weight-bold mb-2">
        Qué más hay de {{ car.brand }} {{ car.model }}
      </h3>
      <p v-if="isNew" class="text-body-2 text-medium-emphasis mt-0 mb-4">
        Avisos 0 km vigentes. Pueden ser otra versión, cabina o motor: mirá el título antes de
        comparar.
      </p>
      <p v-else class="text-body-2 text-medium-emphasis mt-0 mb-4">
        Sólo avisos vigentes sin deuda, choque ni moneda dudosa. "Por esta plata" es hasta un 5 %
        más de lo que {{ offer ? 'te piden' : 'pide este aviso' }}; "el más barato por km recorrido"
        es el que menos pide contra lo esperable para su año y sus km. Pueden ser otra versión,
        cabina o motor: mirá el título antes de comparar.
      </p>
      <div class="car-picks__grid">
        <div v-for="item in sameModelPicks" :key="item.car.key" class="car-picks__pick">
          <p class="car-picks__label">{{ pickLabel(item) }}</p>
          <p class="car-picks__diff">{{ diffText(item.car) }}</p>
          <CarsListingCard :car="item.car" row />
        </div>
      </div>
    </template>

    <template v-if="otherPicks.length || insight.alternatives.length">
      <h3 class="text-subtitle-1 font-weight-bold mb-2">Otros modelos por la misma plata</h3>
      <p v-if="insight.band" class="text-body-2 text-medium-emphasis mt-0 mb-4">
        {{ isNew ? 'Avisos 0 km' : 'Avisos' }} de {{ formatCarUsd(insight.band.from) }} a
        {{ formatCarUsd(insight.band.to)
        }}<template v-if="insight.band.body">
          con carrocería {{ CAR_BODY_LABELS[insight.band.body].toLowerCase() }}</template
        >.
      </p>
      <div v-if="otherPicks.length" class="car-picks__grid mb-4">
        <div v-for="item in otherPicks" :key="item.car.key" class="car-picks__pick">
          <p class="car-picks__label">{{ pickLabel(item) }}</p>
          <p class="car-picks__diff">{{ diffText(item.car) }}</p>
          <CarsListingCard :car="item.car" row />
        </div>
      </div>
      <template v-if="insight.alternatives.length">
        <p class="text-body-2 text-medium-emphasis mt-0 mb-2">
          {{
            isNew
              ? 'Los modelos con más avisos y su precio típico (la mediana).'
              : 'Los modelos con más avisos, con su año, kilómetros y precio típicos (la mediana).'
          }}
        </p>
        <RowList>
          <RowItem
            v-for="option in insight.alternatives"
            :key="option.marketSlug"
            :to="localePath(isNew ? carNewCarsLocation(option) : carMarketPath(option.marketSlug))"
          >
            {{ option.brand }} {{ option.model }}
            <template #subtitle>
              <template v-if="!isNew"
                >{{ option.medianYear }} · {{ formatCarKm(option.medianKm) }} · </template
              >{{ option.adverts }} avisos
            </template>
            <template #append>
              <span class="car-picks__typical">{{ formatCarUsd(option.medianUsd) }}</span>
              <VIcon icon="mdi-chevron-right" size="20" class="cu-row__go" aria-hidden="true" />
            </template>
          </RowItem>
        </RowList>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { CarInsight, CarInsightPick } from '~/utils/carInsight'
import { carNewCarsLocation } from '~/utils/carNewPrice'
import { carDifferences } from '~/utils/carRivals'
import { CAR_BODY_LABELS, carMarketPath, formatCarKm, formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{
  insight: CarInsight
  car: PublicCarListing
  /** El auto lo escribió la persona en el tasador: «te piden» en vez de «este aviso pide». */
  offer?: boolean
  /** Los que la página ya mostró arriba (CarsRivals): no se repiten. */
  shown?: readonly string[]
}>()
const localePath = useLocalePath()
const isNew = computed(() => props.car.condition === 'new')

const PICK_LABELS: Record<CarInsightPick['kind'], string> = {
  'cheapest-same': 'El más barato del mismo año',
  'best-km-value': 'El más barato por km recorrido',
  'lowest-km-for-price': 'Por esta plata, el de menos km',
  'newest-for-price': 'Por esta plata, el más nuevo',
  'other-newest': 'El más nuevo de otro modelo',
  'other-lowest-km': 'El de menos km de otro modelo',
}
function pickLabel(item: CarInsightPick): string {
  const position = props.insight.position
  // Si este aviso es el más barato, la tarjeta es el siguiente: "del mismo año" mentiría.
  if (item.kind === 'cheapest-same' && position?.cheaperShare === 0)
    return 'El más barato de los demás'
  if (item.kind === 'cheapest-same' && isNew.value)
    return position ? 'El más barato de la misma versión' : 'El 0 km más barato del modelo'
  if (item.kind === 'cheapest-same' && position?.basis === 'version')
    return 'El más barato de la misma versión y año'
  if (item.kind === 'cheapest-same' && position?.basis === 'years')
    return 'El más barato de años parecidos'
  return PICK_LABELS[item.kind]
}

const sameModelPicks = computed(() =>
  props.insight.picks.filter(
    item => !item.kind.startsWith('other-') && !props.shown?.includes(item.car.key)
  )
)
const otherPicks = computed(() =>
  props.insight.picks.filter(item => item.kind.startsWith('other-'))
)

/** Contra este aviso: plata, km y año, en una línea. */
const diffText = (other: PublicCarListing): string =>
  `${carDifferences(props.car, other)
    .map(item => item.text)
    .join(' · ')} que ${props.offer ? 'el que te ofrecen' : 'este'}`
</script>

<style scoped>
/* El segundo grupo lleva el aire entre grupos (24 px); el primero arranca al ras, exista o no el otro. */
.car-picks > h3:not(:first-child) {
  margin-top: 24px;
}
/* Tarjetas en fila (foto a la izquierda) y columnas de 380 px o más: suelen ser una o dos, y en
   columnas de tarjeta de 220 px una sola quedaba arrinconada a la izquierda con media página vacía
   (2026-12-11). Una sola ocupa el ancho; dos van lado a lado desde ~800 px. En el teléfono la tarjeta
   ya era la fila. */
.car-picks__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: 16px;
}
/* Tres filas compartidas con las vecinas (subgrid): etiqueta, diferencia y tarjeta. Una etiqueta de
   dos líneas baja la fila entera y las tarjetas arrancan a la misma altura. */
.car-picks__pick {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
  row-gap: 0;
}
.car-picks__label {
  font-weight: 700;
  font-size: 0.875rem;
  margin: 0;
}
.car-picks__diff {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin: 0 0 8px;
}
.car-picks__typical {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
