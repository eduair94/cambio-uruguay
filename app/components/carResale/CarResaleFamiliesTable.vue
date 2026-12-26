<!-- Sports cars, convertibles and off-roaders by family: how many there are and what they ask for. -->
<template>
  <FactTable :headers="HEADERS" :items="families">
    <template #item.label="{ item }">
      <NuxtLink
        v-if="item.adverts && item.search"
        :to="localePath({ path: CARS_PATH, query: item.search })"
        class="cu-link"
        >{{ item.label }}</NuxtLink
      >
      <span v-else class="font-weight-medium">{{ item.label }}</span>
    </template>
    <template #item.adverts="{ value }">{{ value || 'Ninguno' }}</template>
    <template #item.years="{ value }">
      <template v-if="!value">—</template>
      <template v-else-if="value.from === value.to">{{ value.from }}</template>
      <template v-else>{{ value.from }} a {{ value.to }}</template>
    </template>
    <template #item.price="{ item }">
      <template v-if="item.price">
        <strong>{{
          formatCarUsdSpan(resaleHundreds(item.price.low), resaleHundreds(item.price.high))
        }}</strong>
      </template>
      <template v-else-if="item.adverts">Pocos avisos para decirlo</template>
      <template v-else>—</template>
    </template>
  </FactTable>
</template>

<script setup lang="ts">
import { formatCarUsdSpan } from '~/utils/carOpportunitySummary'
import { resaleHundreds } from '~/utils/carResale'
import { CARS_PATH } from '~/utils/cars'
import type { PublicCarResaleFamily } from '~/utils/carsPublic'

defineProps<{ families: readonly PublicCarResaleFamily[] }>()

const localePath = useLocalePath()

const HEADERS = [
  { key: 'label', title: 'Auto' },
  { key: 'adverts', title: 'Avisos hoy', align: 'end' },
  { key: 'years', title: 'Años', align: 'end' },
  { key: 'price', title: 'La mayoría pide', align: 'end' },
] as const
</script>
