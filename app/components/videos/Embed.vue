<!--
  A YouTube player that costs nothing until somebody presses play.

  Three reasons this is a facade and not an <iframe> per card:
    - weight: a real YouTube embed pulls ~1 MB of script per player. A page listing 24 of them
      would never pass Core Web Vitals, and this site's whole SEO position rests on those.
    - privacy: the embed sets third-party cookies on load. Rendering it only after a click means a
      visitor who never plays a video is never handed to YouTube, which is also what keeps this
      page consistent with the site's consent banner.
    - layout: the thumbnail reserves the exact 16/9 box the player will occupy, so pressing play
      shifts nothing (CLS 0).

  The iframe uses youtube-nocookie.com, YouTube's own reduced-tracking host. `autoplay=1` is
  correct here and is not autoplay in the bad sense: it only ever runs in response to a click.

  `platform="tiktok"` (since 2026-12-09) is the same facade in a 9/16 box with TikTok's player. Its
  cover is OUR copy (fotos.cambio-uruguay.com, classes/videos/tiktok.ts): TikTok's own covers are
  signed and expire in hours. A clip whose cover could not be copied shows a plain tile with the
  channel name instead of a broken image.

  `vertical` is the 9/16 box for a YouTube Short (the site's own channel, utils/ownVideos.ts).
  `play` is emitted on the click, for a parent that gives the player more room once it runs, and
  exposed, for a parent whose own «Ver el video» button starts the same player. `play(75)` starts a
  YouTube video at that second, also while another moment of it is playing.

  `popup` leaves the facade in place on the click and only emits `play`: the parent opens the player
  elsewhere (`VideosClipDialog`), and that player is the one that counts the play.
-->
<template>
  <div class="yt" :class="{ 'yt--playing': playing, 'yt--vertical': isVertical }">
    <iframe
      v-if="playing && playerSrc"
      class="yt__frame"
      :src="playerSrc"
      :title="title"
      loading="lazy"
      allow="
        accelerometer;
        autoplay;
        clipboard-write;
        encrypted-media;
        gyroscope;
        picture-in-picture;
        web-share;
      "
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    />

    <button
      v-else
      type="button"
      class="yt__facade"
      :aria-label="isTiktok ? `Reproducir en TikTok: ${title}` : `Reproducir: ${title}`"
      @click="popup ? emit('play') : play()"
    >
      <span v-if="!thumbnail" class="yt__blank">{{ label }}</span>
      <img
        v-else
        class="yt__thumb cu-cover"
        :src="thumbnail"
        :alt="''"
        :width="isVertical ? 360 : 480"
        :height="isVertical ? 640 : 360"
        loading="lazy"
        decoding="async"
      />
      <span class="yt__play" aria-hidden="true">
        <VIcon v-if="isTiktok" icon="mdi-play-circle" size="64" class="yt__play-tt" />
        <svg v-else viewBox="0 0 68 48" width="68" height="48" focusable="false">
          <path
            class="yt__play-bg"
            d="M66.5 7.7a8.6 8.6 0 0 0-6-6C55.2 0 34 0 34 0S12.8 0 7.5 1.7a8.6 8.6 0 0 0-6 6A90 90 0 0 0 0 24a90 90 0 0 0 1.5 16.3 8.6 8.6 0 0 0 6 6C12.8 48 34 48 34 48s21.2 0 26.5-1.7a8.6 8.6 0 0 0 6-6A90 90 0 0 0 68 24a90 90 0 0 0-1.5-16.3z"
          />
          <path d="M45 24 27 14v20z" fill="#fff" />
        </svg>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { tiktokPlayerUrl } from '~/utils/rentalReactionsPublic'

const props = withDefaults(
  defineProps<{
    videoId: string
    title: string
    thumbnail: string
    platform?: 'youtube' | 'tiktok'
    /** Shown on the tile when there is no thumbnail (the channel name). */
    label?: string
    /** A YouTube Short: the 9/16 box. TikTok is always vertical. */
    vertical?: boolean
    /** The click only emits `play`; the parent shows the player. */
    popup?: boolean
  }>(),
  { platform: 'youtube', label: '', vertical: false, popup: false }
)

const emit = defineEmits<{ play: [] }>()

const playing = ref(false)
const start = ref(0)
const track = useTrack()
const isTiktok = computed(() => props.platform === 'tiktok')
const isVertical = computed(() => props.vertical || isTiktok.value)

const playerSrc = computed(() => {
  if (!isTiktok.value)
    return `https://www.youtube-nocookie.com/embed/${props.videoId}?autoplay=1&rel=0&modestbranding=1${start.value ? `&start=${start.value}` : ''}`
  const url = tiktokPlayerUrl(props.videoId)
  return url ? `${url}&autoplay=1` : null
})

function play(second = 0) {
  start.value = second
  if (playing.value) return
  playing.value = true
  // Pressing play is the only conversion this page has, so it is the one thing worth measuring.
  track('video_play', { video_id: props.videoId, platform: props.platform })
  emit('play')
}

defineExpose({ play })
</script>

<style scoped>
.yt {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: #0a0e1a;
}

.yt--vertical {
  aspect-ratio: 9 / 16;
}

.yt__blank {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 1rem;
  color: rgba(255, 255, 255, 0.82);
  font-weight: 700;
  text-align: center;
}

.yt__frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}

.yt__facade {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  cursor: pointer;
  background: #0a0e1a;
}

.yt__thumb {
  /* hqdefault is 4:3 with letterbox bars. Cropping to the 16/9 box (cu-cover) removes them and is
     the only thumbnail size YouTube guarantees exists for every video — maxresdefault 404s on
     plenty. */
  transition: transform 0.25s ease;
}

.yt__facade:hover .yt__thumb,
.yt__facade:focus-visible .yt__thumb {
  transform: scale(1.03);
}

.yt__facade:focus-visible {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: -3px;
}

.yt__play {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
}

/* A Short drawn small (the 88 px cover of OwnVideoHook): the glyph follows the box. */
.yt--vertical .yt__play svg {
  width: min(68px, 52%);
  height: auto;
}

.yt__play-tt {
  color: rgba(255, 255, 255, 0.92);
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.5));
}

.yt__play-bg {
  fill: rgba(20, 20, 20, 0.72);
  transition: fill 0.2s ease;
}

.yt__facade:hover .yt__play-bg,
.yt__facade:focus-visible .yt__play-bg {
  fill: #f00;
}

@media (prefers-reduced-motion: reduce) {
  .yt__thumb {
    transition: none;
  }

  .yt__facade:hover .yt__thumb,
  .yt__facade:focus-visible .yt__thumb {
    transform: none;
  }
}
</style>
