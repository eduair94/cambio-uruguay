<!--
  El marco de un mapa de resultados en la página: alto, borde y dónde queda al desplazarse hasta él. El
  mapa va adentro con `height="100%"`; `useMapSelection` lee `element`.
-->
<template>
  <div ref="element" class="map-frame" tabindex="-1" :aria-label="label"><slot /></div>
</template>

<script setup lang="ts">
defineProps<{ label: string }>()
const element = ref<HTMLElement | null>(null)
defineExpose({ element })
</script>

<style scoped>
.map-frame {
  position: relative;
  height: max(400px, 68vh);
  height: max(400px, 68dvh);
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  /* Debajo de la barra fija de la página (64 del encabezado + la barra de vistas, que en el
     teléfono mide 55): con 100 px el tope del marco, su zoom y el borde del panel quedaban debajo
     de ella. En el teléfono, justo: cada píxel de mapa sobre la hoja del aviso cuenta. */
  scroll-margin-top: 124px;
  scroll-margin-bottom: 16px;
}
.map-frame:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
@media (min-width: 960px) {
  .map-frame {
    height: min(max(400px, 68dvh), calc(100dvh - 156px));
    scroll-margin-top: 140px;
  }
}
</style>
