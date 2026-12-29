<!--
  Qué gana una pieza contra otra, en palabras: «rinde alrededor de 25 % más». Un `<span>` para seguir
  una frase; los datos los calcula `utils/pcBetter.ts`.
-->
<template>
  <span v-if="gain.kind === 'percent'">rinde alrededor de {{ gain.amount }} % más</span>
  <span v-else-if="gain.kind === 'double'">rinde cerca del doble</span>
  <span v-else-if="gain.kind === 'times'">rinde unas {{ gain.amount }} veces más</span>
  <span v-else-if="gain.kind === 'much'">rinde muchísimo más</span>
  <span v-else-if="gain.kind === 'same'">rinde parecido</span>
  <span v-else-if="gain.kind === 'new' && gain.exact">es lo mismo pero sin uso</span>
  <span v-else-if="gain.kind === 'new'">es del mismo tipo y capacidad, y sin uso</span>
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
