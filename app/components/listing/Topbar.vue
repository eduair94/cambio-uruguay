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
  `back`: la lista de la que se vino. En el teléfono «Volver a los resultados» toma el lugar de las migas,
  así arriba de la foto quedan dos renglones y no cuatro (reclamo del dueño, 27/12/2026: la foto empezaba
  a 292 px). En escritorio lo muestra `ListingSequenceNav`.
  En el teléfono las migas no repiten la página en la que se está: a 360 px la mandaba a otro renglón.
-->
<template>
  <div class="listing-topbar">
    <div class="listing-topbar__lead">
      <slot name="lead">
        <VBtn
          v-if="back"
          :to="back"
          variant="text"
          color="link"
          prepend-icon="mdi-arrow-left"
          class="cu-btn-flush listing-topbar__back"
          data-testid="listing-sequence-back"
          >Volver a los resultados</VBtn
        >
        <VBreadcrumbs
          v-if="breadcrumbs?.length"
          :items="[...breadcrumbs]"
          class="pa-0"
          :class="{ 'listing-topbar__crumbs--hidden': back }"
        />
      </slot>
    </div>
    <slot />
  </div>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  breadcrumbs?: ReadonlyArray<{ title: string; to?: string }>
  back?: RouteLocationRaw | null
}>()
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
.listing-topbar__back.v-btn {
  min-height: 48px;
  font-size: 1rem;
  /* En mayúsculas ocupaba dos renglones a 360 px. */
  letter-spacing: normal;
  text-transform: none;
}
@media (min-width: 600px) {
  .listing-topbar__back.v-btn {
    display: none;
  }
}
@media (max-width: 599.98px) {
  .listing-topbar {
    margin-bottom: 8px;
  }
  .listing-topbar__crumbs--hidden,
  .listing-topbar__lead :deep(.v-breadcrumbs > li:nth-last-child(-n + 2):not(:first-child)) {
    display: none;
  }
}
</style>
