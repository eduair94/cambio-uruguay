<!--
  Por qué un auto aparece como oportunidad, en palabras: el nivel de la comparación, la muestra y las
  señales de negociación. Lo usan la tarjeta de la lista (plegado) y la ficha del aviso (a la vista).
-->
<template>
  <div class="deal-why">
    <p class="text-body-2">
      {{ item.tier === 'strict' ? 'Comparación sólida' : 'Comparación exploratoria' }}. Ficha
      revisada el {{ formatCarDate(item.detailReadAt) }}.
    </p>
    <p class="text-body-1">
      <strong>{{ carPercent(item.gap) }} menos</strong> que la mediana ({{
        formatCarUsd(item.sample.median)
      }}) de {{ item.sample.n }} avisos del mismo modelo, año, versión, motor y caja, de
      {{ item.sample.sellers }} vendedores distintos. Sacando a cualquier vendedor de la muestra, la
      diferencia sigue en {{ carPercent(item.sellerSensitivityGap) }} o más.
    </p>
    <p v-if="negotiation" class="text-body-2">{{ negotiation }}.</p>
  </div>
</template>

<script setup lang="ts">
import { carPercent, formatCarDate, formatCarPrice, formatCarUsd } from '~/utils/cars'
import type { PublicCarOpportunityItem } from '~/utils/carsPublic'

const props = defineProps<{ item: PublicCarOpportunityItem }>()
/**
 * Las dos señales que ya teníamos guardadas y no mostrábamos, y que son justo las que usa quien va a
 * negociar: que el precio YA bajó —lo vimos nosotros, no lo dice el aviso— y cuánto lleva publicado.
 */
const negotiation = computed(() => {
  const subject = props.item.subject
  const parts: string[] = []
  if (subject.priceDrop) {
    const cut = subject.priceDrop.from - subject.price
    parts.push(
      `Bajó ${formatCarPrice({ price: cut, currency: subject.currency })} desde que lo vemos`
    )
  }
  const days = Math.floor((Date.now() - Date.parse(subject.firstSeen)) / 86_400_000)
  if (days >= 21) parts.push(`${parts.length ? 'y l' : 'L'}leva ${days} días publicado`)
  return parts.join(' ')
})
</script>

<style scoped>
.deal-why {
  display: grid;
  gap: 8px;
}
.deal-why p {
  margin: 0;
}
</style>
