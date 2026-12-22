<!--
  «¿Cuánto pagaría una automotora?» en la vista rápida de un aviso: el rango, qué tan cerca está lo
  que pide y lo que una IA vio en las fotos, en un bloque del mismo marco que «Consumo» y «Medidas».
  La cuenta renglón por renglón queda en la ficha (DealerOffer.vue, `#automotora`): acá se enlaza.
  Sin oferta dice por qué (lo mismo que la ficha): un bloque que desaparece parece un dato perdido.
-->
<template>
  <CarsFigureBlock
    title="Lo que pagaría una automotora"
    icon="mdi-handshake-outline"
    data-testid="car-dealer-summary"
  >
    <template v-if="offer" #end>
      <VChip size="small" :color="carDealerFitColor(offer.fit)" variant="tonal" label>
        {{ carDealerGapText(offer.gap) }}
      </VChip>
    </template>

    <template v-if="offer">
      <p class="car-dealer-summary__range">
        {{ formatCarUsd(offer.low) }} – {{ formatCarUsd(offer.high) }}
      </p>
      <p class="car-dealer-summary__text">{{ carDealerOfferSentence(offer, car.priceUsd) }}</p>
      <p v-if="car.currencyInferred" class="car-dealer-summary__text text-medium-emphasis">
        {{ CAR_DEALER_INFERRED_NOTE }}
      </p>
    </template>
    <p v-else class="car-dealer-summary__text text-medium-emphasis">
      {{ carDealerNoOfferReason(car) }}
    </p>

    <p v-if="inspection" class="car-dealer-summary__text">
      <template v-if="inspection.items.length"> En las fotos, una IA vio: {{ damages }}. </template>
      <template v-else-if="inspection.damage === 'ninguno'">
        Una IA miró {{ inspection.photos }} fotos y no vio daños.
      </template>
    </p>

    <NuxtLink :to="`${detailTo}#automotora`" class="car-dealer-summary__link">
      {{ offer ? 'Ver la cuenta y las fotos' : 'Ver en la ficha' }}
    </NuxtLink>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import {
  CAR_DEALER_INFERRED_NOTE,
  carDamageText,
  carDealerFitColor,
  carDealerGapText,
  carDealerNoOfferReason,
  carDealerOfferSentence,
} from '~/utils/carDealerOffer'
import { carPath, formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{ car: PublicCarListing }>()
const localePath = useLocalePath()

const offer = computed(() => props.car.dealerOffer ?? null)
/** Sólo una revisión que dice algo: una a medias («sin revisar») no ocupa lugar. */
const inspection = computed(() => {
  const value = props.car.photoInspection
  return value && (value.items.length || value.damage === 'ninguno') ? value : null
})
const damages = computed(() =>
  (inspection.value?.items ?? []).map(item => carDamageText(item).toLowerCase()).join(', ')
)
const detailTo = computed(() => localePath(carPath(props.car.key)))
</script>

<style scoped>
.car-dealer-summary__range {
  margin: 0;
  font-size: var(--cu-font-title);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.car-dealer-summary__text {
  margin: 0;
  font-size: 0.875rem;
}
.car-dealer-summary__link {
  font-size: 0.875rem;
  font-weight: 600;
}
</style>
