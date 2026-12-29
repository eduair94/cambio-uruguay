<!-- «Por US$ 599 hay una RX 7600…», en la tarjeta de un aviso. Lleva a la página de esa pieza. -->
<template>
  <NuxtLink :to="localePath(better.path)" class="cu-link better-line" data-testid="pc-better-line">
    <VIcon icon="mdi-swap-horizontal" size="16" aria-hidden="true" />
    <span>
      Por <b>{{ computerUsd(better.priceUsd) }}</b
      >{{ ' ' }}<span v-if="better.condition === 'used'">hay en venta, con uso:</span
      ><span v-else>hay en venta:</span> <b translate="no">{{ better.name }}</b
      >, que <PcGain :gain="better.gain" />.
      <span v-if="better.but === 'board'">Va en otra motherboard.</span>
      <span v-else-if="better.but === 'vram'">Puede traer menos memoria.</span>
      <span v-else-if="better.but === 'cable'">Necesita un cable de la fuente.</span>
      <span v-else-if="better.but === 'speed'">Puede ser más lento.</span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { computerUsd } from '~/utils/computadoras'
import type { PcBetterHint } from '~/utils/pcBetter'

defineProps<{ better: PcBetterHint }>()
const localePath = useLocalePath()
</script>

<style scoped>
/* Por encima del enlace que cubre la tarjeta. */
.better-line {
  position: relative;
  z-index: 1;
  display: flex;
  gap: var(--cu-space-1);
  align-items: flex-start;
  font-size: var(--cu-font-meta);
  line-height: 1.35;
}
</style>
