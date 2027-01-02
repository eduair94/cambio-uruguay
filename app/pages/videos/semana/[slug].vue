<!--
  El resumen de una semana: cada tema con los videos de los que sale, y después el resto. Los datos, de
  /api/videos/semana/<slug>; las reglas, en utils/videoPages.ts.
-->
<template>
  <ContentPage v-if="week" :page="meta">
    <template #after>
      <p class="cu-note">
        {{ week.total }} videos de canales y cuentas de Uruguay, del
        {{ videoWeekLabel(week.week) }}. Resumen hecho con IA a partir de lo que se dice en ellos:
        cuenta lo que dicen sus autores.
      </p>
    </template>

    <PageSection v-if="week.themes.length" id="temas" title="De qué se habló" free>
      <div class="week-themes">
        <SurfaceCard v-for="theme in week.themes" :key="theme.heading" stretch>
          <h3 class="cu-block-title">{{ theme.heading }}</h3>
          <p class="week-themes__text">{{ glueFigures(theme.text) }}</p>
          <template v-if="theme.videos.length" #footer>
            <LinkRows :items="theme.videos.map(row)" stack @click="onSpaClick" />
          </template>
        </SurfaceCard>
      </div>
    </PageSection>

    <PageSection
      v-for="list in lists"
      :id="list.platform"
      :key="list.platform"
      :title="list.title"
      free
    >
      <VideosGrid :vertical="list.platform === 'tiktok'">
        <VideosCard v-for="video in list.videos" :key="video.videoId" :video="video" />
      </VideosGrid>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import type { LinkRow } from '~/utils/linkRows'
import type { VideoItem } from '~/server/models/VideosSnapshot'
import {
  type VideoWeekView,
  videoDay,
  videoPath,
  videoWeekLabel,
  videoWeekMeta,
  videosOfWeekView,
} from '~/utils/videoPages'

const route = useRoute()
const slug = String(route.params.slug ?? '')
const { data: week, error } = await useFetch<VideoWeekView>(
  `/api/videos/semana/${encodeURIComponent(slug)}`,
  { key: `video-week-${slug}` }
)
if (!week.value) {
  const missing = error.value?.statusCode === 404
  throw createError({
    statusCode: missing ? 404 : 503,
    statusMessage: missing ? 'No existe esa semana' : 'No pudimos cargar la semana',
    fatal: true,
  })
}
const meta = computed(() => videoWeekMeta(week.value!))

const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
/** Un video de un tema: todos los de una semana tienen su página. */
const row = (video: VideoItem): LinkRow => {
  const to = video.page ? videoPath(video.page.slug) : video.url
  return {
    to,
    href: video.page ? localePath(to) : to,
    label: video.page?.title ?? video.title,
    icon: video.platform === 'tiktok' ? 'mdi-cellphone-play' : 'mdi-youtube',
    meta: `${video.channelName} · ${videoDay(video.publishedAt)}`,
  }
}
const lists = computed(() => {
  const videos = videosOfWeekView(week.value!)
  return [
    { platform: 'youtube', title: 'Los videos de YouTube' },
    { platform: 'tiktok', title: 'Los videos de TikTok' },
  ]
    .map(list => ({
      ...list,
      videos: videos.filter(video => (video.platform ?? 'youtube') === list.platform),
    }))
    .filter(list => list.videos.length)
})
</script>

<style scoped>
.week-themes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: var(--cu-card-gap);
}
.week-themes h3 {
  margin: 0;
}
.week-themes__text {
  margin-block: var(--cu-space-2) var(--cu-space-4);
}
/* An odd theme at the end takes the whole row. */
@media (min-width: 960px) {
  .week-themes > :last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
}
</style>
