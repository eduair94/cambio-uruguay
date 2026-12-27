<!--
  Pocos avisos elegidos por una razón, cada uno con su etiqueta arriba («El más barato») y, si hace
  falta, una línea que la explica. Lo usan las alternativas de una ficha y la página de un modelo.

  Tarjetas en fila (foto a la izquierda) y columnas de 380 px o más: suelen ser una o dos, y en
  columnas de tarjeta de 220 px una sola quedaba arrinconada a la izquierda con media página vacía
  (2026-12-11).
-->
<template>
  <div class="labeled-cards cu-listing-grid">
    <div v-for="item in items" :key="item.car.key" class="labeled-cards__item">
      <p class="labeled-cards__label">{{ item.label }}</p>
      <p class="labeled-cards__note">{{ item.note }}</p>
      <CarsListingCard :car="item.car" row />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PublicCarListing } from '~/utils/carsPublic'

defineProps<{
  items: ReadonlyArray<{ car: PublicCarListing; label: string; note?: string }>
}>()
</script>

<style scoped>
/* Una sola ocupa el ancho; dos van lado a lado desde ~800 px. En el teléfono, la
   foto arriba, como en toda lista (`cu-listing-grid`). */
.labeled-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: 16px;
}
/* Ahí la tarjeta no lleva caja: el aire separa un aviso del otro (assets/css/listing-cards.css). */
@media (min-width: 360px) and (max-width: 599px) {
  .labeled-cards {
    gap: 32px;
  }
}
/* Tres filas compartidas con las vecinas (subgrid): etiqueta, nota y tarjeta. Una etiqueta de dos
   líneas baja la fila entera y las tarjetas arrancan a la misma altura. */
.labeled-cards__item {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
  row-gap: 0;
}
.labeled-cards__label {
  font-weight: 700;
  font-size: 0.875rem;
  margin: 0;
}
.labeled-cards__note {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin: 0 0 8px;
}
/* Una por renglón: nada que emparejar, y sin nota no queda un hueco sobre la tarjeta. */
@media (min-width: 360px) and (max-width: 599px) {
  .labeled-cards__item {
    display: block;
    grid-row: auto;
  }
  .labeled-cards__label {
    margin-bottom: 4px;
  }
}
</style>
