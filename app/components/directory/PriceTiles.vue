<!--
  El precio típico de cada tipo, arriba de la lista de un directorio: una grilla de cifras que se tocan
  y filtran la lista. La usan cortadoras y contenedores. En el teléfono se ven dos y el resto a un toque:
  siete precios ocupaban 440 px antes del primer aviso. La nota (la ranura) dice qué precio es.
-->
<template>
  <section class="mb-4 mb-sm-8" :aria-labelledby="`${id}-title`">
    <h2 :id="`${id}-title`" class="cu-block-title price-tiles__heading">{{ heading }}</h2>
    <div :id="id" class="price-tiles" :class="{ 'is-folded': !open }">
      <VBtn
        v-for="tile in tiles"
        :key="tile.key"
        :variant="tile.active ? 'tonal' : 'outlined'"
        :color="tile.active ? 'primary' : undefined"
        height="auto"
        class="price-tile"
        :aria-pressed="tile.active"
        @click="emit('pick', tile)"
      >
        <span class="price-tile__label">{{ tile.label }}</span>
        <span class="price-tile__value">{{ tile.median }}</span>
        <span class="price-tile__range">{{ tile.range }}</span>
        <span class="price-tile__n">{{ tile.n }}</span>
      </VBtn>
    </div>
    <VBtn
      v-if="!open && tiles.length > 2"
      variant="text"
      size="small"
      class="price-tiles__more"
      aria-expanded="false"
      :aria-controls="id"
      @click="open = true"
      >Ver los {{ tiles.length }} tipos</VBtn
    >
    <p class="price-tiles__note" :class="{ 'is-folded': !open }"><slot /></p>
  </section>
</template>

<script setup lang="ts" generic="T extends DirectoryPriceTile">
import type { DirectoryPriceTile } from '~/utils/directoryPriceTiles'

defineProps<{ heading: string; tiles: readonly T[] }>()
const emit = defineEmits<{ pick: [tile: T] }>()
const id = useId()
const open = ref(false)
</script>

<style scoped>
.price-tiles__heading {
  margin: 0 0 12px;
}
.price-tiles {
  display: grid;
  /* Dos por fila desde 320 px: una por fila apilaba siete tarjetas antes de la lista. */
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 140px), 1fr));
  gap: 8px;
}
.price-tiles__more {
  display: none;
}
@media (max-width: 599px) {
  .price-tiles.is-folded > :nth-child(n + 3),
  .price-tiles__note.is-folded {
    display: none;
  }
  .price-tiles__more {
    display: inline-grid;
    min-height: 44px;
    margin-inline-start: -8px;
    padding-inline: 8px;
    text-transform: none;
    letter-spacing: normal;
  }
}
/* Un VBtn por tarjeta (filtra la lista): el contenido en columna y alineado a la izquierda, y el
   borde fino de las tarjetas del sitio en vez del currentColor del variant outlined. Arriba y no al
   medio: con una etiqueta de dos renglones, las vecinas quedaban corridas. */
.price-tile {
  align-items: start;
  justify-content: flex-start;
  padding: 12px;
  border-radius: 12px;
  text-align: left;
  text-transform: none;
  letter-spacing: normal;
  white-space: normal;
}
.price-tile.v-btn--variant-outlined {
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.price-tile :deep(.v-btn__content) {
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  width: 100%;
  white-space: normal;
}
.price-tile__label {
  font-size: 0.8rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.price-tile__value {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.price-tile__range,
.price-tile__n {
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.price-tiles__note {
  margin: 8px 0 0;
  font-size: 0.8rem;
  max-width: 72ch;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
