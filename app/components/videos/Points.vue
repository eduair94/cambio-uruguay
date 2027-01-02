<!--
  Lo que dice un video, punto por punto. Con `jump`, cada punto lleva su minuto en un botón: avisa el
  segundo y la página hace arrancar el reproductor ahí. El de TikTok no salta, así que va sin minutos.
-->
<template>
  <ul v-if="jump" class="video-points cu-list-reset">
    <li v-for="point in points" :key="point.text">
      <VBtn
        v-if="point.at !== null"
        variant="tonal"
        color="primary"
        size="small"
        prepend-icon="mdi-play"
        :aria-label="`Ver desde el minuto ${videoClock(point.at)}`"
        @click="emit('jump', point.at)"
        >{{ videoClock(point.at) }}</VBtn
      >
      <p>{{ glueFigures(point.text) }}</p>
    </li>
  </ul>
  <BulletList v-else>
    <li v-for="point in points" :key="point.text">{{ glueFigures(point.text) }}</li>
  </BulletList>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import { type VideoPoint, videoClock } from '~/utils/videoPages'

defineProps<{ points: readonly VideoPoint[]; jump?: boolean }>()
const emit = defineEmits<{ jump: [second: number] }>()
</script>

<style scoped>
.video-points {
  display: grid;
  gap: var(--cu-space-3);
}
.video-points > li {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  gap: var(--cu-space-3);
  align-items: start;
}
.video-points p {
  grid-column: 2;
  margin: 0;
}
</style>
