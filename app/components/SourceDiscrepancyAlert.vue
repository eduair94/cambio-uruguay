<!--
  El aviso de que dos fuentes oficiales no coinciden sobre un dato de la página.

  Va pegado al dato (debajo de su tabla o de su párrafo), no al pie: quien lee la cifra tiene que ver
  al lado que hay otra versión oficial. Cada versión enlaza a su fuente y el cierre dice cuál de las
  dos sigue la página. Los datos son un `SourceDiscrepancy` (`utils/sourceDiscrepancy.ts`), que
  explica cuándo corresponde un aviso y cuándo hay una norma que desempata.
-->
<template>
  <VAlert type="warning" variant="tonal" density="compact" class="cu-links">
    <strong>{{ discrepancy.summary }}</strong>
    <template v-for="version in discrepancy.versions" :key="version.url">
      {{ ' ' }}
      <a :href="version.url" target="_blank" rel="noopener noreferrer">{{ version.source }}</a>
      dice {{ version.says }}.
    </template>
    {{ discrepancy.advice }}
  </VAlert>
</template>

<script setup lang="ts">
import type { SourceDiscrepancy } from '~/utils/sourceDiscrepancy'

defineProps<{ discrepancy: SourceDiscrepancy }>()
</script>
