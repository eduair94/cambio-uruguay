<!--
  El enlace «Fuentes y cobertura» del encabezado de un directorio: abre el popup
  (components/directory/CoverageDialog.vue) en vez de bajar hasta la sección del pie.

  Es un enlace de verdad, con el ancla de esa sección: sin JavaScript sigue llevando a ella, y un
  buscador lo sigue. Con JavaScript el toque abre el popup y la página no se mueve.

    <DirectoryCoverageLink anchor="sales-coverage" @open="coverageOpen = true">
      {{ t('coverage') }}
    </DirectoryCoverageLink>
    <DirectoryCoverageDialog v-model:open="coverageOpen" anchor="sales-coverage" … />

  `short` es el texto del teléfono: donde la línea lleva además «Vendidos» y el video, el texto
  entero mandaba el último enlace a otro renglón y empujaba el primer aviso.

  Una sola raíz a propósito: así el estilo con alcance de la página que lo usa llega al enlace
  (alquileres le da su caja táctil de 44 px dentro de la línea de procedencia).
-->
<template>
  <PopupLink
    v-if="!closed"
    :href="`#${anchor}`"
    icon="mdi-database-search-outline"
    class="coverage-link"
    data-testid="coverage-open"
    @open="emit('open')"
  >
    <template v-if="short">
      <span class="d-sm-none">{{ short }}</span>
      <span class="d-none d-sm-inline"><slot /></span>
    </template>
    <slot v-else />
  </PopupLink>
</template>

<script setup lang="ts">
import { useClosed } from '~/composables/useClosedMode'

defineProps<{
  /** Id de la sección del pie que el popup resume. */
  anchor: string
  /** El texto en el teléfono, cuando la línea lleva más enlaces. */
  short?: string
}>()
const emit = defineEmits<{ open: [] }>()
// Habla de la última lectura de lo publicado: la página de cerrados explica lo suyo en su pie.
const closed = useClosed()
</script>
