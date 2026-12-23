<template>
  <section
    v-if="videos.length"
    class="rental-page__section rental-reaction-videos"
    data-testid="rental-reaction-videos"
    aria-labelledby="rental-reaction-videos-title"
  >
    <h2 id="rental-reaction-videos-title" class="cu-block-title">
      {{ t('title', videos.length) }}
    </h2>
    <VCard
      v-for="video in videos"
      :key="video.videoId"
      variant="outlined"
      class="rental-reaction-videos__card"
      :data-testid="`rental-reaction-video-${video.videoId}`"
    >
      <div class="rental-reaction-videos__body">
        <div class="rental-reaction-videos__text">
          <p class="rental-reaction-videos__lead">
            {{
              t('lead', {
                channel: video.channel.name,
                title: video.title,
                date: dateLabel(video.publishedAt),
              })
            }}
          </p>
          <p class="rental-reaction-videos__when">
            <VIcon icon="mdi-clock-outline" size="16" aria-hidden="true" />
            {{ t('from', { at: formatVideoSecond(video.startSec) }) }}
          </p>
          <div class="rental-reaction-videos__actions">
            <VBtn
              v-if="playing !== video.videoId && tiktokPlayerUrl(video.videoId)"
              color="primary"
              variant="flat"
              prepend-icon="mdi-play"
              @click="play(video.videoId)"
            >
              {{ t('play') }}
            </VBtn>
            <VBtn
              :href="video.url"
              target="_blank"
              rel="noopener"
              variant="text"
              append-icon="mdi-open-in-new"
            >
              {{ t('openTiktok') }}
            </VBtn>
          </div>
          <p class="rental-reaction-videos__follow">
            {{ t('follow', { channel: video.channel.name }) }}
            <a :href="video.channel.tiktokUrl" target="_blank" rel="noopener">
              {{ `TikTok @${video.channel.tiktok}` }}
            </a>
            <template v-if="video.channel.instagramUrl">
              ·
              <a :href="video.channel.instagramUrl" target="_blank" rel="noopener">
                {{ `Instagram @${video.channel.instagram}` }}
              </a>
            </template>
          </p>
        </div>
        <div v-if="playing === video.videoId" class="rental-reaction-videos__player">
          <iframe
            :src="tiktokPlayerUrl(video.videoId) || undefined"
            :title="t('playerTitle', { title: video.title })"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
          />
        </div>
      </div>
    </VCard>
    <p class="rental-reaction-videos__note">{{ t('note') }}</p>
  </section>
</template>

<script setup lang="ts">
// Los videos de canales de redes donde apareció este aviso (utils/rentalReactionsPublic.ts,
// docs/app/RENTAL_REACTIONS.md). Lo pide el navegador después de pintar la ficha, como las fotos
// vistas por IA: no cambia el HTML que lee Google ni la ventana de medición de las fichas. El
// reproductor de TikTok carga recién cuando la persona toca «Ver el video».
import {
  formatVideoSecond,
  tiktokPlayerUrl,
  type PublicListingVideo,
} from '~/utils/rentalReactionsPublic'
import { dateLocale } from '~/utils/format'

const props = defineProps<{ propertyKey: string }>()

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Este aviso salió en un video | Este aviso salió en {n} videos',
      lead: '{channel} lo mostró en «{title}», del {date}.',
      from: 'Aparece desde el minuto {at}.',
      play: 'Ver el video',
      openTiktok: 'Abrir en TikTok',
      follow: 'Más de {channel}:',
      playerTitle: 'Video de TikTok: {title}',
      note: 'Lo encontramos comparando cuadros del video con las fotos de este aviso. El canal es independiente y no tiene relación con Cambio Uruguay ni con quien publica el aviso.',
    },
    en: {
      title: 'This listing appeared in a video | This listing appeared in {n} videos',
      lead: '{channel} showed it in “{title}”, on {date}.',
      from: 'It appears from minute {at}.',
      play: 'Watch the video',
      openTiktok: 'Open on TikTok',
      follow: 'More from {channel}:',
      playerTitle: 'TikTok video: {title}',
      note: 'We found it by comparing frames of the video with the photos of this listing. The channel is independent and has no relation to Cambio Uruguay or to whoever publishes the listing.',
    },
    pt: {
      title: 'Este anúncio apareceu em um vídeo | Este anúncio apareceu em {n} vídeos',
      lead: '{channel} mostrou o anúncio em «{title}», de {date}.',
      from: 'Aparece a partir do minuto {at}.',
      play: 'Ver o vídeo',
      openTiktok: 'Abrir no TikTok',
      follow: 'Mais de {channel}:',
      playerTitle: 'Vídeo do TikTok: {title}',
      note: 'Encontramos comparando quadros do vídeo com as fotos deste anúncio. O canal é independente e não tem relação com o Cambio Uruguay nem com quem publica o anúncio.',
    },
  },
})

const videos = ref<PublicListingVideo[]>([])
const playing = ref<string | null>(null)
const track = useTrack()

function dateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat(dateLocale(locale.value), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Montevideo',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

function play(videoId: string): void {
  playing.value = videoId
  track('rental_reaction_play', { video_id: videoId })
}

async function load(): Promise<void> {
  videos.value = []
  playing.value = null
  if (!props.propertyKey) return
  try {
    const response = await $fetch<{ videos: PublicListingVideo[] }>(
      `/api/rentals/videos/${encodeURIComponent(props.propertyKey)}`
    )
    videos.value = Array.isArray(response?.videos) ? response.videos : []
  } catch {
    videos.value = []
  }
}

onMounted(load)
watch(() => props.propertyKey, load)
</script>

<style scoped>
.rental-reaction-videos__card {
  margin-top: 12px;
  padding: 16px;
}
.rental-reaction-videos__body {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.rental-reaction-videos__text {
  flex: 1 1 260px;
  min-width: 0;
}
.rental-reaction-videos__lead {
  margin: 0;
  line-height: 1.5;
}
.rental-reaction-videos__when {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-reaction-videos__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.rental-reaction-videos__follow {
  margin: 12px 0 0;
  font-size: 0.875rem;
}
.rental-reaction-videos__follow a {
  color: var(--cu-primary-ink);
  text-decoration: var(--cu-link-line);
}
.rental-reaction-videos__player {
  flex: 0 1 325px;
  width: 100%;
  max-width: 325px;
  aspect-ratio: 9 / 16;
  border-radius: 12px;
  overflow: hidden;
  background: #0a0e1a;
}
.rental-reaction-videos__player iframe {
  width: 100%;
  height: 100%;
  border: 0;
}
.rental-reaction-videos__note {
  margin-top: 8px;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
</style>
