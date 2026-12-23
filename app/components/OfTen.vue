<!--
  «7 de cada 10», drawn: ten marks, the first `count` filled. A proportion is read faster as things
  than as a percentage, and it never promises more precision than the sentence under it.

    <OfTen :count="3" icon="mdi-car" label="3 de cada 10 autos se van en menos de 4 semanas" />

  The marks are decorative for a screen reader: `label` is the whole message.
-->
<template>
  <span class="of-ten" role="img" :aria-label="label">
    <VIcon
      v-for="n in 10"
      :key="n"
      :icon="icon"
      size="20"
      class="of-ten__mark"
      :class="{ 'of-ten__mark--on': n <= count }"
      aria-hidden="true"
    />
  </span>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** 0 to 10, already rounded by who writes the sentence. */
    count: number
    label: string
    icon?: string
  }>(),
  { icon: 'mdi-circle' }
)
</script>

<style scoped>
.of-ten {
  display: inline-flex;
  gap: 4px;
  max-width: 100%;
}
.of-ten__mark {
  opacity: 0.2;
}
.of-ten__mark--on {
  color: var(--cu-primary-ink);
  opacity: 1;
}
</style>
