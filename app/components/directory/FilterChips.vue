<!--
  Los filtros puestos de un directorio, con su cruz y «Limpiar filtros». La usan todos.

  En el teléfono, con dos o más, son UN renglón de texto («Montevideo · Apartamento · 1+ dormitorios»)
  que al tocarlo despliega las fichas: cinco filtros ocupaban 208 px antes del primer aviso y, partidos
  en dos renglones con un «+2», todavía 92 (alquileres a 400 px, 22/12/2026). InfoCasas y Mercado Libre
  tampoco ponen fichas sobre la lista: dejan el número en el botón de filtros. Con uno solo se ve la
  ficha, que ocupa lo mismo y se quita con un toque.

  Desplegadas miden 36 px, con la cruz en un cuadrado de 36 y 8 px entre renglones: cada cruz queda a
  44 px de la de arriba y de la de abajo. No se deslizan: una fila deslizable escondía filtros. El
  plegado es CSS y no `useDisplay`, así el servidor y el navegador dibujan lo mismo.
-->
<template>
  <div
    v-if="chips.length"
    class="filter-chips"
    :class="{ 'is-folded': folds && !open }"
    role="group"
    :aria-label="groupLabel"
    data-testid="active-filters"
  >
    <VBtn
      v-if="folds"
      variant="text"
      color="link"
      class="filter-chips__summary cu-btn-flush"
      :append-icon="open ? 'mdi-chevron-up' : 'mdi-chevron-down'"
      :aria-expanded="open"
      :aria-controls="listId"
      data-testid="active-filters-summary"
      @click="open = !open"
    >
      <!-- Desplegadas, las fichas de abajo ya dicen cuáles son. -->
      <span :class="{ 'd-sr-only': !open }">{{ groupLabel }}</span>
      <span
        v-for="chip in open ? [] : chips"
        :key="chip.key"
        class="filter-chips__name"
        :translate="chip.verbatim ? 'no' : undefined"
        >{{ chip.label }}</span
      >
    </VBtn>
    <div :id="listId" class="filter-chips__list">
      <VChip
        v-for="chip in chips"
        :key="chip.key"
        closable
        variant="tonal"
        color="primary"
        :close-label="removeLabel(chip.label)"
        :translate="chip.verbatim ? 'no' : undefined"
        @click:close="emit('remove', chip)"
        >{{ chip.label }}</VChip
      >
      <VBtn variant="text" size="small" data-testid="active-filters-clear" @click="emit('clear')">{{
        clearLabel
      }}</VBtn>
    </div>
  </div>
</template>

<script setup lang="ts" generic="Chip extends { key: string; label: string; verbatim?: boolean }">
const props = withDefaults(
  defineProps<{
    chips: ReadonlyArray<Chip>
    /** Nombre del grupo para el lector de pantalla. */
    groupLabel?: string
    clearLabel?: string
    removeLabel?: (name: string) => string
  }>(),
  {
    groupLabel: 'Filtros aplicados',
    clearLabel: 'Limpiar filtros',
    removeLabel: (name: string) => `Quitar ${name}`,
  }
)
const emit = defineEmits<{ remove: [chip: Chip]; clear: [] }>()

const listId = useId()
const open = ref(false)
const folds = computed(() => props.chips.length > 1)
</script>

<style scoped>
.filter-chips {
  min-width: 0;
  margin-bottom: 12px;
}
.filter-chips__list {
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
.filter-chips :deep(.v-btn) {
  text-transform: none;
  letter-spacing: normal;
}
.filter-chips__summary {
  display: none;
}
.filter-chips__name + .filter-chips__name::before {
  content: ' · ';
}
@media (max-width: 959px) {
  .filter-chips.is-folded > .filter-chips__list {
    display: none;
  }
  /* 44 de alto para el dedo en un renglón que ocupa 24: el sobrante se monta sobre el aire. */
  .filter-chips > .filter-chips__summary {
    display: grid;
    grid-template-columns: auto minmax(0, max-content) auto;
    justify-content: start;
    min-width: 0;
    height: 44px;
    margin-block: -10px;
    font-size: var(--cu-font-meta);
    font-weight: 500;
  }
  .filter-chips__summary :deep(.v-btn__content) {
    display: block;
    overflow: hidden;
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* La caja del botón baja 10 px sobre este aire: quedan 6 hasta las fichas. */
  .filter-chips__summary + .filter-chips__list {
    margin-top: 16px;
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
  /* También 44, montados sobre los 8 px entre renglones: el renglón sigue midiendo 36. */
  .filter-chips__list > .v-btn {
    flex: none;
    min-width: 44px;
    min-height: 44px;
    margin-block: -4px;
    padding-inline: 8px;
  }
}
</style>
