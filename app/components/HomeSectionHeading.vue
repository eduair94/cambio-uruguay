<!--
  The title and subtitle that open a section of the home page (¿Dónde cambiar?, Insights con IA,
  the ecosystem strip, the reviews). Four sections carried their own copy with `mb-8` on the column
  and `mb-4` under the title: 56 px between the subtitle and the card it introduces, which on a
  phone read as the section having ended (owner, 2026-12-17). Now 24 px, the two gutters of the grid;
  the paragraph drops its global 16 px margin (`mb-0`), which the first pass missed (measured 40 px).
-->
<template>
  <VRow justify="center">
    <VCol cols="12" :md="wide ? 12 : 10" :lg="wide ? 12 : 8" :class="{ 'text-center': centered }">
      <h2 class="text-h4 font-weight-bold mb-3">{{ title }}</h2>
      <p class="text-body-1 text-grey-lighten-1 mb-0">{{ subtitle }}</p>
    </VCol>
  </VRow>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  subtitle: string
  /** Centre the text (the ecosystem strip and the reviews). */
  centered?: boolean
  /** Span the whole container instead of the 10/8 reading column. */
  wide?: boolean
}>()
</script>
