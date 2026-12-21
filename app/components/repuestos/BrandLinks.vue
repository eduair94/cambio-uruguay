<template>
  <!-- Las marcas como enlaces de verdad: cada una es una página. Las primeras a la vista y el resto
       en el plegable, que igual viaja en el HTML. -->
  <div>
    <div class="cr-brands">
      <VBtn
        v-for="brand in brands.slice(0, FIRST)"
        :key="brand.value"
        :to="localePath(carPartsBrandPath(brand.value))"
        variant="outlined"
        size="small"
        >{{ brand.label }}<span class="cr-brands__n">{{ carPartsNumber(brand.count) }}</span></VBtn
      >
    </div>
    <CollapsibleSection
      v-if="brands.length > FIRST"
      :title="`Las otras ${brands.length - FIRST} marcas`"
      class="mt-3"
    >
      <div class="cr-brands">
        <VBtn
          v-for="brand in brands.slice(FIRST)"
          :key="brand.value"
          :to="localePath(carPartsBrandPath(brand.value))"
          variant="outlined"
          size="small"
          >{{ brand.label
          }}<span class="cr-brands__n">{{ carPartsNumber(brand.count) }}</span></VBtn
        >
      </div>
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import { carPartsBrandPath, carPartsNumber, type CarPartsFacet } from '~/utils/carPartsDirectory'

defineProps<{ brands: readonly CarPartsFacet[] }>()
const localePath = useLocalePath()
const FIRST = 10
</script>

<style scoped>
.cr-brands {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cr-brands__n {
  margin-inline-start: 6px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
