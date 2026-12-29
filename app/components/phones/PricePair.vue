<!--
  Los dos precios de un modelo en su tarjeta: el nuevo más barato y lo que se suele pedir por uno
  usado, con la diferencia.
-->
<template>
  <span class="price-pair">
    <span v-if="prices.bestNewUyu" class="price-pair__row">
      <span class="price-pair__label">Nuevo desde</span>
      <strong>{{ phoneMoney(prices.bestNewUyu) }}</strong>
      <span class="price-pair__count">
        {{ prices.newSellers }} {{ prices.newSellers === 1 ? 'vendedor' : 'vendedores' }}
      </span>
    </span>
    <span v-if="prices.used" class="price-pair__row">
      <span class="price-pair__label">Usado, unos</span>
      <strong>{{ phoneMoney(prices.used.typicalUyu) }}</strong>
      <span class="price-pair__count">
        {{ prices.used.adverts }} {{ prices.used.adverts === 1 ? 'aviso' : 'avisos' }}
      </span>
    </span>
    <span v-if="gap" class="price-pair__gap" :class="{ 'is-less': gap.tone === 'less' }">
      <template v-if="gap.tone === 'same'">Usado sale casi lo mismo</template>
      <template v-else-if="gap.tone === 'less'">Usado: {{ gap.pct }}&nbsp;% menos</template>
      <template v-else>Usado: {{ gap.pct }}&nbsp;% más</template>
    </span>
  </span>
</template>

<script setup lang="ts">
import { phoneMoney, phoneUsedGap, type PhoneHubCard } from '~/utils/phones'

const props = defineProps<{
  prices: Pick<PhoneHubCard, 'bestNewUyu' | 'newSellers' | 'used'>
}>()
const gap = computed(() => phoneUsedGap(props.prices))
</script>

<style scoped>
.price-pair {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: var(--cu-font-meta);
}
.price-pair__row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 6px;
}
.price-pair__row strong {
  font-size: 0.95rem;
  font-variant-numeric: tabular-nums;
}
.price-pair__label,
.price-pair__count {
  color: rgba(var(--v-theme-on-surface), 0.74);
}
.price-pair__gap {
  font-weight: 600;
}
.price-pair__gap.is-less {
  color: var(--cu-success-ink);
}
</style>
