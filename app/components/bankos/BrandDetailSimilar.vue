<template>
  <!-- Comercios del mismo rubro, primero los que descuentan los MISMOS emisores: quien llegó con
       su tarjeta quiere otra marca donde le sirva la misma. -->
  <section v-if="items.length" aria-labelledby="brand-similar-title">
    <h2 id="brand-similar-title" class="text-h6 font-weight-bold mb-1">{{ title }}</h2>
    <p class="text-body-2 text-medium-emphasis mt-0 mb-3">{{ subtitle }}</p>
    <VRow dense>
      <VCol v-for="item in items" :key="item.slug" cols="12" sm="6" md="4">
        <VCard :to="localePath(bankosBrandPath(item.slug))" class="h-100 pa-4" border>
          <div class="text-subtitle-1 font-weight-bold">{{ item.name }}</div>
          <div class="text-body-2 text-medium-emphasis mt-1">
            {{ item.locations === 1 ? '1 local' : `${item.locations} locales` }}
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
import { bankosBrandPath, ratingLabel, type SimilarBrand } from '~/utils/bankosBrandDetail'

withDefaults(
  defineProps<{
    items: SimilarBrand[]
    title?: string
    subtitle?: string
  }>(),
  {
    title: 'Comercios parecidos',
    subtitle: 'Del mismo rubro; primero los que descuentan los mismos bancos.',
  }
)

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
