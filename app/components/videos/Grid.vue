<!-- The grid of `VideosCard`: wide covers, or `vertical` for the 9/16 clips of TikTok. -->
<template>
  <div class="videos-grid" :class="{ 'videos-grid--vertical': vertical }"><slot /></div>
</template>

<script setup lang="ts">
defineProps<{ vertical?: boolean }>()
</script>

<style scoped>
.videos-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-card-gap);
}
/* Two columns on a 360 px phone, as many 200 px columns as fit above that. */
.videos-grid--vertical {
  grid-template-columns: repeat(auto-fill, minmax(min(calc(50% - 0.5rem), 200px), 1fr));
}
</style>
