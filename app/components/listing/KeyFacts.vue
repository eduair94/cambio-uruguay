<!--
  La tira de datos clave bajo el título de una ficha de aviso (auto: año, km, combustible, caja y
  dónde está): un ícono y una palabra cada uno, en un renglón que se parte solo. Es la gramática de
  los portales que la persona ya conoce, la misma de la ficha de alquiler.

  Uso: <ListingKeyFacts :facts="[{ icon: 'mdi-speedometer', text: '198.000 km' }]" label="Datos clave" />
-->
<template>
  <ul v-if="facts.length" class="listing-key-facts cu-list-reset" :aria-label="label">
    <li v-for="fact in facts" :key="fact.icon + fact.text">
      <VIcon :icon="fact.icon" size="20" aria-hidden="true" />{{ fact.text }}
    </li>
  </ul>
</template>

<script setup lang="ts">
defineProps<{
  facts: ReadonlyArray<{ icon: string; text: string }>
  /** Nombre de la lista para un lector de pantalla. */
  label: string
}>()
</script>

<style scoped>
.listing-key-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  font-size: var(--cu-font-secondary);
  font-weight: 600;
  line-height: 1.5;
}
.listing-key-facts li {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.listing-key-facts .v-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
