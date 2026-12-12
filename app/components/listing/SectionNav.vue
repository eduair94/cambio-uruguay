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
  <nav
    v-if="items.length > 1"
    ref="track"
    class="listing-section-nav cu-edge-fade"
    :style="edgeFade"
    :aria-label="label"
    @scroll.passive="measure"
  >
    <a v-for="item in items" :key="item.href" :href="item.href">{{ item.label }}</a>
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
.listing-section-nav {
  position: sticky;
  top: 64px;
  z-index: 2;
  display: flex;
  gap: 4px;
  padding-block: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  background: rgb(var(--v-theme-background));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.listing-section-nav::-webkit-scrollbar {
  display: none;
}
.listing-section-nav a {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 999px;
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
/* Keep the padding, move the box: the first label sits on the column edge like the headings
   below it, and its hover pill still breathes on both sides (the `cu-btn-flush` idiom). */
.listing-section-nav a:first-child {
  margin-inline-start: -12px;
}
@media (max-width: 767px) {
  .listing-section-nav {
    top: 56px;
  }
}
</style>
