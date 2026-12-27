<!-- El título de una sección de marca: el logo y, en el slot, el texto. -->
<template>
  <span class="brand-title">
    <CarsBrandMark :slug="slug" :size="28" />
    <span><slot /></span>
  </span>
</template>

<script setup lang="ts">
defineProps<{ slug: string }>()
</script>

<style scoped>
/* `inline-flex` se apoya en la línea de base y le suma 5px al alto del título. */
.brand-title {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>
