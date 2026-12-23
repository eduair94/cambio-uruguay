<!--
  The head of a block with its engraving at the right: the title and its line in the slot, a vignette
  of the set (`public/img/grabados/<art>.webp`) that says what the block is about at a glance. The
  drawing is an ornament (empty alt) and loads when it is near: this is for heads below the fold.

    <EngravedHead art="ficha-senar">
      <h2 class="cu-block-title">Antes de señar</h2>
    </EngravedHead>
-->
<template>
  <div class="engraved-head">
    <div class="engraved-head__text"><slot /></div>
    <img
      class="engraved-head__art"
      :src="`/img/grabados/${art}.webp`"
      alt=""
      width="120"
      height="80"
      loading="lazy"
      decoding="async"
    />
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** File name in `public/img/grabados/`, without the extension. */
  art: string
}>()
</script>

<style scoped>
.engraved-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
}
/* A fixed box: the drawings have different proportions and the head must not jump when one loads. */
.engraved-head__art {
  display: block;
  width: 96px;
  height: 64px;
  object-fit: contain;
  object-position: right bottom;
  opacity: 0.85;
}
.v-theme--dark .engraved-head__art {
  filter: brightness(0) invert(1);
  opacity: 0.55;
}
@media (min-width: 600px) {
  .engraved-head__art {
    width: 120px;
    height: 80px;
  }
}
</style>
