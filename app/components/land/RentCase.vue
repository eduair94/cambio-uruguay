<!--
  Buying the land, building a small house and renting it out (classes/terrenos/rent.ts): what a finished house
  of the place asks, how much per m² is left for the building, and what such a house rents for by the year and
  in January. Two different ways of renting: never added together, never a return on the bare land.
-->
<template>
  <div class="land-rent">
    <p class="land-rent__place">
      <span>Con casas y alquileres de</span>
      <strong translate="no">{{ rent.place }}</strong>
    </p>
    <KeyNote v-if="rent.roomUsdM2 > 0" icon="mdi-home-plus-outline" label="Hasta cuánto conviene">
      Si construir te cuesta menos de US$ {{ formatNumber(rent.roomUsdM2) }} por m², te sale más
      barato que comprar una casa hecha en la zona.
    </KeyNote>
    <KeyNote v-else icon="mdi-home-off-outline" label="No deja lugar para la obra">
      Este terreno solo ya pide tanto como una casa terminada de la zona.
    </KeyNote>
    <p>
      Una casa de {{ formatNumber(rent.bedrooms) }} dormitorios y
      {{ formatNumber(rent.houseM2) }} m² pide US$ {{ formatNumber(rent.houseUsd) }}: es la del
      medio entre {{ formatNumber(rent.houses) }} casas en venta. Le restamos lo que pide el terreno
      y lo que queda, repartido en esos m², es lo que habría para la obra.
    </p>
    <p>
      En Uruguay ningún organismo oficial publica cuánto cuesta construir un m². Pedí presupuesto
      con todo adentro: proyecto, permiso, aportes al BPS y conexiones de agua, luz y saneamiento.
    </p>

    <h3 v-if="rents.length" class="text-subtitle-1 font-weight-bold">
      Por cuánto se alquila una casa así
    </h3>
    <StatRow v-if="rents.length" :stats="rents" />
    <p v-if="rents.length > 1">Son dos maneras distintas de alquilar la misma casa: no se suman.</p>
    <p v-if="rent.annual?.summerMarket">
      Es zona de temporada: muchos alquileres «por año» van de marzo a diciembre.
    </p>
    <p v-if="rents.length" class="text-body-2 text-medium-emphasis">
      Son precios pedidos en avisos, sin descontar gastos, impuestos ni los meses vacía.
      <NuxtLink
        v-if="rent.january"
        :to="localePath('/alquiler-de-temporada-uruguay')"
        class="cu-link"
        >Cómo se alquila en temporada</NuxtLink
      >
    </p>
  </div>
</template>

<script setup lang="ts">
import type { LandRentCase } from '~/utils/land'
import { landNumber as formatNumber } from '~/utils/landText'

const props = defineProps<{ rent: LandRentCase }>()
const localePath = useLocalePath()
const rents = computed(() => {
  const { annual, january } = props.rent
  return [
    ...(annual
      ? [
          {
            label: 'Todo el año, por mes',
            value: `US$ ${formatNumber(annual.rentUsd)}`,
            note: `La mitad pide entre US$ ${formatNumber(annual.q25Usd)} y US$ ${formatNumber(annual.q75Usd)}, en ${formatNumber(annual.n)} avisos`,
          },
        ]
      : []),
    ...(january
      ? [
          {
            label: 'Sólo enero, el mes entero',
            value: `US$ ${formatNumber(january.usd)}`,
            note: `La mitad pide entre US$ ${formatNumber(january.q25Usd)} y US$ ${formatNumber(january.q75Usd)}, en ${formatNumber(january.n)} avisos`,
          },
        ]
      : []),
  ]
})
</script>

<style scoped>
.land-rent {
  display: grid;
  gap: var(--cu-space-4);
}
@layer vuetify-overrides.cu-reset {
  :where(.land-rent) :where(p, h3) {
    margin: 0;
  }
}
.land-rent__place {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--cu-space-1);
}
</style>
