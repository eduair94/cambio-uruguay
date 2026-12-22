<!--
  Un paso de <StepList>: punto numerado en Action Blue y el texto a la medida de lectura.
  El número se escribe (`:n="2"`): en el HTML del servidor tiene que estar el mismo que ve la página.
-->
<template>
  <VTimelineItem
    class="step-list__item"
    :dot-color="dotColor"
    size="small"
    fill-dot
    role="listitem"
  >
    <template #icon>
      <span class="step-list__number">{{ n }}</span>
    </template>
    <div class="step-list__body">
      <component :is="titleTag" v-if="title" class="step-list__title">{{ title }}</component>
      <div class="step-list__text"><slot /></div>
    </div>
  </VTimelineItem>
</template>

<script setup lang="ts">
import { VTimelineItem } from 'vuetify/components'

withDefaults(
  defineProps<{
    /** El número del paso. */
    n: number
    /** Título corto del paso, en negrita arriba del texto. */
    title?: string
    /** `h3` (o el nivel que toque) cuando el título del paso es un encabezado de la página: así
     *  sigue en el índice de títulos que leen buscadores y lectores de pantalla. */
    titleTag?: 'span' | 'h2' | 'h3' | 'h4'
    /** Color del punto: `primary` siempre, salvo un paso que avisa algo (`warning`). El texto
     *  del paso dice por qué; el color sólo lo acompaña. */
    dotColor?: 'primary' | 'warning' | 'error' | 'success'
  }>(),
  { title: undefined, titleTag: 'span', dotColor: 'primary' }
)
</script>

<style scoped>
.step-list__number {
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  /* Hereda el `on-*` que Vuetify le pone al punto con su color: blanco sobre Action Blue, tinta
     oscura sobre el ámbar de un paso que avisa. */
  color: inherit;
}

/* La primera línea de texto a la altura del número (punto de 24px, texto a 1.5). */
.step-list__body {
  /* Una URL larga en un paso ensanchaba la lista entera en el celular. */
  min-width: 0;
  overflow-wrap: anywhere;
  max-width: 72ch;
  padding-top: 1px;
  line-height: 1.5;
}
/* Igual como span o como encabezado: el nivel es semántica, no tamaño. */
.step-list__title {
  display: block;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.5;
}
.step-list__title + .step-list__text {
  margin-top: 4px;
}
/* Lo que un paso trae adentro (un párrafo, una lista corta) sin el margen del navegador. */
.step-list__text > :deep(:first-child) {
  margin-top: 0;
}
.step-list__text > :deep(:last-child) {
  margin-bottom: 0;
}
</style>
