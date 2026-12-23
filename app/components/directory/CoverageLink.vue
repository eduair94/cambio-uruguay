<!--
  El enlace «Fuentes y cobertura» del encabezado de un directorio: abre el popup
  (components/directory/CoverageDialog.vue) en vez de bajar hasta la sección del pie.

  Es un enlace de verdad, con el ancla de esa sección: sin JavaScript sigue llevando a ella, y un
  buscador lo sigue. Con JavaScript el toque abre el popup y la página no se mueve.

    <DirectoryCoverageLink anchor="sales-coverage" @open="coverageOpen = true">
      {{ t('coverage') }}
    </DirectoryCoverageLink>
    <DirectoryCoverageDialog v-model:open="coverageOpen" anchor="sales-coverage" … />

  Una sola raíz a propósito: así el estilo con alcance de la página que lo usa llega al enlace
  (alquileres le da su caja táctil de 44 px dentro de la línea de procedencia).
-->
<template>
  <a
    :href="`#${anchor}`"
    class="coverage-link cu-link"
    aria-haspopup="dialog"
    data-testid="coverage-open"
    @click.prevent="emit('open')"
  >
    <VIcon icon="mdi-database-search-outline" size="16" aria-hidden="true" />
    <span><slot /></span>
  </a>
</template>

<script setup lang="ts">
defineProps<{
  /** Id de la sección del pie que el popup resume. */
  anchor: string
}>()
const emit = defineEmits<{ open: [] }>()
</script>

<style scoped>
.coverage-link {
  align-items: center;
  display: inline-flex;
  font-size: var(--cu-font-meta);
  gap: 6px;
  min-height: 36px;
}
/* Con el dedo, la caja táctil de 44 px; se monta sobre el aire de arriba y de abajo en vez de
   empujar lo que sigue. */
@media (pointer: coarse) {
  .coverage-link {
    margin-block: -4px;
    min-height: 44px;
  }
}
</style>
