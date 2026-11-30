<template>
  <div ref="wrap" class="promo-video" :class="{ 'promo-video--ended': ended }">
    <video
      ref="vid"
      class="promo-video__el"
      :poster="posterSrc"
      muted
      playsinline
      preload="none"
      disablepictureinpicture
      :aria-label="label"
      @ended="ended = true"
      @click="replay"
    >
      <source :src="src" type="video/mp4" />
    </video>
  </div>
</template>

<script setup lang="ts">
// The home's engraved street: a banknote-vignette engraving (the site's only ornament, see
// DESIGN.md "Engravings") brought to life for six seconds. It plays ONCE when it scrolls into
// view and rests on its last frame — three people, each at a different exchange house — which
// is a finished engraving on its own; a loop would show the jump back to the first frame.
// No audio, so no mute button. Design: docs/superpowers/specs/2026-11-29-home-video-grabado-design.md
const props = withDefaults(
  defineProps<{
    src?: string
    poster?: string
    label?: string
  }>(),
  {
    src: '/videos/grabado-casas-de-cambio.mp4',
    poster: '/videos/grabado-casas-de-cambio.webp',
    label: 'Cambio Uruguay',
  }
)

const wrap = ref<HTMLElement>()
const vid = ref<HTMLVideoElement>()
// The poster is ~200 KB of fine line work and the section sits far below the fold, so it is
// only attached when the box gets near the viewport (SSR renders the paper colour instead).
const posterSrc = ref<string | undefined>(undefined)
const ended = ref(false)
let near: IntersectionObserver | null = null
let io: IntersectionObserver | null = null

onMounted(() => {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      posterSrc.value = props.poster
      near?.disconnect()
    },
    { rootMargin: '600px 0px' }
  )
  if (wrap.value) near.observe(wrap.value)
  if (reduce) return
  // Play while on screen (preload=none: no bytes until then); pause if scrolled away mid-play.
  io = new IntersectionObserver(
    ([entry]) => {
      const el = vid.value
      if (!el || ended.value) return
      if (entry.isIntersecting) el.play().catch(() => {})
      else el.pause()
    },
    { threshold: 0.4 }
  )
  if (wrap.value) io.observe(wrap.value)
})

onBeforeUnmount(() => {
  near?.disconnect()
  io?.disconnect()
})

function replay() {
  const el = vid.value
  if (!el || !ended.value) return
  ended.value = false
  el.currentTime = 0
  el.play().catch(() => {})
}
</script>

<style scoped>
/* Presented as a printed plate: the clip's own paper (#f9ebdd, sampled from the video so the
   box never flashes another colour before the poster arrives), a double hairline of Map Ink,
   no glass, no drop shadow. In the dark theme the plate is printed in negative — inverted and
   hue-turned, so the navy lines come out pale blue on night ink — the same move DESIGN.md
   "Engravings" makes for the lazy engravings below the fold. */
.promo-video {
  --plate-ink: #102c4c;
  position: relative;
  width: 100%;
  max-width: 820px;
  margin: 0 auto;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 4px;
  background: #f9ebdd;
  border: 1px solid color-mix(in srgb, var(--plate-ink) 40%, transparent);
  outline: 1px solid color-mix(in srgb, var(--plate-ink) 20%, transparent);
  outline-offset: 4px;
}

.promo-video__el {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.v-theme--dark .promo-video {
  --plate-ink: #64b5f6;
  background: #0a0e1a;
}

.v-theme--dark .promo-video__el {
  filter: invert(1) hue-rotate(180deg);
}

.promo-video--ended .promo-video__el {
  cursor: pointer;
}
</style>
