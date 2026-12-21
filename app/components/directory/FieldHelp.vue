<template>
  <!--
    Qué quiere decir un filtro, a un toque, adentro del campo (en el `#append-inner` de un VSelect,
    antes de la flecha). Antes era una nota fija de dos líneas debajo de cada campo con letra de
    0,75rem: en la columna de autos cinco notas sumaban ~150 px y separaban los campos entre sí
    más que los grupos. La nota no se pierde: es la descripción accesible del botón (Vuetify la ata
    con `aria-describedby`) y en el teléfono se abre tocando.

    El botón vive adentro del campo, y el campo abre su menú con `mousedown`: por eso los dos
    `.stop`, o tocar la «i» abriría la lista en vez de la nota.
  -->
  <VTooltip :text="text" location="top" max-width="280" open-on-click>
    <template #activator="{ props: tip }">
      <button
        type="button"
        class="dir-field-help"
        v-bind="tip"
        :aria-label="`Qué significa «${label}»`"
        @mousedown.stop
        @click.stop
        @keydown.enter.stop
        @keydown.space.stop
      >
        <VIcon icon="mdi-information-outline" size="18" />
      </button>
    </template>
  </VTooltip>
</template>

<script setup lang="ts">
defineProps<{
  /** El nombre del filtro, para el nombre accesible del botón. */
  label: string
  /** La explicación: una o dos oraciones. */
  text: string
}>()
</script>

<style scoped>
.dir-field-help {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* 24 px de blanco táctil como mínimo (WCAG 2.5.8), sin agrandar el campo. */
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  cursor: help;
}
.dir-field-help:hover,
.dir-field-help:focus-visible {
  color: rgb(var(--v-theme-primary));
}
.dir-field-help:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
</style>
