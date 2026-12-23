<template>
  <section
    v-if="channels.length"
    class="rentals-notes rental-reaction-channels"
    data-testid="rental-reaction-channels"
    aria-labelledby="rental-reaction-channels-title"
  >
    <h2 id="rental-reaction-channels-title" class="cu-section-title">{{ t('title') }}</h2>
    <p>{{ t('intro') }}</p>
    <VCard
      v-for="channel in channels"
      :key="channel.tiktok"
      variant="outlined"
      class="rental-reaction-channels__channel"
    >
      <VCardTitle class="rental-reaction-channels__name">{{ channel.name }}</VCardTitle>
      <VCardText>
        <p v-if="locale === 'es' && channel.blurb">{{ channel.blurb }}</p>
        <div class="rental-reaction-channels__links cu-actions">
          <VBtn
            :href="channel.tiktokUrl"
            target="_blank"
            rel="noopener"
            variant="tonal"
            prepend-icon="mdi-music-note"
          >
            TikTok @{{ channel.tiktok }}
          </VBtn>
          <VBtn
            v-if="channel.instagramUrl"
            :href="channel.instagramUrl"
            target="_blank"
            rel="noopener"
            variant="tonal"
            prepend-icon="mdi-instagram"
          >
            Instagram @{{ channel.instagram }}
          </VBtn>
        </div>
        <ul class="rental-reaction-channels__videos">
          <li
            v-for="video in videosOf(channel.tiktok)"
            :key="video.videoId"
            :data-testid="`rental-reaction-feed-${video.videoId}`"
          >
            <a
              :href="video.url"
              target="_blank"
              rel="noopener"
              class="rental-reaction-channels__video"
            >
              {{ video.title }}
            </a>
            <span class="rental-reaction-channels__meta">
              {{ dateLabel(video.publishedAt) }} ·
              {{
                t('found', { found: video.found.length, shown: video.shown }, video.found.length)
              }}
            </span>
            <ul v-if="video.found.length" class="rental-reaction-channels__found">
              <li v-for="item in video.found" :key="item.key">
                <NuxtLink :to="localePath(`/alquileres/${item.key}`)">{{
                  listingLabel(item)
                }}</NuxtLink>
                <span class="rental-reaction-channels__meta">
                  · {{ t('at', { at: formatVideoSecond(item.startSec) }) }}
                  <template v-if="item.copies">
                    · {{ t('copies', { n: item.copies }, item.copies) }}
                  </template>
                </span>
              </li>
            </ul>
          </li>
        </ul>
      </VCardText>
    </VCard>
    <p class="rental-reaction-channels__note">{{ t('note') }}</p>
  </section>
</template>

<script setup lang="ts">
// Los canales que comentan alquileres de Montevideo en redes y sus últimos videos, con los avisos
// de cada video que el directorio tiene (docs/app/RENTAL_REACTIONS.md). Sólo en el cliente: no
// cambia el HTML del hub, que está dentro de ventanas de medición.
import {
  formatVideoSecond,
  type PublicFeedVideo,
  type PublicFoundListing,
  type PublicReactionChannel,
} from '~/utils/rentalReactionsPublic'
import { dateLocale } from '~/utils/format'

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Alquileres comentados en redes',
      intro:
        'Canales que miran avisos de alquiler reales de Montevideo y los comentan. Cuando un aviso que muestran está en este directorio, lo enlazamos acá y en su ficha.',
      found:
        'ningún aviso en el directorio | {found} de {shown} avisos en el directorio | {found} de {shown} avisos en el directorio',
      at: 'minuto {at}',
      copies: 'y {n} publicación más del mismo aviso | y {n} publicaciones más del mismo aviso',
      listing: '{hood} · {bedrooms} · {price}',
      mono: 'monoambiente',
      bedrooms: '{n} dorm.',
      note: 'Los encontramos comparando cuadros de cada video con las fotos de los avisos. Los canales son independientes y no tienen relación con Cambio Uruguay.',
    },
    en: {
      title: 'Rentals discussed on social media',
      intro:
        'Channels that look at real rental listings in Montevideo and comment on them. When a listing they show is in this directory, we link it here and on its page.',
      found:
        'no listing in the directory | {found} of {shown} listings in the directory | {found} of {shown} listings in the directory',
      at: 'minute {at}',
      copies:
        'and {n} more posting of the same listing | and {n} more postings of the same listing',
      listing: '{hood} · {bedrooms} · {price}',
      mono: 'studio',
      bedrooms: '{n} bed.',
      note: 'We found them by comparing frames of each video with the listing photos. The channels are independent and have no relation to Cambio Uruguay.',
    },
    pt: {
      title: 'Aluguéis comentados nas redes',
      intro:
        'Canais que olham anúncios de aluguel reais de Montevidéu e comentam. Quando um anúncio que mostram está neste diretório, colocamos o link aqui e na página dele.',
      found:
        'nenhum anúncio no diretório | {found} de {shown} anúncios no diretório | {found} de {shown} anúncios no diretório',
      at: 'minuto {at}',
      copies: 'e mais {n} publicação do mesmo anúncio | e mais {n} publicações do mesmo anúncio',
      listing: '{hood} · {bedrooms} · {price}',
      mono: 'quitinete',
      bedrooms: '{n} dorm.',
      note: 'Encontramos comparando quadros de cada vídeo com as fotos dos anúncios. Os canais são independentes e não têm relação com o Cambio Uruguay.',
    },
  },
})
const localePath = useLocalePath()

const channels = ref<PublicReactionChannel[]>([])
const videos = ref<PublicFeedVideo[]>([])

const videosOf = (tiktok: string): PublicFeedVideo[] =>
  videos.value.filter(video => video.channel.tiktok === tiktok)

function dateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat(dateLocale(locale.value), {
      day: 'numeric',
      month: 'short',
      timeZone: 'America/Montevideo',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

function listingLabel(item: PublicFoundListing): string {
  const parts: string[] = []
  if (item.neighborhood) parts.push(item.neighborhood)
  if (item.bedrooms !== null)
    parts.push(item.bedrooms === 0 ? t('mono') : t('bedrooms', { n: item.bedrooms }))
  if (item.price !== null) parts.push(`$ ${new Intl.NumberFormat('es-UY').format(item.price)}`)
  return parts.join(' · ') || item.key
}

onMounted(async () => {
  try {
    const response = await $fetch<{ channels: PublicReactionChannel[]; videos: PublicFeedVideo[] }>(
      '/api/rentals/videos'
    )
    channels.value = Array.isArray(response?.channels) ? response.channels : []
    videos.value = Array.isArray(response?.videos) ? response.videos : []
  } catch {
    channels.value = []
  }
})
</script>

<style scoped>
.rental-reaction-channels__channel {
  margin-top: 12px;
}
.rental-reaction-channels__name {
  white-space: normal;
}
.rental-reaction-channels__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0 4px;
}
.rental-reaction-channels__videos {
  max-width: 72ch;
  padding: 0;
  margin: 12px 0 0;
  list-style: none;
  display: grid;
  gap: 12px;
}
.rental-reaction-channels__video {
  font-weight: 600;
  color: var(--cu-primary-ink);
  text-decoration: var(--cu-link-line);
  overflow-wrap: anywhere;
}
.rental-reaction-channels__meta {
  display: inline-block;
  margin-left: 8px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-reaction-channels__found {
  padding-left: 16px;
  margin: 4px 0 0;
  font-size: 0.875rem;
}
.rental-reaction-channels__found a {
  color: var(--cu-primary-ink);
  text-decoration: var(--cu-link-line);
}
.rental-reaction-channels__note {
  margin-top: 8px;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
</style>
