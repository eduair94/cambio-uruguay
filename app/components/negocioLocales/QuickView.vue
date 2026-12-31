<!--
  La vista rápida de un local (docs/app/MODO_REPASO.md): la de todos los directorios, con Anterior y Siguiente, Ocultar,
  Guardar y las cartas. Lo propio es el bloque de las cuentas. Las fotos que faltan salen de la ficha del alquiler.
-->
<template>
  <LazyDirectoryReviewQuickView
    v-if="review.used.value"
    :review="review"
    :model="model"
    :offset="offset"
  >
    <template #default="{ item }">
      <NegocioLocalesAccounts :key="item.id" :premise="item" />
    </template>
  </LazyDirectoryReviewQuickView>
  <DirectorySavedPanel
    v-if="review.marks"
    :open="review.savedOpen.value"
    :marks="review.marks"
    icon="mdi-storefront-outline"
    @update:open="review.setSavedOpen"
  />
</template>

<script setup lang="ts">
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import type { PremiseCard } from '~/utils/negocioLocales'
import { premisePath, premiseQuickView } from '~/utils/negocioLocalesQuickView'

const props = withDefaults(
  defineProps<{
    review: DirectoryReview<PremiseCard>
    /** Cuántos locales hay antes del primero cargado (páginas anteriores). */
    offset?: number
  }>(),
  { offset: 0 }
)
const localePath = useLocalePath()
const { load, cached, real } = usePropertyGalleries()

const source = ({ key }: PremiseCard) => (key ? { kind: 'rental' as const, key } : null)
watch(
  () => props.review.currentItem.value,
  premise => {
    const from = premise && source(premise)
    // Si no llega, queda la foto de la lista.
    if (from) void load(from)
  },
  { immediate: true }
)
function model(premise: PremiseCard) {
  const path = premisePath(premise)
  return premiseQuickView(premise, {
    photos: real(cached(source(premise)) ?? []),
    detailTo: path && localePath(path),
  })
}
</script>
