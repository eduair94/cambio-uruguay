<!--
  Un video: qué dice, en qué minuto, y qué cifras da. Los datos, de /api/videos/pagina/<slug>; las
  reglas, en utils/videoPages.ts. El video es de su autor y se ve en el reproductor de la plataforma.
-->
<template>
  <ContentPage v-if="video" :page="meta">
    <PageSection id="resumen" free>
      <template #title>Qué dice el video</template>
      <div class="video-page" :class="{ 'video-page--vertical': vertical }">
        <div ref="playerBox" class="video-page__player">
          <VideosEmbed
            ref="player"
            :video-id="video.videoId"
            :title="video.videoTitle"
            :thumbnail="video.thumbnail"
            :platform="video.platform"
            :label="video.channel.name"
          />
          <p class="video-page__credit">
            «<span>{{ video.videoTitle }}</span
            >», de
            <strong translate="no">{{ video.channel.name }}</strong>
          </p>
          <div class="cu-actions">
            <VBtn
              :href="video.url"
              target="_blank"
              rel="noopener"
              color="primary"
              variant="tonal"
              append-icon="mdi-open-in-new"
              @click="
                track('creator_click', {
                  creator_id: video.channel.key,
                  link_kind: 'video',
                  content_path: route.path,
                })
              "
            >
              Ver en {{ platformName }}
            </VBtn>
          </div>
        </div>
        <div class="video-page__text">
          <VideosPoints :points="video.points" :jump="canJump(video)" @jump="playFrom" />
          <!-- Beside a 9/16 clip there is room for the figures; under a wide video they take the row. -->
          <section v-if="vertical && figures.length" class="video-page__figures">
            <h3 class="cu-block-title">Las cifras que da</h3>
            <p>{{ FIGURES_NOTE }}</p>
            <StatRow :stats="figures" />
          </section>
        </div>
      </div>
      <template #note>
        Resumen hecho con IA a partir de lo que se dice en el video. Cuenta lo que dice su autor: no
        comprobamos si es correcto.
      </template>
    </PageSection>

    <PageSection
      v-if="!vertical && figures.length"
      id="cifras"
      title="Las cifras que da"
      :intro="FIGURES_NOTE"
    >
      <StatRow :stats="figures" />
    </PageSection>

    <PageSection id="datos" title="Datos del video">
      <FactsGrid :facts="facts" />
      <LinkRows v-if="read.length" :items="read" @click="onSpaClick" />
    </PageSection>

    <PageSection v-if="video.more.length" id="mas" title="Más videos con su resumen" free>
      <VideosGrid :vertical="vertical">
        <VideosCard v-for="item in video.more" :key="item.videoId" :video="item" />
      </VideosGrid>
    </PageSection>

    <PageSection
      id="corregir"
      title="¿Algo está mal en el resumen?"
      intro="Decinos qué hay que corregir. Si el video es tuyo y preferís que no tenga página, también."
    >
      <SurfaceCard>
        <FeedbackForm
          embedded
          lock-kind
          initial-kind="suggestion"
          anchor-id="corregir-video"
          :prompt="CORRECTION_PROMPT"
        />
      </SurfaceCard>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import { createSpaLinkHandler } from '~/utils/spaLinks'
import {
  VIDEO_KINDS,
  type VideoPageView,
  canJump,
  videoClock,
  videoDay,
  videoPageMeta,
  videoPath,
} from '~/utils/videoPages'

const route = useRoute()
const localePath = useLocalePath()
const track = useTrack()
const rawSlug = String(route.params.slug ?? '')
const slug = rawSlug.toLowerCase()
if (rawSlug !== slug) await navigateTo(localePath(videoPath(slug)), { redirectCode: 301 })

const FIGURES_NOTE = 'Son las del día en que se publicó y pueden haber cambiado.'
const CORRECTION_PROMPT = {
  label: '¿Qué hay que corregir?',
  placeholder: 'Ej.: en el minuto 3 dice 2025, no 2026',
}

const { data: video, error } = await useFetch<VideoPageView>(
  `/api/videos/pagina/${encodeURIComponent(slug)}`,
  { key: `video-${slug}` }
)
if (!video.value) {
  const missing = error.value?.statusCode === 404
  throw createError({
    statusCode: missing ? 404 : 503,
    statusMessage: missing ? 'No existe ese video' : 'No pudimos cargar el video',
    fatal: true,
  })
}

const meta = computed(() => videoPageMeta(video.value!))
const vertical = computed(() => video.value!.platform === 'tiktok')
const platformName = computed(() => (vertical.value ? 'TikTok' : 'YouTube'))
const figures = computed(() =>
  video.value!.figures.map(({ label, value }) => ({ label: glueFigures(label), value }))
)
const facts = computed(() => {
  const { channel, publishedAt, durationSec, kind } = video.value!
  return [
    { label: 'Canal', value: channel.name },
    { label: 'Publicado', value: videoDay(publishedAt) },
    ...(durationSec ? [{ label: 'Duración', value: videoClock(durationSec) }] : []),
    { label: 'Tipo', value: VIDEO_KINDS[kind].label },
  ]
})
/** La página del sitio que trata el tema con datos que se actualizan. */
const read = computed(() => {
  const page = video.value!.relatedPage
  return page
    ? [
        {
          to: page.path,
          href: localePath(page.path),
          label: page.title,
          icon: 'mdi-text-box-outline',
          meta: 'El mismo tema, por escrito y con datos al día',
        },
      ]
    : []
})
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))

const player = ref<{ play: (second?: number) => void } | null>(null)
const playerBox = ref<HTMLElement | null>(null)
function playFrom(second: number) {
  player.value?.play(second)
  // En el teléfono los minutos están debajo del reproductor: sin esto arrancaría fuera de la vista.
  playerBox.value?.scrollIntoView({ block: 'nearest' })
}
// Google abre un momento del video con `?t=75` (el `Clip` del JSON-LD).
onMounted(() => {
  const second = Number(route.query.t)
  if (canJump(video.value!) && Number.isInteger(second) && second > 0) playFrom(second)
})
</script>

<style scoped>
.video-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-5);
}
.video-page__player {
  display: grid;
  gap: var(--cu-space-3);
  align-content: start;
  scroll-margin-top: var(--cu-anchor-offset);
}
.video-page--vertical .video-page__player {
  width: min(100%, 320px);
  margin-inline: auto;
}
.video-page__text {
  display: grid;
  gap: var(--cu-space-5);
  align-content: start;
}
.video-page__figures {
  display: grid;
  gap: var(--cu-space-3);
}
@layer vuetify-overrides.cu-reset {
  .video-page__figures > :is(h3, p) {
    margin: 0;
  }
}
.video-page__credit {
  margin: 0;
  font-size: var(--cu-font-list);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
@media (min-width: 960px) {
  .video-page {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .video-page--vertical {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
}
</style>
