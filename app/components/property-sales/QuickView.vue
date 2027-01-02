<!--
  La vista rápida de un aviso de venta, sin salir de la lista (docs/app/MODO_REPASO.md), sobre la
  de todos los catálogos (components/directory/ReviewQuickView.vue). Lo que se lee ya vino con la
  lista y se pinta al instante (utils/propertySaleQuickView.ts); lo único que se pide es la galería,
  con el mismo pedido y el mismo caché que el visor de fotos (composables/usePropertyGalleries.ts),
  y si hay un teléfono del anunciante para revelar con un clic (components/property/PhoneReveal.vue).

  Se carga recién la primera vez que alguien la abre (LazyPropertySalesQuickView).
-->
<template>
  <DirectoryReviewQuickView :review="review" :model="model" :offset="offset">
    <!-- El teléfono del anunciante con un clic, si lo tenemos (una pregunta a /exists por aviso). -->
    <template #default="{ item }">
      <PropertyPhoneReveal
        v-if="!item.closed"
        probe
        operation="sale"
        :property-key="item.key"
        :title="item.title"
        :publishers="[item]"
        heading-tag="h3"
      />
      <DirectoryAdvertFacts :facts="item.advert" :closed="!!item.closed" />
    </template>
  </DirectoryReviewQuickView>
</template>

<script setup lang="ts">
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import type { PropertySaleAreaBasis, PropertySaleSummary } from '~/utils/propertySales'
import { propertySalePath } from '~/utils/propertySales'
import { propertySaleQuickView } from '~/utils/propertySaleQuickView'
import { propertySalesMessages } from '~/utils/propertySalesMessages'
import { propertySalePhotoRefs } from '~/utils/propertySalesPhotos'

const props = defineProps<{
  review: DirectoryReview<PropertySaleSummary>
  /** Cuántos avisos hay antes del primero cargado (páginas anteriores). */
  offset: number
  areaBasis: PropertySaleAreaBasis
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const localePath = useLocalePath()
const { load, cached, real } = usePropertyGalleries()

const source = (property: PropertySaleSummary) => ({ kind: 'sale' as const, key: property.key })
watch(
  () => props.review.currentItem.value,
  next => {
    // Sin la galería quedan la portada de la lista: la vista rápida sigue sirviendo.
    if (next) void load(source(next))
  },
  { immediate: true }
)

function model(property: PropertySaleSummary) {
  const cover = propertySalePhotoRefs(property)
  const gallery = cached(source(property))
  return propertySaleQuickView(property, {
    t: (key, values, plural) =>
      plural === undefined ? t(key, values ?? {}) : t(key, values ?? {}, plural),
    locale: locale.value,
    areaBasis: props.areaBasis,
    // La galería de la ficha empieza por la misma portada: sólo agrega fotos.
    photos: real(gallery && gallery.length >= cover.length ? gallery : cover),
    detailTo: localePath(propertySalePath(property.key)),
  })
}
</script>
