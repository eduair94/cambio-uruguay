<!--
  El «paso a paso» del sitio: una secuencia numerada sobre VTimeline de Vuetify.

  Desde el 2026-12-01 todo paso a paso es este componente (DESIGN.md, «Step lists»). Hasta ese día
  cada página dibujaba su `<ol>` con la numeración del navegador, pegada al margen y sin nada que
  uniera un paso con el siguiente; el dueño lo reportó en «Cómo cambiar en Prex» («queda
  horrible») y pidió uno solo para todas las secciones parecidas.

  Cada paso es un punto numerado en Action Blue sobre una línea fina: el número informa (el orden
  importa), la línea dice que es una secuencia. El texto va a la medida de lectura. La lista sigue
  siendo una lista para un lector de pantalla (`role="list"` / `listitem`) y el número está en el
  texto del punto, no sólo en la posición.

  Dos formas:
    <StepList :steps="['Pedí la cuenta…', { title: 'Cargá saldo', text: '…' }]" />
    <StepList>
      <StepListItem :n="1">Pedí la cuenta en <a href="…">la web</a>.</StepListItem>
      <StepListItem :n="2" title="Cargá saldo">…</StepListItem>
    </StepList>
  Un paso suelto de una lista que no es un paso a paso (un ranking, fuentes) sigue siendo <ol>.
-->
<template>
  <VTimeline
    class="step-list"
    side="end"
    align="start"
    density="compact"
    line-thickness="1"
    truncate-line="both"
    role="list"
  >
    <template v-if="steps">
      <StepListItem
        v-for="(step, index) in steps"
        :key="index"
        :n="start + index"
        :title="typeof step === 'string' ? undefined : step.title"
        :title-tag="titleTag"
      >
        <ProseText v-if="typeof step === 'string'" class="mb-0" :text="step" />
        <ProseText v-else-if="step.text" class="mb-0" :text="step.text" />
      </StepListItem>
    </template>
    <slot v-else />
  </VTimeline>
</template>

<script setup lang="ts">
import { VTimeline } from 'vuetify/components'

export type StepListStep = string | { title?: string; text?: string }

withDefaults(
  defineProps<{
    /** Los pasos como datos; sin esto, el slot lleva <StepListItem> escritos a mano. */
    steps?: readonly StepListStep[]
    /** Número del primer paso, para una secuencia que sigue a otra. */
    start?: number
    /** Etiqueta del título de cada paso en la forma de datos (`h3` si son encabezados). */
    titleTag?: 'span' | 'h2' | 'h3' | 'h4'
  }>(),
  { steps: undefined, start: 1, titleTag: 'span' }
)
</script>

<style scoped>
/* La línea, quieta: el borde del sitio, no un color. */
.step-list :deep(.v-timeline-divider__after),
.step-list :deep(.v-timeline-divider__before) {
  background: rgba(var(--v-border-color), var(--v-border-opacity));
}

/* 16px entre pasos: cada uno se lee aparte, la línea los une. */
.step-list.v-timeline--vertical {
  row-gap: 0;
}
.step-list :deep(.v-timeline-item__body) {
  padding-block-end: 16px;
  padding-inline-start: 12px;
}
.step-list :deep(.v-timeline-item:last-child .v-timeline-item__body) {
  padding-block-end: 0;
}
</style>
