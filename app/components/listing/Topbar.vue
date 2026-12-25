<!--
  El renglón de arriba de una ficha de aviso: dónde estás a la izquierda y el botón de compartir en
  la esquina superior derecha, en escritorio y en el teléfono. El título de abajo queda con todo el
  ancho de su columna.

  Hasta el 25/12/2026 el botón flotaba al lado del título (`<ShareButtons corner>`), y un `float` no
  hace nada dentro de un flex: en computadoras y motos quedaba solo en un renglón, a la izquierda y
  corrido 16 px, encima del título (reclamo del dueño).

  Uso:
    <ListingTopbar :breadcrumbs="breadcrumbs">
      <ShareButtons compact variant="tonal" color="link" :url="canonical" :text="titulo" />
    </ListingTopbar>
  `#lead` reemplaza las migas (la ficha de venta pone «Volver a la búsqueda»).
-->
<template>
  <div class="listing-topbar">
    <div class="listing-topbar__lead">
      <slot name="lead">
        <VBreadcrumbs v-if="breadcrumbs?.length" :items="[...breadcrumbs]" class="pa-0" />
      </slot>
    </div>
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{ breadcrumbs?: ReadonlyArray<{ title: string; to?: string }> }>()
</script>

<style scoped>
.listing-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  margin-bottom: 12px;
}
.listing-topbar__lead {
  flex: 1 1 auto;
  min-width: 0;
}
.listing-topbar > :deep(.share-buttons) {
  flex: none;
}
</style>
