<!--
  One video in the list.

  A video with a page of this site (`video.page`, /videos/<slug>) leads there, with our title and the
  first line of its summary. Any other leads to the platform. The player is the facade above: somebody
  who wants to watch here presses play (a clip opens in a popup, `VideosClipDialog`), and the channel's
  name always links to the channel, because a listing that traps the visitor is the kind of page
  Google demotes.

  The date is always visible and never softened into "hace un tiempo". The feeds this page reads
  reach back four months, so a card with no date would let a February explainer read as today's.
-->
<template>
  <article
    :id="anchor ? `video-${video.videoId}` : undefined"
    class="video-card"
    :class="{ 'video-card--vertical': isTiktok }"
  >
    <VideosEmbed
      :video-id="video.videoId"
      :title="video.title"
      :thumbnail="video.thumbnail"
      :platform="isTiktok ? 'tiktok' : 'youtube'"
      :label="video.channelName"
      :popup="isTiktok"
      @play="playing = isTiktok"
    />
    <VideosClipDialog
      v-if="playing"
      :video="video"
      :title="ownPage?.title ?? video.title"
      :page-to="ownPage?.to"
      @closed="playing = false"
    />

    <div class="video-card__body">
      <h3 class="video-card__title">
        <NuxtLink v-if="ownPage" :to="ownPage.to">{{ ownPage.title }}</NuxtLink>
        <a v-else :href="video.url" target="_blank" rel="noopener noreferrer">{{ video.title }}</a>
      </h3>

      <p class="video-card__meta video-card__by">
        <a
          v-if="channelUrl"
          class="video-card__channel"
          :href="channelUrl"
          target="_blank"
          rel="noopener noreferrer"
          >{{ video.channelName }}</a
        >
        <span v-else class="video-card__channel">{{ video.channelName }}</span>
      </p>
      <p class="video-card__meta">
        <time class="text-no-wrap" :datetime="video.publishedAt">{{
          videoDay(video.publishedAt)
        }}</time>
        <span v-if="viewsLabel" class="text-no-wrap">{{ viewsLabel }}</span>
      </p>

      <p v-if="text" class="video-card__desc">{{ text }}</p>

      <p v-if="ownPage" class="video-card__related">
        <VIcon icon="mdi-text-short" size="16" aria-hidden="true" />
        <NuxtLink :to="ownPage.to" class="cu-link">Leer el resumen</NuxtLink>
      </p>

      <!-- TikTok only: the page of this site that answers the same thing in full (found by the
           site's own index, classes/videos/related.ts). A 40-second clip rarely answers it whole. -->
      <p v-if="video.relatedPage" class="video-card__related">
        <VIcon icon="mdi-text-box-outline" size="16" aria-hidden="true" />
        <span>
          Lo explicamos en
          <NuxtLink :to="localePath(video.relatedPage.path)" class="cu-link">{{
            video.relatedPage.title
          }}</NuxtLink>
        </span>
      </p>

      <div v-if="chips.length || section" class="video-card__chips">
        <VChip
          v-if="section"
          :to="localePath({ path: TIKTOK_UY_PATH, query: { seccion: section.key } })"
          :prepend-icon="section.icon"
          size="small"
          variant="tonal"
          color="primary"
        >
          {{ section.label }}
        </VChip>
        <VChip
          v-for="chip in chips"
          :key="chip.slug"
          :to="localePath(`/videos-de-economia-uruguay/${chip.slug}`)"
          size="small"
          variant="tonal"
          color="primary"
        >
          {{ chip.label }}
        </VChip>
        <!-- A clip with a section comes from a list that is all Uruguay. -->
        <VChip
          v-if="video.channelCountry === 'UY' && !section"
          size="small"
          variant="tonal"
          color="success"
        >
          Uruguay
        </VChip>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { VideoItem } from '~/server/models/VideosSnapshot'
import { TIKTOK_UY_SECTIONS } from '~/utils/tiktokUySections'
import { TIKTOK_UY_PATH, videoDay, videoPath } from '~/utils/videoPages'
import { getVideoTopicPage } from '~/utils/videoTopics'

const props = withDefaults(
  defineProps<{
    video: VideoItem
    /** Topic already implied by the surrounding page: shown without a chip pointing at itself. */
    hideTopic?: string
    /**
     * Give the card the id `video-<videoId>`, so a link can land on it. Only where each video is
     * listed once (a topic page): the hub shows the same video in two lists, and a repeated id is
     * invalid HTML. The tweets of `/feeds/videos.xml` link here (`utils/videoPosts.ts`).
     */
    anchor?: boolean
  }>(),
  { hideTopic: '', anchor: false }
)

const localePath = useLocalePath()

const isTiktok = computed(() => props.video.platform === 'tiktok')
/** A clip plays in a popup: its card is too narrow for TikTok's player. */
const playing = ref(false)

/** The channel's own page: the handle is `@name` on both platforms. */
const channelUrl = computed(() => {
  const handle = props.video.channelHandle
  if (!handle) return ''
  return isTiktok.value ? `https://www.tiktok.com/${handle}` : `https://www.youtube.com/${handle}`
})

const ownPage = computed(() => {
  const { page } = props.video
  return page ? { title: page.title, to: localePath(videoPath(page.slug)) } : null
})
const text = computed(() => props.video.page?.lead ?? props.video.description)
const section = computed(() => TIKTOK_UY_SECTIONS.find(({ key }) => key === props.video.section))

const chips = computed(() =>
  props.video.topics
    .filter(slug => slug !== props.hideTopic)
    .map(slug => ({ slug, label: getVideoTopicPage(slug)?.label ?? slug }))
    .slice(0, 2)
)

/**
 * The platform's own count, rounded the way it rounds it: YouTube's views, TikTok's plays (read at
 * the hour of the snapshot). Null when the source omits it.
 */
const viewsLabel = computed(() => {
  const n = props.video.views
  if (!n || n < 100) return ''
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '')}\u00A0M de vistas`
  if (n >= 1000) return `${Math.round(n / 1000)}\u00A0mil vistas`
  return `${n} vistas`
})
</script>

<style scoped>
.video-card {
  /* Lands below the sticky app bar when reached by `#video-<id>`. */
  scroll-margin-top: 88px;
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.video-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.9rem 1rem 1rem;
  /* Hashtags and links are longer than a clip card is wide, and the card clips what sticks out. */
  overflow-wrap: anywhere;
}

.video-card__title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.3;
  margin: 0;
  hyphens: auto;
}

.video-card__title a {
  color: inherit;
  text-decoration: none;
}

.video-card__title a:hover,
.video-card__title a:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}

.video-card__meta {
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.75rem;
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.video-card__channel {
  font-weight: 600;
  color: inherit;
  text-decoration: none;
}

.video-card__channel:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.video-card__by {
  margin-bottom: -0.3rem;
}

.video-card__desc {
  margin: 0;
  font-size: var(--cu-font-list);
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), 0.72);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-card__related {
  display: flex;
  gap: 0.35rem;
  align-items: flex-start;
  margin: 0;
  font-size: var(--cu-font-list);
  line-height: 1.45;
}

.video-card__related .v-icon {
  flex: none;
  margin-top: 0.15rem;
  color: var(--cu-primary-ink);
}

.video-card--vertical .video-card__title {
  font-size: 0.95rem;
}

/* Two clips per row leave 120 px for the words of a title. */
@media (max-width: 599px) {
  .video-card--vertical .video-card__title {
    font-size: 0.875rem;
  }
  .video-card--vertical .video-card__body {
    padding-inline: 0.75rem;
  }
}

.video-card__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: auto;
  padding-top: 0.35rem;
}
</style>
