<!--
  El asistente con IA adentro de una página: un botón que flota abajo a la derecha y abre el chat al
  lado (en el teléfono, abajo) SIN tapar la página ni bloquearla, porque lo que hace la IA pasa ahí.

  - `workspace` son las herramientas de esa página y sus instrucciones (`utils/assistantWorkspace.ts`).
  - El slot es el resumen que queda siempre a la vista arriba de la conversación: en el teléfono el
    panel tapa la mayor parte de la página.
  - El chat (y con él Puter) se carga recién al abrir la primera vez; al cerrar queda montado, con su
    conversación y su respuesta en curso.
  - NO usa `useOverlayHistory`: cada paso de la IA es una entrada del historial y ahí «Atrás» deshace
    ese paso. Se cierra con la cruz o con Esc.
-->
<template>
  <VBtn
    v-show="!open"
    ref="opener"
    class="assistant-fab"
    color="primary"
    size="large"
    rounded="pill"
    elevation="6"
    aria-haspopup="dialog"
    :aria-expanded="open"
    data-testid="assistant-bubble"
    @click="show"
  >
    <template #prepend><AssistantMark :size="22" /></template>
    {{ label }}
  </VBtn>
  <Transition name="assistant-panel">
    <section
      v-if="mounted"
      v-show="open"
      class="assistant-panel"
      role="dialog"
      :aria-labelledby="titleId"
      data-testid="assistant-panel"
      @keydown.esc="hide"
    >
      <DialogHeader
        ref="header"
        :title="title"
        :title-id="titleId"
        close-label="Cerrar el asistente"
        @close="hide"
      />
      <div v-if="$slots.default" class="assistant-panel__status"><slot /></div>
      <LazyAssistantChat :workspace="workspace" />
    </section>
  </Transition>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { AssistantWorkspace } from '~/utils/assistantWorkspace'

defineProps<{ workspace: AssistantWorkspace; label: string; title: string }>()
const open = defineModel<boolean>('open', { default: false })

const titleId = useId()
const mounted = ref(false)
const opener = ref<ComponentPublicInstance | null>(null)
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

async function show() {
  mounted.value = true
  open.value = true
  await nextTick()
  header.value?.focus({ preventScroll: true })
}
async function hide() {
  open.value = false
  await nextTick()
  ;(opener.value?.$el as HTMLElement | undefined)?.focus({ preventScroll: true })
}
</script>

<style scoped>
/* Debajo del cajón de navegación y de su velo, como las demás barras fijas. */
.assistant-fab,
.assistant-panel {
  position: fixed;
  z-index: 1003;
}
.assistant-fab {
  inset-inline-end: calc(16px + env(safe-area-inset-right, 0px));
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
}
/* El anuncio de anclaje de Google ocupa el borde de abajo y va por encima de todo. */
:root:has(ins.adsbygoogle[data-anchor-status='displayed']) .assistant-fab {
  bottom: calc(120px + env(safe-area-inset-bottom, 0px));
}
.assistant-panel {
  inset: auto 0 0;
  display: flex;
  flex-direction: column;
  height: 64dvh;
  border-top: 1px solid var(--cu-panel-stroke);
  border-radius: 16px 16px 0 0;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.24);
  overflow: hidden;
}
.assistant-panel__status {
  flex-shrink: 0;
  padding: var(--cu-space-2) var(--cu-space-4);
  border-bottom: 1px solid var(--cu-panel-stroke);
}
@media (min-width: 960px) {
  .assistant-panel {
    inset-block: calc(var(--cu-header-offset) + var(--cu-space-3)) var(--cu-space-4);
    inset-inline: auto var(--cu-space-4);
    width: 400px;
    height: auto;
    border: 1px solid var(--cu-panel-stroke);
    border-radius: 16px;
    transition: top var(--cu-header-motion);
  }
}
.assistant-panel-enter-active,
.assistant-panel-leave-active {
  transition:
    transform 0.2s ease-out,
    opacity 0.2s ease-out;
}
.assistant-panel-enter-from,
.assistant-panel-leave-to {
  transform: translateY(16px);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .assistant-panel-enter-active,
  .assistant-panel-leave-active {
    transition: none;
  }
}
</style>
