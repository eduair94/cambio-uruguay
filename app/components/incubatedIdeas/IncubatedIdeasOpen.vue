<!-- The button that opens an evaluation, the same in a pick and in the list. -->
<template>
  <VBtn color="primary" variant="tonal" :aria-label="`Ver la evaluación de ${name}`">
    Ver la evaluación
  </VBtn>
</template>

<script setup lang="ts">
defineProps<{ name: string }>()
</script>
