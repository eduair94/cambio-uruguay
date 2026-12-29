<!--
  Qué gana una pieza contra otra, en palabras: «tiene alrededor de 25 % más de rendimiento». Un `<span>` para seguir
  una frase; los datos los calcula `utils/pcBetter.ts`.
-->
<template>
  <span v-if="gain.kind === 'percent'"
    >tiene alrededor de {{ gain.amount }} % más de rendimiento</span
  >
  <span v-else-if="gain.kind === 'double'">tiene cerca del doble de rendimiento</span>
  <span v-else-if="gain.kind === 'times'">tiene unas {{ gain.amount }} veces más rendimiento</span>
  <span v-else-if="gain.kind === 'much'">tiene muchísimo más rendimiento</span>
  <span v-else-if="gain.kind === 'same'">tiene un rendimiento parecido</span>
  <span v-else-if="gain.kind === 'new' && gain.exact">está sin usar, es el mismo modelo</span>
  <span v-else-if="gain.kind === 'new'">está sin usar, es del mismo tipo y capacidad</span>
  <span v-else-if="gain.kind === 'watts'">da {{ gain.amount }} W en vez de {{ gain.from }} W</span>
  <span v-else-if="gain.kind === 'gb'"
    >trae <b>{{ computerGbLabel(gain.amount) }}</b> en vez de
    <b>{{ computerGbLabel(gain.from) }}</b></span
  >
  <span v-else-if="gain.from === 'hdd'"
    >es un SSD y no un disco rígido, varias veces más rápido<template v-if="gain.gb"
      >, y trae <b>{{ computerGbLabel(gain.gb) }}</b></template
    ></span
  >
  <span v-else
    >es NVMe, más rápido que un SSD común<template v-if="gain.gb"
      >, y trae <b>{{ computerGbLabel(gain.gb) }}</b></template
    ></span
  >
</template>

<script setup lang="ts">
import { computerGbLabel } from '~/utils/computadoras'
import type { PcGain } from '~/utils/pcBetter'

defineProps<{ gain: PcGain }>()
</script>
