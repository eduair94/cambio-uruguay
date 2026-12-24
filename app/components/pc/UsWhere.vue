<!-- «Usado en eBay», «Usado o reacondicionado en otra tienda (ItsWorthMore)». -->
<template>
  <span>
    <span>{{ pcUsWhere(row) }}</span
    ><template v-if="row.seller">
      (<span data-notranslate>{{ row.seller }}</span
      >)</template
    >
  </span>
</template>

<script setup lang="ts">
import type { PcUsPrice } from '~/utils/pcBuilder'
import { pcUsWhere } from '~/utils/pcImport'

defineProps<{ row: Pick<PcUsPrice, 'store' | 'condition' | 'seller'> }>()
</script>
