<!--
  La imagen dentro de la foto de una tarjeta de aviso (`cu-listing-card__photo`): la foto, o el ícono
  del rubro cuando el aviso no trae una o la suya no carga. Hasta el 22/12/2026 ocho tarjetas llevaban
  su copia, y ninguna veía la foto que falla ANTES de hidratar (las de Facebook vencen a los ~4 días):
  quedaba la imagen rota del navegador, que en una foto grande es lo primero que se mira.

  `whole`: entera sobre blanco, para lo que una tienda fotografía suelto (una pieza, una máquina, un
  panel). `backup`: otra foto de lo mismo, para cuando la primera falta o no carga. `eager`: las primeras de la lista, que están en la primera pantalla.
-->
<template>
  <img
    v-if="shown && !failed"
    ref="image"
    :class="whole ? 'cu-listing-card__whole' : 'cu-cover'"
    :src="shown"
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
    backup?: string | null
    alt: string
    /** El ícono del rubro, para el aviso sin foto. */
    icon: string
    whole?: boolean
    eager?: boolean
  }>(),
  { src: null, backup: null, whole: false, eager: false }
)
/** No cargó ninguna: se ve el ícono, así que no hay foto que explicar. */
const emit = defineEmits<{ dead: [] }>()
const image = ref<HTMLImageElement | null>(null)
/** Se está viendo `backup`: quien muestra un aviso lo dice, porque no es su foto. */
const swapped = defineModel<boolean>('swapped', { default: false })
const shown = computed(() => (swapped.value && props.backup) || props.src || props.backup)
const failed = useImageFallback(image, () => shown.value)
watch(failed, bad => {
  if (!bad) return
  if (props.src && props.backup && !swapped.value) swapped.value = true
  else emit('dead')
})
watch(
  () => props.src,
  () => (swapped.value = false)
)
</script>
