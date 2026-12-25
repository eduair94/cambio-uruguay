<!--
  Cuándo se publicó un aviso: «hace 11 semanas · 5 oct 2026» (composables/usePublishedText.ts).

  Uso: <PublishedText :at="aviso.publishedAt" />
-->
<template>
  <span>{{ text }}</span>
</template>

<script setup lang="ts">
const props = defineProps<{ at: string }>()
const text = usePublishedText(() => props.at)
</script>
