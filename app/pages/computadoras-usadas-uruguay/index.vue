<template>
  <ComputadorasDirectory>
    <template #links>
      <OwnVideoLink page="/computadoras-usadas-uruguay" short />
    </template>
  </ComputadorasDirectory>
</template>

<script setup lang="ts">
// Directorio: filtros + grilla con el ancho del marco, como autos (`.container_custom--wide`).
definePageMeta({ wide: true })
</script>
