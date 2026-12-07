<!-- Los avisos contra los que se comparó una oportunidad, uno por uno, y el rango de la muestra. -->
<template>
  <div>
    <VTable class="cu-mobile-cards cu-stack-md" density="compact">
      <thead>
        <tr>
          <th scope="col">Aviso</th>
          <th scope="col">Año</th>
          <th scope="col">Km</th>
          <th scope="col">Precio</th>
          <th scope="col">Vende</th>
          <th scope="col">Fuente</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="peer in item.comparables" :key="peer.key">
          <td data-label="">
            <a :href="peer.permalink" target="_blank" rel="nofollow noopener">{{ peer.title }}</a>
          </td>
          <td data-label="Año">{{ peer.year }}</td>
          <td data-label="Km">{{ formatCarKm(peer.km) }}</td>
          <td data-label="Precio">{{ formatCarUsd(peer.priceUsd) }}</td>
          <td data-label="Vende">
            {{ peer.sellerType ? CAR_SELLER_LABELS[peer.sellerType] : '—' }}
          </td>
          <td data-label="Fuente">{{ peer.sourceName }}</td>
        </tr>
      </tbody>
    </VTable>
    <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
      Rango central de la muestra: {{ formatCarUsd(item.sample.p25) }} –
      {{ formatCarUsd(item.sample.p75) }}. Km mediano {{ formatCarKm(item.sample.kmMedian) }}; este
      auto no tiene más km que tres de cada cuatro comparables.
    </p>
  </div>
</template>

<script setup lang="ts">
import { CAR_SELLER_LABELS, formatCarKm, formatCarUsd } from '~/utils/cars'
import type { PublicCarOpportunityItem } from '~/utils/carsPublic'

defineProps<{ item: PublicCarOpportunityItem }>()
</script>
