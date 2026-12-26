<!-- La marca de Google Maps que sus condiciones piden al lado de lo que se muestra en vivo de ahí. -->
<template>
  <span class="google-mark" translate="no">
    <img
      v-for="{ kind, file } in MARKS"
      :key="kind"
      :class="`google-mark__${kind}`"
      :src="`/brand/${file}`"
      width="98"
      height="18"
      alt="Google Maps"
    />
  </span>
</template>

<script setup lang="ts">
const MARKS = [
  { kind: 'light', file: 'google-maps-dark-gray.svg' },
  { kind: 'dark', file: 'google-maps-white.svg' },
]
</script>

<style scoped>
.google-mark {
  display: block;
}
.google-mark img {
  display: block;
}
.google-mark .google-mark__dark,
html[data-theme='dark'] .google-mark .google-mark__light {
  display: none;
}
html[data-theme='dark'] .google-mark .google-mark__dark {
  display: block;
}
</style>
