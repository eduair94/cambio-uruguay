<!--
  Lo que un catálogo con modo repaso suma a su página (docs/app/MODO_REPASO.md): la vista rápida
  (se descarga recién la primera vez que alguien toca una foto) y la lista de lo guardado. La página
  pone `useDirectoryReview`, la foto de cada tarjeta con `quick-view`, «Ocultaste N avisos» arriba de
  la grilla y «Guardados (n)» donde le quede bien.

  Un catálogo con bloques propios en la vista rápida (autos) o con favoritos propios (ventas) usa
  `DirectoryReviewQuickView` directamente.

  También monta el diálogo de alertas: «Avisarme si se vende» de la vista rápida lo abre, y sin
  quien lo dibuje el botón no haría nada. Una página que ya lo monta para su propia alerta de
  búsqueda (motos) apaga el de acá con `:alert-host="false"`, para que no haya dos.
-->
<template>
  <LazyDirectoryReviewQuickView
    v-if="review.used.value"
    :review="review"
    :model="model"
    :offset="offset"
  >
    <template v-if="$slots.actions" #actions="{ item }">
      <slot name="actions" :item="item" />
    </template>
    <template v-if="$slots.details" #details="{ item }">
      <slot name="details" :item="item" />
    </template>
  </LazyDirectoryReviewQuickView>
  <RentalAlertDialogHost v-if="alertHost" />
  <DirectorySavedPanel
    v-if="review.marks"
    :open="review.savedOpen.value"
    :marks="review.marks"
    :item-to="itemTo"
    :icon="icon"
    :compare="compare"
    :states="review.availability?.states.value"
    @update:open="review.setSavedOpen"
  />
</template>

<script setup lang="ts" generic="T">
import type { RouteLocationRaw } from 'vue-router'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import type { QuickViewModel } from '~/utils/directoryQuickView'

withDefaults(
  defineProps<{
    review: DirectoryReview<T>
    /** Cómo se ve cada aviso en la vista rápida. */
    model: (item: T) => QuickViewModel
    /** Cuántos avisos hay antes del primero cargado (páginas anteriores). */
    offset?: number
    /** La ficha de un guardado, sin el prefijo del idioma; sin ficha, el aviso original. */
    itemTo?: ((key: string) => string) | null
    /** El ícono de un guardado sin foto. */
    icon?: string
    /** El comparador del catálogo, si tiene. */
    compare?: { limit: number; location: (keys: string[]) => RouteLocationRaw } | null
    /** Monta el diálogo de alertas; apagado en la página que ya lo monta. */
    alertHost?: boolean
  }>(),
  { offset: 0, itemTo: null, icon: 'mdi-image-outline', compare: null, alertHost: true }
)
</script>
