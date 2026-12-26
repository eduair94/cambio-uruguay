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
.brand-title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
</style>
