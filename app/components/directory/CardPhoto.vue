<!--
  La foto de una tarjeta de catálogo. Con `quickView`, un toque común abre la vista rápida (galería y
  datos, docs/app/MODO_REPASO.md) y el título sigue llevando a la ficha. El enlace queda en el href:
  un clic con Ctrl, Shift, Cmd o el botón del medio, y los buscadores, van a la ficha (o al aviso
  original, en un catálogo sin ficha propia) como siempre.

  La clase y el resto de los atributos van al enlace; la foto, en el slot.
-->
<template>
  <NuxtLink v-if="to" v-slot="{ href }" :to="to" custom>
    <a
      v-bind="$attrs"
      :href="href"
      :aria-label="label"
      :aria-haspopup="quickView ? 'dialog' : undefined"
      @click="onClick($event, href)"
      ><slot
    /></a>
  </NuxtLink>
  <a
    v-else
    v-bind="$attrs"
    :href="href"
    target="_blank"
    rel="nofollow noopener"
    :aria-label="label"
    :aria-haspopup="quickView ? 'dialog' : undefined"
    @click="onClick($event)"
    ><slot
  /></a>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    title: string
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
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: { quick: 'Fotos y datos de {title}' },
    en: { quick: 'Photos and details of {title}' },
    pt: { quick: 'Fotos e dados de {title}' },
  },
})
const label = computed(() => (props.quickView ? t('quick', { title: props.title }) : props.title))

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
