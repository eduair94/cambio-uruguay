<!--
  What the advert says of the land, as pairs (`landDetailFacts`). All of it is the seller's word, so it is
  said once over the grid instead of on every line.
-->
<template>
  <div class="land-facts">
    <h2 class="cu-block-title">Lo que dice el aviso</h2>
    <FactsGrid :facts="facts" />
    <p class="text-body-2 text-medium-emphasis">
      Es la palabra de quien vende: no la comprobamos. «Sin dato» quiere decir que el aviso no lo
      nombra, no que falte.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { LandListing } from '~/utils/land'
import { landDetailFacts } from '~/utils/landDetail'

const props = defineProps<{ land: LandListing }>()
const facts = computed(() => landDetailFacts(props.land))
</script>

<style scoped>
.land-facts {
  display: grid;
  gap: var(--cu-space-3);
}
@layer vuetify-overrides.cu-reset {
  :where(.land-facts) :where(h2, p) {
    margin: 0;
  }
}
</style>
