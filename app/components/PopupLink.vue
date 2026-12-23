<!--
  PopupLink — un enlace discreto con su ícono que abre un popup («Fuentes y cobertura», «Video»).

  Es un enlace de verdad: sin JavaScript lleva a `href` y un buscador lo sigue. Con JavaScript el
  toque abre el popup y la página no se mueve. Una sola raíz a propósito: así las clases y el estilo
  con alcance de quien lo usa llegan al enlace.

    <PopupLink href="#fuentes" icon="mdi-database-search-outline" @open="open = true">…</PopupLink>
-->
<template>
  <a :href="href" class="popup-link cu-link" aria-haspopup="dialog" @click.prevent="emit('open')">
    <VIcon :icon="icon" :color="iconColor" size="16" aria-hidden="true" />
    <span><slot /></span>
  </a>
</template>

<script setup lang="ts">
defineProps<{
  /** A dónde lleva sin JavaScript: la sección o la página que el popup resume. */
  href: string
  icon: string
  /** Sólo para el color de una marca; si no, el ícono va en la tinta del enlace. */
  iconColor?: string
}>()
const emit = defineEmits<{ open: [] }>()
</script>

<style scoped>
.popup-link {
  align-items: center;
  display: inline-flex;
  font-size: var(--cu-font-meta);
  gap: 6px;
  min-height: 36px;
}
/* Con el dedo, la caja táctil de 44 px; se monta sobre el aire de arriba y de abajo en vez de
   empujar lo que sigue. */
@media (pointer: coarse) {
  .popup-link {
    margin-block: -4px;
    min-height: 44px;
  }
}
</style>
