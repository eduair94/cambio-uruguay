<!--
  The TikTok list of /videos-de-economia-uruguay and its topic pages (classes/videos/tiktok.ts).

  Its own section and its own grid, not mixed into the YouTube list: these are 40-second vertical
  clips, the very format the YouTube half drops (Shorts), so they get a narrower grid and a heading
  that says what they are. Each card links the page of this site that explains the same thing in
  full when the site's index found one.
-->
<template>
  <section v-if="videos.length" class="cu-gap-below" :aria-labelledby="headingId">
    <h2 :id="headingId" class="cu-section-title section-heading mb-1">
      <VIcon size="small" class="mr-1" aria-hidden="true">mdi-cellphone-play</VIcon>
      {{ heading }}
    </h2>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Clips cortos de cuentas uruguayas de TikTok, de los últimos {{ maxAgeDays }} días. Cuando el
      sitio tiene una página que lo explica entero, la tarjeta la enlaza. El video se carga recién
      cuando tocás reproducir.
    </p>
    <div class="tiktok-grid">
      <VideosCard
        v-for="video in videos"
        :key="video.videoId"
        :video="video"
        :hide-topic="hideTopic"
        :anchor="anchor"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { VideoItem } from '~/server/models/VideosSnapshot'
import { TIKTOK_MAX_AGE_DAYS } from '~/utils/videoTopics'

withDefaults(
  defineProps<{
    videos: VideoItem[]
    heading?: string
    hideTopic?: string
    anchor?: boolean
  }>(),
  { heading: 'En TikTok', hideTopic: '', anchor: false }
)

const maxAgeDays = TIKTOK_MAX_AGE_DAYS

const headingId = useId()
</script>

<style scoped>
.tiktok-grid {
  display: grid;
  /* Two columns on a 360 px phone, as many 200 px columns as fit above that. */
  grid-template-columns: repeat(auto-fill, minmax(min(calc(50% - 0.5rem), 200px), 1fr));
  gap: 1rem;
}
</style>
