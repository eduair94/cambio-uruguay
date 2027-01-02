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

    <PageSection
      v-for="(theme, index) in week.themes"
      :id="`tema-${index + 1}`"
      :key="theme.heading"
      :title="theme.heading"
    >
      <p>{{ glueFigures(theme.text) }}</p>
      <VideosGrid v-if="theme.videos.length" class="page-free">
        <VideosCard v-for="video in theme.videos" :key="video.videoId" :video="video" />
      </VideosGrid>
    </PageSection>

    <PageSection
      v-if="week.rest.length"
      id="mas"
      :title="week.themes.length ? 'También se publicó' : 'Los videos de la semana'"
      free
    >
      <VideosGrid>
        <VideosCard v-for="video in week.rest" :key="video.videoId" :video="video" />
      </VideosGrid>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import { type VideoWeekView, videoWeekLabel, videoWeekMeta } from '~/utils/videoPages'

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
</script>
