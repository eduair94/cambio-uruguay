<template>
  <!--
    El marco de los bloques «Consumo» y «Medidas» de la vista rápida y de la ficha de un auto
    (comp aprobado el 2026-12-02): título con su ícono a la izquierda, un control o una marca a la
    derecha, y el contenido abajo.

    El tamaño del texto lo pone el marco: lo que un bloque no declara se lee a `--cu-font-list`. Sin
    eso heredaba los 16 px de la página y «Repuestos en venta» se leía más grande que su título y
    que los bloques vecinos (23/12/2026). Tamaños que puede usar un bloque:
    `tests/unit/carBlocksType.test.ts`.
  -->
  <section class="car-figure" :aria-labelledby="titleId">
    <div class="car-figure__head">
      <component :is="headingTag" :id="titleId" class="car-figure__title">
        <VIcon :icon="icon" size="18" aria-hidden="true" />
        {{ title }}
      </component>
      <slot name="end" />
    </div>
    <slot />
  </section>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    icon: string
    /** `h2` donde el bloque cuelga directo del título de la página. */
    headingTag?: 'h2' | 'h3'
  }>(),
  { headingTag: 'h3' }
)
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
  font-size: var(--cu-font-list);
  line-height: 1.5;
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
  font-size: inherit;
  font-weight: 700;
  line-height: 1.4;
}
.car-figure__title .v-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
