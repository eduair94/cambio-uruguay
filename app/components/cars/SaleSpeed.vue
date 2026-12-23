<!--
  Velocidad de venta estimada (utils/carSaleSpeed.ts): el tramo, cuántos de cada diez y de dónde sale.
  Nunca días: el vencimiento de Mercado Libre corta la medición a los 30.
-->
<template>
  <CarsFigureBlock
    title="Qué tan rápido se vende"
    icon="mdi-timer-outline"
    data-testid="car-sale-speed"
  >
    <template #end>
      <span class="car-speed__tier">
        <LevelMeter :level="LEVELS[speed.tier]" />{{ CAR_SALE_SPEED_LABELS[speed.tier] }}
      </span>
    </template>
    <OfTen :count="count" icon="mdi-car" :label="carSaleSpeedSentence(speed)" />
    <p class="car-speed__text">{{ carSaleSpeedSentence(speed) }}</p>
    <p class="text-caption text-medium-emphasis mb-0">
      Estimado por el modelo, lo que pide contra los iguales y quién lo vende. Que un aviso se
      retire antes de vencer suele ser una venta, pero no siempre.
    </p>
  </CarsFigureBlock>
</template>

<script setup lang="ts">
import { CAR_SALE_SPEED_LABELS, carSaleSpeedSentence } from '~/utils/carSaleSpeed'
import type { PublicCarSaleSpeed, PublicCarSaleSpeedTier } from '~/utils/carsPublic'

const props = defineProps<{ speed: PublicCarSaleSpeed }>()
const LEVELS: Record<PublicCarSaleSpeedTier, 1 | 2 | 3> = { slow: 1, normal: 2, fast: 3 }
const count = computed(() => Math.round(props.speed.share * 10))
</script>

<style scoped>
.car-speed__tier {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  font-size: 0.875rem;
  font-weight: 700;
}
.car-speed__text {
  margin: 0;
  font-size: 0.875rem;
}
</style>
