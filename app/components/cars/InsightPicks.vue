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
      <p class="text-body-2 text-medium-emphasis mt-0 mb-4">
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
        Avisos de {{ formatCarUsd(insight.band.from) }} a {{ formatCarUsd(insight.band.to) }}
        <template v-if="insight.band.body">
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
      <VTable
        v-if="insight.alternatives.length"
        density="compact"
        class="car-picks__table cu-mobile-cards"
      >
        <thead>
          <tr>
            <th scope="col">Modelo</th>
            <th scope="col" class="text-end">Avisos</th>
            <th scope="col" class="text-end">Año típico</th>
            <th scope="col" class="text-end">Km típicos</th>
            <th scope="col" class="text-end">Precio típico</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="option in insight.alternatives" :key="option.marketSlug">
            <td data-label="" class="car-picks__model">
              <NuxtLink :to="localePath(carMarketPath(option.marketSlug))">
                {{ option.brand }} {{ option.model }}
              </NuxtLink>
            </td>
            <td class="text-end" data-label="Avisos">{{ option.adverts }}</td>
            <td class="text-end" data-label="Año típico">{{ option.medianYear }}</td>
            <td class="text-end" data-label="Km típicos">{{ formatCarKm(option.medianKm) }}</td>
            <td class="text-end" data-label="Precio típico">
              {{ formatCarUsd(option.medianUsd) }}
            </td>
          </tr>
        </tbody>
      </VTable>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { CarInsight, CarInsightPick } from '~/utils/carInsight'
import { CAR_BODY_LABELS, carMarketPath, formatCarKm, formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{
  insight: CarInsight
  car: PublicCarListing
  /** El auto lo escribió la persona en el tasador: «te piden» en vez de «este aviso pide». */
  offer?: boolean
}>()
const localePath = useLocalePath()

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
  if (item.kind === 'cheapest-same' && position?.basis === 'version')
    return 'El más barato de la misma versión y año'
  if (item.kind === 'cheapest-same' && position?.basis === 'years')
    return 'El más barato de años parecidos'
  return PICK_LABELS[item.kind]
}

const sameModelPicks = computed(() =>
  props.insight.picks.filter(item => !item.kind.startsWith('other-'))
)
const otherPicks = computed(() =>
  props.insight.picks.filter(item => item.kind.startsWith('other-'))
)

const grouped = (value: number): string => Math.round(value).toLocaleString('es-UY')
/** Contra este aviso: plata, km y año, en una línea. */
function diffText(other: PublicCarListing): string {
  const parts: string[] = []
  const money = other.priceUsd - props.car.priceUsd
  if (Math.abs(money) >= 50)
    parts.push(`US$ ${grouped(Math.abs(money))} ${money < 0 ? 'menos' : 'más'}`)
  else parts.push('mismo precio')
  if (other.km !== null && props.car.km !== null) {
    const km = other.km - props.car.km
    if (Math.abs(km) >= 500) parts.push(`${grouped(Math.abs(km))} km ${km < 0 ? 'menos' : 'más'}`)
  }
  const years = other.year - props.car.year
  if (years)
    parts.push(
      `${Math.abs(years)} año${Math.abs(years) > 1 ? 's' : ''} ${years > 0 ? 'más nuevo' : 'más viejo'}`
    )
  return `${parts.join(' · ')} que ${props.offer ? 'el que te ofrecen' : 'este'}`
}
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
.car-picks__model {
  font-weight: 500;
}
</style>
