<!--
  Cuánto menos (o más) pide este usado que el mismo modelo 0 km, en la vista rápida y en la ficha. La
  cuenta es de classes/autos/newCars.ts; las palabras, de utils/carNewPrice.ts. Las dos barras son los
  dos precios a la misma escala: se ve la diferencia sin leer el número.
-->
<template>
  <CarsFigureBlock title="Contra uno 0 km" icon="mdi-car-key" data-testid="car-new-price-block">
    <template #end>
      <VChip size="small" :color="chipColor" variant="tonal" label>
        {{ carNewPriceLabel(price) }}
      </VChip>
    </template>
    <dl class="car-new__bars">
      <div v-for="bar in bars" :key="bar.label" class="car-new__row">
        <dt>{{ bar.label }}</dt>
        <dd>{{ bar.amount }}</dd>
        <span
          class="car-new__bar"
          :class="{ 'car-new__bar--used': bar.used }"
          :style="{ inlineSize: `${bar.share}%` }"
          aria-hidden="true"
        />
      </div>
    </dl>
    <p class="car-new__text">{{ carNewPriceSentence({ ...car, newPrice: price }) }}</p>
    <p class="car-new__text text-medium-emphasis">
      Son precios pedidos en {{ price.adverts }} {{ price.adverts === 1 ? 'aviso' : 'avisos' }} 0
      km.
      {{
        price.basis === 'model'
          ? 'El más barato puede ser una versión más simple que este usado.'
          : 'Preguntá qué gastos de empadronamiento incluye cada uno.'
      }}
    </p>
    <NuxtLink :to="newCars" class="car-new__link">
      Ver {{ car.brand }} {{ car.model }} 0 km
    </NuxtLink>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import {
  carNewCarsLocation,
  carNewPriceAmount,
  carNewPriceLabel,
  carNewPriceSentence,
  carNewPriceTone,
} from '~/utils/carNewPrice'
import { formatCarUsd } from '~/utils/cars'
import type { PublicCarListing, PublicCarNewPrice } from '~/utils/carsPublic'

const props = defineProps<{ car: PublicCarListing; price: PublicCarNewPrice }>()
const localePath = useLocalePath()

const newCars = computed(() => {
  const { path, query } = carNewCarsLocation(props.car)
  return { path: localePath(path), query }
})
const chipColor = computed(
  () => ({ less: 'success', same: undefined, more: 'warning' })[carNewPriceTone(props.price)]
)
const bars = computed(() => {
  const top = Math.max(props.car.priceUsd, props.price.priceUsd)
  const share = (usd: number) => Math.max(2, Math.round((usd / top) * 100))
  return [
    {
      label: 'Este usado',
      amount: formatCarUsd(props.car.priceUsd),
      share: share(props.car.priceUsd),
      used: true,
    },
    {
      label: '0 km',
      amount: carNewPriceAmount(props.price),
      share: share(props.price.priceUsd),
      used: false,
    },
  ]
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
.car-new__bar--used {
  background: rgb(var(--v-theme-primary));
}
.car-new__text {
  margin: 0;
}
.car-new__link {
  font-weight: 600;
}
</style>
