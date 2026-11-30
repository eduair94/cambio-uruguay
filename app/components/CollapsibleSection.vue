<!--
  El plegable del sitio: UN bloque que se abre y se cierra, sobre VExpansionPanels de Vuetify.

  Desde el 2026-11-30 todo lo plegable del sitio es un VExpansionPanel (DESIGN.md, «Collapsibles»):
  hasta ese día convivían 60 <details> hechos a mano, cada uno con su triángulo, su borde y su
  animación (o sin animación), al lado de 140 acordeones de Vuetify. Este componente es el atajo
  para el caso de un solo bloque; una lista de preguntas usa VExpansionPanels directo, un panel por
  pregunta. El aspecto (borde fino, 12 px, flecha que gira, alto parejo abierto y cerrado) es el
  mismo en los dos porque vive en la hoja global (`assets/css/collapsibles.css`, capa
  `vuetify-overrides.cu-panels`) y en `utils/vuetifyDefaults.ts`, no acá.

  `eager` por defecto: el contenido viaja en el HTML del servidor aunque el panel arranque cerrado,
  como viajaba el de un <details>. Lo que se pierde frente al <details> y está aceptado: abrir antes
  de que la página hidrate, y que el buscador del navegador despliegue un panel cerrado.

  Uso:
    <CollapsibleSection :title="t('costos')" icon="mdi-cash" v-model:open="abierto">…</CollapsibleSection>
    <CollapsibleSection open><template #title>…</template>…</CollapsibleSection>
-->
<template>
  <VExpansionPanels v-model="panel" class="cu-collapsible" :static="static">
    <VExpansionPanel :value="PANEL" :eager="eager">
      <VExpansionPanelTitle :class="titleClass">
        <span class="cu-collapsible__title">
          <VIcon
            v-if="icon"
            :icon="icon"
            size="20"
            class="cu-collapsible__icon"
            aria-hidden="true"
          />
          <slot name="title">{{ title }}</slot>
        </span>
      </VExpansionPanelTitle>
      <VExpansionPanelText>
        <slot />
      </VExpansionPanelText>
    </VExpansionPanel>
  </VExpansionPanels>
</template>

<script setup lang="ts">
const PANEL = 'cu-collapsible'

withDefaults(
  defineProps<{
    /** Texto del encabezado; el slot `title` lo reemplaza cuando hace falta marcado. */
    title?: string
    /** Ícono mdi a la izquierda del encabezado. */
    icon?: string
    /** El contenido va en el HTML del servidor aunque arranque cerrado. Sólo `false` para
     *  contenido caro que nadie busca (un mapa, un gráfico). */
    eager?: boolean
    /** Encabezado de alto fijo (sin crecer al abrir). Ya es el aspecto global; se deja por
     *  compatibilidad con la prop de Vuetify. */
    static?: boolean
    titleClass?: string | string[] | Record<string, boolean>
  }>(),
  { title: '', icon: '', eager: true, static: false, titleClass: undefined }
)

/** Abierto o cerrado; `v-model:open` para leerlo o manejarlo desde la página. */
const open = defineModel<boolean>('open', { default: false })

const panel = computed<string | null>({
  get: () => (open.value ? PANEL : null),
  set: value => {
    open.value = value === PANEL
  },
})
</script>

<style scoped>
.cu-collapsible__title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.cu-collapsible__icon {
  flex-shrink: 0;
  opacity: 0.8;
}
</style>
