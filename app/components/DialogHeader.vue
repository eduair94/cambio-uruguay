<!--
  El encabezado de todo popup del sitio: título, lo que haga falta al lado y la cruz.

  Regla del dueño (2026-12-03): el encabezado NUNCA tiene el mismo fondo que el cuerpo. El color vive
  en `assets/css/dialogs.css` (`.cu-dialog-tone`), uno por tema, y `tests/unit/dialogHeader.test.ts`
  falla si un archivo abre un popup sin este componente ni esa clase. Su borde izquierdo es el mismo
  del cuerpo (`--cu-dialog-gutter`), así título, textos y campos arrancan en la misma vertical.

  Uso:
    <DialogHeader :title="t('x')" :title-id="id" :close-label="t('close')" @close="open = false" />
  `ref` expone `focus()`, para `@after-enter` de VDialog.
  `compact`: el de un menú anclado (VMenu), más bajo y con el título al tamaño del texto.
-->
<template>
  <header
    class="cu-dialog-header cu-dialog-tone"
    :class="{ 'cu-dialog-header--back': backLabel, 'cu-dialog-header--compact': compact }"
  >
    <VBtn
      v-if="backLabel"
      icon="mdi-arrow-left"
      variant="text"
      :aria-label="backLabel"
      @click="emit('back')"
    />
    <VIcon v-if="icon" :icon="icon" size="24" aria-hidden="true" />
    <h2 :id="titleId" ref="heading" tabindex="-1" class="cu-block-title">{{ title }}</h2>
    <slot />
    <VBtn
      v-if="closeLabel"
      icon="mdi-close"
      variant="text"
      :aria-label="closeLabel"
      :disabled="disabled"
      @click="emit('close')"
    />
  </header>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    /** Para el `aria-labelledby` del diálogo. */
    titleId?: string
    icon?: string
    /** El nombre de la cruz. Sin esto no hay cruz: es de un popup que pregunta y cuyo pie ya trae
     *  «Cancelar»; con las dos cosas había dos botones del mismo nombre haciendo lo mismo. */
    closeLabel?: string
    /** El nombre de la flecha de volver, para un popup de dos pasos. */
    backLabel?: string
    disabled?: boolean
    /** El encabezado de un menú anclado: 52 px y título de 1rem en lugar de 64 px y 1,25rem. */
    compact?: boolean
  }>(),
  {
    titleId: undefined,
    icon: '',
    closeLabel: '',
    backLabel: '',
    disabled: false,
    compact: false,
  }
)
const emit = defineEmits<{ close: []; back: [] }>()
const heading = ref<HTMLElement | null>(null)
defineExpose({ focus: (options?: FocusOptions) => heading.value?.focus(options) })
</script>
