<!--
  La imagen dentro de la foto de una tarjeta de aviso (`cu-listing-card__photo`): la foto, o el ícono
  del rubro cuando el aviso no trae una o la suya no carga. Hasta el 22/12/2026 ocho tarjetas llevaban
  su copia, y ninguna veía la foto que falla ANTES de hidratar (las de Facebook vencen a los ~4 días):
  quedaba la imagen rota del navegador, que en una foto grande es lo primero que se mira.

  `whole`: entera sobre blanco, para lo que una tienda fotografía suelto (una pieza, una máquina, un
  panel). `eager`: las primeras de la lista, que están en la primera pantalla.
-->
<template>
  <img
    v-if="src && !failed"
    ref="image"
    :class="whole ? 'cu-listing-card__whole' : 'cu-cover'"
    :src="src"
    :alt="alt"
    :loading="eager ? 'eager' : 'lazy'"
    :fetchpriority="eager ? 'high' : undefined"
    width="480"
    height="360"
    referrerpolicy="no-referrer"
    @error="failed = true"
  />
  <span v-else class="cu-listing-card__nophoto"><VIcon :icon="icon" size="40" /></span>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    src?: string | null
    alt: string
    /** El ícono del rubro, para el aviso sin foto. */
    icon: string
    whole?: boolean
    eager?: boolean
  }>(),
  { src: null, whole: false, eager: false }
)
const image = ref<HTMLImageElement | null>(null)
const failed = ref(false)
onMounted(() => {
  if (image.value?.complete && !image.value.naturalWidth) failed.value = true
})
watch(
  () => props.src,
  () => (failed.value = false)
)
</script>
