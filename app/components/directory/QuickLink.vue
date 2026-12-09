<!--
  Un enlace de tarjeta de catálogo que, con `quickView`, abre la vista rápida en vez de navegar
  (docs/app/MODO_REPASO.md). Lo usan la foto (`CardPhoto.vue`) y el título que cubre la tarjeta: desde
  el 9/12/2026 tocar cualquier parte de la tarjeta abre la vista rápida, y la ficha es un paso que
  se da desde ahí («Ver ficha completa»).

  El enlace queda en el href: un clic con Ctrl, Shift, Cmd o el botón del medio, y los buscadores,
  van a la ficha (o al aviso original, en un catálogo sin ficha propia) como siempre.

  La clase y el resto de los atributos van al enlace.
-->
<template>
  <NuxtLink v-if="to" v-slot="{ href: internal }" :to="to" custom>
    <a
      v-bind="$attrs"
      :href="internal"
      :aria-haspopup="quickView ? 'dialog' : undefined"
      @click="onClick($event, internal)"
      ><slot
    /></a>
  </NuxtLink>
  <a
    v-else
    v-bind="$attrs"
    :href="href ?? undefined"
    target="_blank"
    rel="nofollow noopener"
    :aria-haspopup="quickView ? 'dialog' : undefined"
    @click="onClick($event)"
    ><slot
  /></a>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** La ficha propia, ya con el prefijo del idioma. */
    to?: string | null
    /** Sin ficha propia: el aviso original, que abre en otra pestaña. */
    href?: string | null
    quickView?: boolean
  }>(),
  { to: null, href: null, quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const router = useRouter()

/** Un toque común abre la vista rápida; con una tecla o el botón del medio, el enlace. */
function onClick(event: MouseEvent, internal?: string) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (props.quickView) {
    event.preventDefault()
    emit('quick-view')
  } else if (internal) {
    event.preventDefault()
    void router.push(internal)
  }
}
</script>
