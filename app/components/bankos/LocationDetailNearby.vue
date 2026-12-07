<template>
  <!-- Otras marcas con descuento a menos de 1 km de este local: el local más cercano de cada una,
       una vez por marca (en un shopping hay tres de la misma cadena y la pregunta es "qué más hay"). -->
  <section aria-labelledby="location-nearby-title">
    <h2 id="location-nearby-title" class="text-h6 font-weight-bold mb-1">Otros descuentos cerca</h2>
    <p class="text-body-2 text-medium-emphasis mt-0 mb-3">
      Comercios con descuento con tarjeta a menos de 1 km de este local, del más cercano al más
      lejano.
    </p>
    <VAlert v-if="!items.length" type="info" class="mb-0">
      No hay otros comercios con descuento a menos de 1 km de este local.
    </VAlert>
    <VRow v-else dense>
      <VCol v-for="item in items" :key="item.brandId" cols="12" sm="6" md="4">
        <VCard :to="localePath(bankosLocationPath(item.locationId))" class="h-100 pa-4" border>
          <div class="text-subtitle-1 font-weight-bold">{{ item.name }}</div>
          <div class="text-body-2 text-medium-emphasis mt-1">
            {{ metersLabel(item.distanceM) }}
            <template v-if="item.categories[0]"> · {{ item.categories[0] }}</template>
            <template v-if="ratingLabel(item.rating)">
              · <VIcon icon="mdi-star" size="x-small" color="amber-darken-2" aria-hidden="true" />
              {{ ratingLabel(item.rating) }}
            </template>
          </div>
          <div class="d-flex flex-wrap ga-1 mt-2">
            <span v-for="bank in item.banks" :key="bank.bankId" class="bank-tag text-caption">
              <span class="bank-dot" :style="{ background: bank.color }" aria-hidden="true" />
              {{ bank.bankName }}
            </span>
          </div>
        </VCard>
      </VCol>
    </VRow>
  </section>
</template>

<script setup lang="ts">
import { bankosLocationPath, metersLabel, ratingLabel } from '~/utils/bankosBrandDetail'

defineProps<{
  items: Array<{
    brandId: string
    name: string
    locationId: string
    distanceM: number
    rating: number | null
    categories: string[]
    banks: Array<{ bankId: string; bankName: string; color: string }>
  }>
}>()

const localePath = useLocalePath()
</script>

<style scoped>
.bank-tag {
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border: 1px solid rgba(var(--v-border-color), 0.24);
  border-radius: 999px;
}
.bank-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
}
</style>
