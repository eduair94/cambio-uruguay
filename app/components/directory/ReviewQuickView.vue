<!--
  La vista rápida de un catálogo con modo repaso (docs/app/MODO_REPASO.md): recorre la lista de
  `useDirectoryReview` y pinta cada aviso con el `model` del catálogo sobre la cáscara común
  (components/directory/QuickView.vue). Lo que cambia de un catálogo a otro es sólo el modelo
  (título, fotos, precio, datos) y, si hace falta, un bloque propio en el slot.

  Lo demás que la cáscara acepta (`loading`, `start-photo`…) y sus eventos (`detail`, `closed`)
  pasan de largo.
-->
<template>
  <DirectoryQuickView
    v-if="item && view"
    :open="review.index.value !== null"
    v-bind="view"
    :review="review.feed"
    :saved="review.isSaved(review.keyOf(item))"
    :saved-count="review.savedCount.value"
    :last-action="review.lastAction.value"
    :ended="review.ended.value"
    :position="offset + position + 1"
    :total="review.total.value"
    :has-prev="position > 0"
    :has-next="position < review.visible.value.length - 1"
    @update:open="open => !open && (review.current.value = null)"
    @prev="move(-1)"
    @next="move(1)"
    @save="review.save"
    @hide="review.hide"
    @undo="review.undoLast"
    @show-saved="review.showSaved"
  >
    <slot :item="item" />
  </DirectoryQuickView>
</template>

<script setup lang="ts" generic="T">
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import type { QuickViewModel } from '~/utils/directoryQuickView'

const props = withDefaults(
  defineProps<{
    review: DirectoryReview<T>
    /** Cómo se ve cada aviso en la vista rápida. */
    model: (item: T) => QuickViewModel
    /** Cuántos avisos hay antes del primero cargado (páginas anteriores). */
    offset?: number
  }>(),
  { offset: 0 }
)

// El último aviso abierto queda dibujado, y en su lugar de la lista, mientras el diálogo se cierra.
const shown = shallowRef<T | null>(null)
const position = ref(0)
// La posición se sigue aparte: ocultar el aviso de antes mueve al abierto sin cambiarlo.
watch(
  () => [props.review.currentItem.value, props.review.index.value] as const,
  ([next, index]) => {
    if (next === null || index === null) return
    shown.value = next
    position.value = index
  },
  { immediate: true }
)
const item = computed(() => shown.value)
const view = computed(() => (item.value === null ? null : props.model(item.value)))

function move(step: number) {
  const index = props.review.index.value
  if (index === null) return
  const next = index + step
  if (next >= 0 && next < props.review.visible.value.length) props.review.index.value = next
}
</script>
