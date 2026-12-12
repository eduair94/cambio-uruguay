<template>
  <!--
    El marco de los bloques «Consumo» y «Medidas» de la vista rápida y de la ficha de un auto
    (comp aprobado el 2026-12-02): título con su ícono a la izquierda, un control o una marca a la
    derecha, y el contenido abajo.
  -->
  <section class="car-figure" :aria-labelledby="titleId">
    <div class="car-figure__head">
      <h3 :id="titleId" class="car-figure__title">
        <VIcon :icon="icon" size="18" aria-hidden="true" />
        {{ title }}
      </h3>
      <slot name="end" />
    </div>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{ title: string; icon: string }>()
const titleId = useId()
</script>

<style scoped>
.car-figure {
  display: grid;
  gap: 12px;
  align-content: start;
  padding: 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  min-width: 0;
}
.car-figure__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.car-figure__title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
}
.car-figure__title .v-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
