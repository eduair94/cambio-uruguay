<!--
  Este auto contra el mismo modelo y año del otro estado: un usado contra uno 0 km, y un 0 km contra
  uno usado. Va en la vista rápida y en la ficha, no en la tarjeta (dueño, 24/12/2026). La cuenta es de
  classes/autos/newCars.ts; las palabras, de utils/carNewPrice.ts. Las dos barras son los dos precios a
  la misma escala: se ve la diferencia sin leer el número. El botón abre los dos en una sola lista.
-->
<template>
  <CarsFigureBlock
    :title="fresh ? 'Contra uno usado' : 'Contra uno 0 km'"
    icon="mdi-car-key"
    data-testid="car-new-price-block"
  >
    <template v-if="price" #end>
      <VChip size="small" :color="chipColor" variant="tonal" label>{{ chip }}</VChip>
    </template>
    <template v-if="price">
      <dl class="car-new__bars">
        <div v-for="bar in bars" :key="bar.label" class="car-new__row">
          <dt>{{ bar.label }}</dt>
          <dd>{{ bar.amount }}</dd>
          <span
            class="car-new__bar"
            :class="{ 'car-new__bar--own': bar.own }"
            :style="{ inlineSize: `${bar.share}%` }"
            aria-hidden="true"
          />
        </div>
      </dl>
      <p class="car-new__text">{{ sentence }}</p>
      <p class="car-new__text text-medium-emphasis">{{ basis }}</p>
      <div class="cu-actions">
        <VBtn
          :to="sameYear"
          color="primary"
          variant="tonal"
          size="small"
          prepend-icon="mdi-compare-horizontal"
          data-testid="car-same-year-link"
          >Comparar 0 km y usados {{ price.year }}</VBtn
        >
      </div>
    </template>
    <p v-else class="car-new__text text-medium-emphasis">{{ missing }}</p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import {
  carNewGapLabel,
  carNewPriceAmount,
  carNewPriceLabel,
  carNewPriceSentence,
  carNewPriceTone,
  carSameYearLocation,
  carUsedPriceSentence,
} from '~/utils/carNewPrice'
import { formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{ car: PublicCarListing }>()
const localePath = useLocalePath()

const fresh = computed(() => props.car.condition === 'new')
const price = computed(() => (fresh.value ? props.car.usedPrice : props.car.newPrice) ?? null)

const sameYear = computed(() => {
  const { path, query } = carSameYearLocation(props.car)
  return { path: localePath(path), query }
})
const chipColor = computed(
  () =>
    price.value &&
    { less: 'success', same: undefined, more: 'warning' }[carNewPriceTone(price.value)]
)
const chip = computed(() => {
  if (!price.value) return ''
  return fresh.value
    ? `Usado: ${carNewGapLabel(price.value.gap).toLowerCase()}`
    : carNewPriceLabel(price.value)
})
const sentence = computed(() => {
  const { newPrice, usedPrice } = props.car
  if (fresh.value) return usedPrice ? carUsedPriceSentence({ ...props.car, usedPrice }) : ''
  return newPrice ? carNewPriceSentence({ ...props.car, newPrice }) : ''
})
const basis = computed(() => {
  if (!price.value) return ''
  const { adverts, basis: matched } = price.value
  const from = `Son precios pedidos en ${adverts} ${adverts === 1 ? 'aviso' : 'avisos'}`
  if (fresh.value)
    return matched === 'model'
      ? `${from} de usados: es el del medio, de cualquier versión.`
      : `${from} de usados: es el del medio.`
  return matched === 'model'
    ? `${from} 0 km. El más barato puede ser una versión más simple que este usado.`
    : `${from} 0 km. Preguntá qué gastos de empadronamiento incluye cada uno.`
})
const missing = computed(() =>
  props.car.yearInferred
    ? 'La web que lo publica no dice de qué año es, así que no lo comparamos con usados.'
    : `Todavía no hay suficientes ${props.car.brand} ${props.car.model} ${props.car.year} usados publicados para decir cuánto sale uno.`
)
const bars = computed(() => {
  if (!price.value) return []
  const top = Math.max(props.car.priceUsd, price.value.priceUsd)
  const share = (usd: number) => Math.max(2, Math.round((usd / top) * 100))
  const own = {
    label: fresh.value ? 'Este 0 km' : 'Este usado',
    amount: formatCarUsd(props.car.priceUsd),
    share: share(props.car.priceUsd),
    own: true,
  }
  const other = {
    label: `${fresh.value ? 'Usado' : '0 km'} ${price.value.year}`,
    amount: fresh.value
      ? formatCarUsd(price.value.priceUsd)
      : carNewPriceAmount({ basis: price.value.basis, priceUsd: price.value.priceUsd }),
    share: share(price.value.priceUsd),
    own: false,
  }
  return [own, other]
})
</script>

<style scoped>
.car-new__bars {
  display: grid;
  gap: 8px;
  margin: 0;
}
.car-new__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 8px;
}
.car-new__row dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.car-new__bar {
  grid-column: 1 / -1;
  block-size: 8px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.28);
}
.car-new__bar--own {
  background: rgb(var(--v-theme-primary));
}
.car-new__text {
  margin: 0;
}
</style>
