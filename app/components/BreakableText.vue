<!--
  A host, a path or an e-mail address that may only break at its separators, never inside a word:
  `overflow-wrap: anywhere` cut «cambio-urugu / ay.com» on a phone.
    <BreakableText text="/alquileres-uruguay/mapa" at="/" />
  A path breaks after its bar; with `before`, the separator opens the next line («.com»).
-->
<template>
  <span
    ><template v-for="(part, i) in parts" :key="i"><wbr v-if="i" />{{ part }}</template></span
  >
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ text: string; at?: string; before?: boolean }>(), {
  at: '/',
  before: false,
})

/** Every part keeps its separator, so copying the text gives back the original. */
const parts = computed(() => {
  const pieces = props.text.split(props.at)
  return pieces.map((piece, i) => {
    if (props.before) return i ? props.at + piece : piece
    return i < pieces.length - 1 ? piece + props.at : piece
  })
})
</script>
