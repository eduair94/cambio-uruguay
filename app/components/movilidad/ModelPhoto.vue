<!--
  La foto grande de la ficha de un modelo (monopatines y bicicletas eléctricas): al tocarla se abre
  a pantalla completa. Era una imagen suelta de 160 px en el teléfono y la gente la tocaba para
  verla mejor sin que pasara nada (Clarity, 27/12/2026). El crédito enlaza el aviso de donde salió.
-->
<template>
  <div>
    <button
      type="button"
      class="model-photo"
      :aria-label="$t('photoViewer.openPhoto', { n: 1, total: 1 })"
      @click="open = true"
    >
      <img :src="src" :alt="name" width="280" height="280" fetchpriority="high" decoding="async" />
    </button>
    <LazyMediaPhotoViewer v-if="photos.length" v-model="open" :photos="photos" :title="name" />
  </div>
</template>

<script setup lang="ts">
import type { PhotoViewerMedia } from '~/utils/photoViewer'
import type { MonopatinModelOffer } from '~/utils/monopatinModelos'

const props = defineProps<{ src: string; name: string; offers: MonopatinModelOffer[] }>()

const open = ref(false)
const photos = computed<PhotoViewerMedia[]>(() => {
  const offer = props.offers.find(o => o.image === props.src) ?? props.offers[0]
  if (!offer) return []
  return [
    {
      url: props.src,
      alt: props.name,
      sourceName: offer.sellerName || 'Mercado Libre',
      sourceUrl: offer.url,
    },
  ]
})
</script>

<style scoped>
.model-photo {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.model-photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
