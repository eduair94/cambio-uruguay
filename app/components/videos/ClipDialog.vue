<!--
  VideosClipDialog: a vertical clip of a grid, played in a popup.

  A card of the grid is 145 px wide on a 360 px phone and 210 px on a desktop: TikTok's player draws
  its buttons over each other there. In the popup the clip takes the height of the screen and the
  grid does not move. Mounted by the press on the card (`VideosCard`), so a list of 24 clips carries
  no dialog, and unmounted on `closed`, which also stops the sound.
-->
<template>
  <VDialog
    :model-value="open"
    max-width="420"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="clip-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="onEnter"
    @after-leave="onLeave"
  >
    <VCard>
      <DialogHeader
        ref="header"
        compact
        :title="title"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="clip-dialog">
        <div class="clip-dialog__player">
          <VideosEmbed
            ref="player"
            platform="tiktok"
            :video-id="video.videoId"
            :title="video.title"
            :thumbnail="video.thumbnail"
            :label="video.channelName"
          />
        </div>
        <NuxtLink v-if="pageTo" :to="pageTo" class="cu-link cu-target">Leer el resumen</NuxtLink>
        <a v-else :href="video.url" target="_blank" rel="noopener" class="cu-link cu-target">
          Ver en TikTok
        </a>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import type { VideoItem } from '~/server/models/VideosSnapshot'

defineProps<{
  video: VideoItem
  title: string
  /** The clip's own page on this site, when it has one. */
  pageTo?: string
}>()

const emit = defineEmits<{ closed: [] }>()

const open = ref(false)
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)
onMounted(() => (open.value = true))

const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const player = ref<{ play: () => void } | null>(null)

/** The press on the card already was the «play». */
function onEnter() {
  header.value?.focus({ preventScroll: true })
  player.value?.play()
}

function onLeave() {
  restoreFocus()
  emit('closed')
}
</script>

<style scoped>
.clip-dialog {
  display: grid;
  justify-items: center;
  gap: 8px;
}

/* The whole clip in view: its width comes from the height left by the popup's margin, its header
   and the link below. Under 200px TikTok's buttons overlap, so a phone on its side scrolls. */
.clip-dialog__player {
  width: min(100%, max(200px, calc((100dvh - 220px) * 9 / 16)));
}
</style>
