<!--
  El copete de un directorio y, en su renglón, los enlaces que lo acompañan (`#links`: «Fuentes y
  cobertura», comparar…). En el teléfono muestra dos renglones y «Leer más»: en motos y computadoras
  eran diez, y el primer aviso arrancaba a más de 1.050 px (400 px de ancho, 22/12/2026). El texto
  entero está siempre en el HTML: el recorte es CSS.
-->
<template>
  <div class="directory-lead">
    <p :id="id" class="directory-lead__text text-body-1" :class="{ 'is-clamped': !open }">
      <slot />
    </p>
    <div class="directory-lead__links">
      <VBtn
        v-if="!open"
        variant="text"
        size="small"
        class="directory-lead__more"
        aria-expanded="false"
        :aria-controls="id"
        data-testid="directory-lead-more"
        @click="open = true"
        >Leer más</VBtn
      >
      <slot name="links" />
    </div>
  </div>
</template>

<script setup lang="ts">
// Los directorios que lo usan son sólo en español (autos, motos, computadoras, cortadoras).
const id = useId()
const open = ref(false)
</script>

<style scoped>
.directory-lead__text {
  max-width: 68ch;
  margin: 0 0 8px;
}
.directory-lead__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 16px;
}
.directory-lead__more {
  display: none;
}
@media (max-width: 959px) {
  .directory-lead__text {
    margin-bottom: 0;
  }
  /* El renglón mide 44 px para el dedo y su texto 16: al final del encabezado esos 14 px de abajo se
     sumaban al margen, y «Filtros» quedaba a 46 px del texto en todos los directorios (26/12/2026). */
  .directory-lead:last-child > .directory-lead__links {
    margin-bottom: -14px;
  }
  .directory-lead__text.is-clamped {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .directory-lead__more {
    display: inline-grid;
    min-height: 44px;
    margin-inline-start: -8px;
    padding-inline: 8px;
    text-transform: none;
    letter-spacing: normal;
  }
}
</style>
