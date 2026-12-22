<!--
  Los filtros puestos de un directorio, con su cruz y «Limpiar filtros»: alquileres y ventas.
  En el teléfono las fichas parten en renglones (una fila que se desliza escondía filtros) y miden
  36 px, con la cruz en un cuadrado de 36 y 8 px entre renglones: cada cruz queda a 44 px de la de
  arriba y de la de abajo. Con más de cuatro filtros muestra tres y «+N más»: cinco filtros ocupaban
  208 px antes del primer aviso (alquileres a 400 px, 22/12/2026). El plegado es CSS y no
  `useDisplay`, así el servidor y el navegador dibujan lo mismo.
-->
<template>
  <div class="filter-chips" :class="{ 'is-folded': folded }" role="group" :aria-label="groupLabel">
    <VChip
      v-for="(chip, index) in chips"
      :key="chip.key"
      closable
      variant="tonal"
      color="primary"
      :class="{ 'filter-chips__extra': index >= FOLDED }"
      :close-label="removeLabel(chip.label)"
      :translate="chip.verbatim ? 'no' : undefined"
      @click:close="emit('remove', chip)"
      >{{ chip.label }}</VChip
    >
    <VBtn
      v-if="folded"
      variant="text"
      size="small"
      class="filter-chips__more"
      aria-expanded="false"
      :aria-label="moreLabel(chips.length - FOLDED)"
      data-testid="filter-chips-more"
      @click="open = true"
      >+{{ chips.length - FOLDED }}</VBtn
    >
    <VBtn variant="text" size="small" @click="emit('clear')">{{ clearLabel }}</VBtn>
  </div>
</template>

<script setup lang="ts" generic="Chip extends { key: string; label: string; verbatim?: boolean }">
/** Fichas a la vista en el teléfono cuando hay más de las que entran en dos renglones. */
const FOLDED = 3
const FOLD_FROM = 5

const props = defineProps<{
  chips: ReadonlyArray<Chip>
  /** Nombre del grupo para el lector de pantalla («Filtros aplicados»). */
  groupLabel: string
  clearLabel: string
  removeLabel: (name: string) => string
  /** Nombre accesible de «+2»: «Ver 2 filtros más». */
  moreLabel: (n: number) => string
}>()
const emit = defineEmits<{ remove: [chip: Chip]; clear: [] }>()

const open = ref(false)
const folded = computed(() => !open.value && props.chips.length >= FOLD_FROM)
</script>

<style scoped>
.filter-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.filter-chips :deep(.v-chip) {
  max-width: 100%;
  height: auto;
  min-height: 32px;
}
.filter-chips :deep(.v-chip__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.filter-chips > .v-btn {
  text-transform: none;
  letter-spacing: normal;
}
.filter-chips__more {
  display: none;
}
@media (max-width: 959px) {
  .filter-chips.is-folded > .filter-chips__extra {
    display: none;
  }
  .filter-chips__more {
    display: inline-grid;
  }
  .filter-chips :deep(.v-chip) {
    flex: 0 1 auto;
    min-width: 0;
    min-height: 36px;
    padding-block: 0;
    padding-inline: 12px 0;
    font-size: var(--cu-font-meta);
    font-weight: 500;
  }
  .filter-chips :deep(.v-chip__content) {
    min-width: 0;
    padding-block: 4px;
    line-height: 1.35;
  }
  .filter-chips :deep(.v-chip__close) {
    flex: 0 0 36px;
    justify-content: center;
    width: 36px;
    min-width: 36px;
    height: 36px;
    min-height: 36px;
    margin-inline: 0;
  }
  /* 44 de alto para el dedo, montados sobre los 8 px de aire: el renglón sigue midiendo 36. */
  .filter-chips > .v-btn {
    flex: none;
    min-width: 44px;
    min-height: 44px;
    margin-block: -4px;
    padding-inline: 8px;
  }
}
</style>
