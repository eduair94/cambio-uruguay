<!--
  «En esta ficha»: una fila de enlaces a las secciones de una ficha larga, fija bajo la barra del
  sitio mientras se baja. En el celular se desliza de costado y el borde se desvanece para decirlo
  antes de que nadie lo intente (`.cu-edge-fade` + `useScrollEdges`).

  Por qué: en las fichas de autos el celular lee en promedio el 23 % de la página (Clarity,
  12/12/2026); sin un índice, lo que está más abajo no existe para casi nadie.

  Cada destino lleva `class="listing-section"` (o su propio `scroll-margin-top`) para que el salto
  no lo deje debajo de esta fila.

  Uso: <ListingSectionNav :items="[{ href: '#precio', label: 'Precio' }]" label="En esta ficha" />
-->
<template>
  <nav v-if="items.length > 1" class="listing-section-nav" :aria-label="label">
    <div
      ref="track"
      class="listing-section-nav__track cu-edge-fade"
      :style="edgeFade"
      @scroll.passive="measure"
    >
      <a v-for="item in items" :key="item.href" :href="item.href">{{ item.label }}</a>
    </div>
  </nav>
</template>

<script setup lang="ts">
defineProps<{
  items: ReadonlyArray<{ href: string; label: string }>
  label: string
}>()

const track = ref<HTMLElement | null>(null)
const { measure, edgeFade } = useScrollEdges(track)
</script>

<style scoped>
/* A bar, not a line of links: it stays on screen over the content, so it needs its own surface to
   be seen at all (with the page background it read as more text, owner 12/12/2026). The inner
   padding also keeps every hover pill inside the scroller: a negative margin on the first link put
   12 px of it in the scroller's start overflow, which is clipped. */
.listing-section-nav {
  position: sticky;
  top: 64px;
  z-index: 2;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border: 1px solid var(--cu-panel-stroke);
  border-radius: var(--cu-radius-md);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}
/* The fade is on the links and not on the bar: on the bar it erased its own surface and border, and
   the page showed through the last 40 px (2026-12-22). */
.listing-section-nav__track {
  display: flex;
  gap: 4px;
  padding: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.listing-section-nav__track::-webkit-scrollbar {
  display: none;
}
.listing-section-nav a {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  /* Concentric with the bar: its 12 px corner minus the 4 px padding. */
  border-radius: var(--cu-radius-sm);
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 150ms ease;
}
.listing-section-nav a:hover,
.listing-section-nav a:focus-visible {
  background: rgba(var(--v-theme-primary), 0.08);
}
@media (max-width: 767px) {
  .listing-section-nav {
    top: 56px;
  }
}
</style>
