<template>
  <!-- Un filtro que acepta varios valores. La lista muestra cada opción con su conteo
       («RTX 4060 (35)»); la ficha de lo elegido, sólo el nombre: en la columna de filtros de
       escritorio (205 px al lado del riel de anuncios) el conteo partía cada ficha en dos líneas.
       `search` lo vuelve un buscador, para las listas largas (los modelos de placa). El `v-model`,
       los ítems, la etiqueta y el resto llegan al control tal cual. -->
  <component
    :is="search ? VAutocomplete : VSelect"
    multiple
    chips
    closable-chips
    clearable
    persistent-placeholder
    :clear-on-select="search || undefined"
    density="comfortable"
    variant="outlined"
    hide-details
  >
    <template #chip="{ item, props: chip }">
      <VChip v-bind="chip" :text="item.label ?? item.title" />
    </template>
    <!-- La ayuda del filtro (`DirectoryFieldHelp`), adentro del campo como en los demás. -->
    <template v-if="$slots['append-inner']" #append-inner>
      <slot name="append-inner" />
    </template>
  </component>
</template>

<script setup lang="ts">
import { VChip } from 'vuetify/components'
import { VAutocomplete } from '~/pickers/VAutocomplete'
import { VSelect } from '~/pickers/VSelect'

// Un ítem es `{ title, value, label? }`: `title` es lo que se lee en la lista (con el conteo, si
// hay) y `label` el nombre solo, que es lo que lleva la ficha. Sin `label`, la ficha muestra el
// `title`.
defineProps<{ search?: boolean }>()
</script>
