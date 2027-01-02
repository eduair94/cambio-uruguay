<!--
  La vista rápida de un catálogo con modo repaso (docs/app/MODO_REPASO.md): recorre la lista de
  `useDirectoryReview` y pinta cada aviso con el `model` del catálogo sobre la cáscara común
  (components/directory/QuickView.vue). Lo que cambia de un catálogo a otro es sólo el modelo
  (título, fotos, precio, datos) y, si hace falta, un bloque propio en el slot.

  El nombre del directorio de `useDirectoryReview` es también el de «Avisarme si se vende»
  (`LISTING_WATCH_FEEDS`): ventas o alquileres no están en esa lista y no ofrecen el botón.

  Lo demás que la cáscara acepta (`loading`, `start-photo`…) y sus eventos (`detail`, `closed`)
  pasan de largo.
-->
<template>
  <DirectoryQuickView
    v-if="item && view"
    :open="review.index.value !== null"
    v-bind="view"
    :review="review.feed"
    :watch-feed="closed ? null : review.feed"
    :text-of="textOf"
    :saved="review.isSaved(review.keyOf(item))"
    :saved-count="review.savedCount.value"
    :last-action="review.lastAction.value"
    :ended="review.ended.value"
    :position="offset + position + 1"
    :total="review.total.value"
    :has-prev="position > 0"
    :has-next="position < review.visible.value.length - 1"
    @update:open="open => !open && review.close()"
    @prev="review.step(-1)"
    @next="review.step(1)"
    @save="review.save"
    @hide="review.hide"
    @undo="review.undoLast"
    @show-saved="review.showSaved"
  >
    <template v-if="$slots.actions" #actions><slot name="actions" :item="item" /></template>
    <!-- El teléfono que el vendedor escribió en su aviso, si lo tenemos. Un catálogo con bloques
         propios pone el suyo (autos, ventas). -->
    <template #contact>
      <slot name="contact" :item="item">
        <DirectoryAdvertPhone
          v-if="!$slots.default && !closed && view.noun !== 'business'"
          :href="view.externalHref"
          :title="view.title"
          heading-tag="h3"
        />
      </slot>
    </template>
    <slot :item="item" />
    <!-- Un bloque más, sin reemplazar lo de arriba. -->
    <slot name="details" :item="item" />
    <DirectoryInterest
      v-if="interest"
      :directory="interest"
      :item="review.keyOf(item)"
      :links="[view.externalHref]"
      heading-tag="h3"
    />
  </DirectoryQuickView>
</template>

<script setup lang="ts" generic="T">
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import { closedQuickView } from '~/utils/closedQuickView'
import type { MaybeClosed } from '~/utils/closedScope'
import type { QuickViewModel } from '~/utils/directoryQuickView'
import { mostViewedFeed } from '~/utils/mostViewed'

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
// En una página de lo que ya no se ofrece, qué pasó va adelante y nadie ofrece llamar ni seguirlo.
const closed = useClosed()
const { locale } = useI18n()
/** «Cuánto se mira», que también cuenta esta visita: sólo con la vista abierta y de algo en venta. */
const interest = computed(() =>
  closed || item.value === null || props.review.index.value === null
    ? null
    : mostViewedFeed(props.review.feed, item.value)
)
/** Un aviso que su dueño retiró no muestra lo que había escrito. */
const textOf = computed(() => {
  if (item.value === null) return null
  const row = item.value as MaybeClosed & { category?: unknown }
  const source = { feed: props.review.feed, id: props.review.keyOf(item.value) }
  return row.closed?.state !== 'removed' &&
    descriptionExpected(source.feed, source.id, row.category)
    ? source
    : null
})
const view = computed(() => {
  if (item.value === null) return null
  const model = props.model(item.value)
  const info = (item.value as MaybeClosed).closed
  return closed && info ? closedQuickView(model, info, closed.rubro, locale.value) : model
})
</script>
