<!--
  La fuente de UN dato de la ficha de contribución por departamento: un enlace corto («fuente») al
  lado del dato, a la página de la intendencia que lo dice. Con `long` muestra el nombre entero de
  la fuente, para la línea que va debajo de una tabla.

    <ContribucionSourceLink :source="ciDeptSource(dept, 'calendario')" />
-->
<template>
  <a
    :href="source.url"
    target="_blank"
    rel="noopener noreferrer"
    class="cu-link"
    :aria-label="long ? undefined : `Fuente: ${source.label}`"
    :title="long ? undefined : source.label"
    >{{ long ? source.label : 'fuente' }}</a
  >
</template>

<script setup lang="ts">
import type { CiDeptSource } from '~/utils/propertyTaxDepartments'

defineProps<{ source: CiDeptSource; long?: boolean }>()
</script>
