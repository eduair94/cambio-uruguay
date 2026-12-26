<!--
  Cuánto se pide por un residencial: las dos referencias que hay, una al lado de la otra. Ninguna es el
  precio de una casa en particular, y quien lo use tiene que decirlo al lado.
  De dónde salen: docs/app/RESIDENCIALES.md, «Los precios».
-->
<template>
  <StatRow
    :stats="[
      {
        label: 'Avisos con precio',
        value: range(ads.low, ads.high),
        note: `por mes: entre esos montos pide la mitad de los ${ads.count} avisos que leímos en ${month}`,
      },
      {
        label: 'Guía del rubro',
        value: range(guide.low, guide.high),
        note: 'por mes: lo más común en Montevideo según la Red de Residenciales, en agosto de 2026',
      },
    ]"
  />
</template>

<script setup lang="ts">
import { formatUYU } from '~/utils/format'
import { residencialMonth } from '~/utils/residenciales'
import {
  RESIDENCIALES_PRICE_ADS as ads,
  RESIDENCIALES_PRICE_GUIDE as guide,
} from '~/utils/residencialesContent'

const month = residencialMonth(ads.day.slice(0, 7))
/** Entero en un renglón: en el teléfono cada tarjeta ocupa la fila en vez de partir el rango en tres. */
const range = (low: number, high: number) =>
  `${formatUYU(low, 0)} a ${formatUYU(high, 0)}`.replaceAll(' ', '\u00A0')
</script>
