<!--
  «★ 4,5 (12) en Google Maps»: el promedio que publica Google, nombrado como suyo. `mark` dibuja su marca en
  lugar del nombre.
-->
<template>
  <span class="google-rating" role="img" :aria-label="label">
    <VIcon size="18" color="warning" aria-hidden="true">mdi-star</VIcon>
    <span aria-hidden="true"
      ><strong>{{ score }}</strong> ({{ google.count.toLocaleString('es-UY') }})<template
        v-if="!mark"
      >
        en Google Maps</template
      ></span
    >
    <GoogleMapsMark v-if="mark" aria-hidden="true" />
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{ google: { rating: number; count: number }; mark?: boolean }>()
const score = computed(() =>
  props.google.rating.toLocaleString('es-UY', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
)
const label = computed(
  () =>
    `${score.value} de 5 en Google Maps, con ${props.google.count} ${props.google.count === 1 ? 'opinión' : 'opiniones'}`
)
</script>

<style scoped>
.google-rating {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0 4px;
  align-items: baseline;
}
.google-rating > .v-icon {
  align-self: center;
}
/* Las letras de la marca se apoyan a 14 de sus 18 px de alto: bajada eso, en el mismo renglón que el puntaje. */
.google-rating .google-mark {
  position: relative;
  top: 3.6px;
  margin-inline-start: 4px;
}
.google-rating .google-mark :deep(img) {
  width: auto;
  height: 16px;
}
</style>
