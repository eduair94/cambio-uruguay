<!--
  La miniatura de un artículo del SIPC: un botón con la foto que abre el popup del artículo
  (`PreciosArticleDialog`). Tamaño fijo en el HTML para que la tabla no salte cuando cargan, carga
  perezosa, y un ícono de canasta cuando el artículo no trae foto o el origen no la tiene (2 de 212
  el 2026-12-17).

    <PreciosArticleThumb :image="row.image" :name="row.name" @open="openArticle(row)" />
-->
<template>
  <VBtn
    class="precios-thumb"
    :class="{ 'precios-thumb--empty': !showPhoto }"
    :width="size"
    :height="size"
    min-width="0"
    variant="flat"
    rounded="lg"
    :ripple="false"
    :aria-label="`Ver la foto y el detalle de ${name}`"
    aria-haspopup="dialog"
    @click="emit('open')"
  >
    <img
      v-if="showPhoto"
      ref="photo"
      :src="src!"
      alt=""
      :width="size"
      :height="size"
      loading="lazy"
      decoding="async"
      @error="failed = true"
    />
    <VIcon v-else icon="mdi-basket-outline" :size="Math.round(size * 0.5)" aria-hidden="true" />
  </VBtn>
</template>

<script setup lang="ts">
import { preciosPhotoSrc } from '~/utils/preciosStores'

const props = withDefaults(defineProps<{ image?: string | null; name: string; size?: number }>(), {
  image: null,
  size: 48,
})
const emit = defineEmits<{ open: [] }>()

const src = computed(() => preciosPhotoSrc(props.image))
const failed = ref(false)
const showPhoto = computed(() => Boolean(src.value) && !failed.value)
watch(src, () => {
  failed.value = false
})

// Una foto que falló antes de hidratar no dispara `@error` en el navegador: se mira al montar.
const photo = ref<HTMLImageElement | null>(null)
onMounted(() => {
  const img = photo.value
  if (img?.complete && img.naturalWidth === 0) failed.value = true
})
</script>

<style scoped>
.precios-thumb {
  flex: none;
  padding: 2px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  /* Las fotos del SIPC son productos sobre blanco: en el tema oscuro también van sobre blanco. */
  background: #fff;
  overflow: hidden;
  cursor: zoom-in;
  transition: border-color 160ms ease;
}
.precios-thumb :deep(.v-btn__content) {
  inline-size: 100%;
  block-size: 100%;
  justify-content: center;
}
.precios-thumb:hover,
.precios-thumb:focus-visible {
  border-color: rgb(var(--v-theme-primary));
}
.precios-thumb img {
  inline-size: 100%;
  block-size: 100%;
  object-fit: contain;
  display: block;
}
.precios-thumb--empty {
  background: rgba(var(--v-theme-on-surface), 0.04);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  cursor: pointer;
}
</style>
