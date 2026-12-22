<!--
  HomeCreatorMention — "Nos mencionaron en YouTube", en la portada.

  Un canal uruguayo puso a Cambio Uruguay, con enlace, en la descripción de un video. Esto lo
  devuelve: cuenta la mención con sus palabras textuales y enlace al original (la misma regla que
  `PressMentions`: nada de "nos recomendaron" sin poder verlo) y muestra videos suyos con un botón
  para suscribirse, que es lo que lo ayuda a crecer.

  Los datos viven en `utils/creatorVideos.ts` (`HOME_CREATOR_FEATURE`). Los reproductores son la
  fachada de `videos/Embed.vue`: tres miniaturas diferidas, nada de YouTube hasta el play, así que
  la portada no paga peso por esto. Los enlaces salen sin `noreferrer` para que el creador vea en
  YouTube Analytics que la visita vino de acá.
-->
<template>
  <section
    v-if="creator && videos.length"
    v-reveal
    class="creator-mention-section py-8 py-sm-12"
    aria-labelledby="creator-mention-title"
  >
    <VContainer>
      <VRow align="center" class="mb-6">
        <VCol cols="12" md="7">
          <HomeSectionHeading
            title-id="creator-mention-title"
            :title="t('title', { name: creator.name })"
            :subtitle="t('subtitle', { name: creator.name })"
            class="creator-mention__heading"
          />
        </VCol>
        <VCol v-if="mentionVideo" cols="12" md="5">
          <figure class="creator-mention__quote">
            <blockquote>
              <p>“{{ MENTION_QUOTE }}”</p>
            </blockquote>
            <figcaption>
              {{ t('quoteSource', { name: creator.name }) }}
              <a
                :href="videoUrl(mentionVideo)"
                target="_blank"
                rel="noopener"
                @click="onClick('mention')"
                >«{{ mentionVideo.title }}»</a
              >
            </figcaption>
          </figure>
        </VCol>
      </VRow>

      <!-- En el teléfono, una tira que se desliza (la tarjeta siguiente asoma): apilados, los tres
           videos medían más de dos pantallas antes de llegar a los botones. -->
      <ul
        class="creator-mention__videos cu-list-reset"
        :aria-label="t('videosLabel', { name: creator.name })"
      >
        <li v-for="v in videos" :key="v.videoId" class="creator-mention__slide">
          <article class="creator-mention__card">
            <VideosEmbed :video-id="v.videoId" :title="v.title" :thumbnail="videoThumbnail(v)" />
            <div class="creator-mention__card-body">
              <h3 class="creator-mention__card-title">
                <a :href="videoUrl(v)" target="_blank" rel="noopener" @click="onClick('video')">{{
                  v.title
                }}</a>
              </h3>
              <!-- div y no párrafo: el chip es de bloque y rompería la hidratación. -->
              <div class="creator-mention__card-meta">
                <time :datetime="v.publishedAt">{{ formatVideoDate(v.publishedAt, locale) }}</time>
                <VChip
                  v-if="v.mentionsUs"
                  size="x-small"
                  variant="tonal"
                  color="primary"
                  class="ml-2"
                >
                  {{ t('mentionsUs') }}
                </VChip>
              </div>
            </div>
          </article>
        </li>
      </ul>

      <div class="creator-mention__actions d-flex flex-wrap ga-3 mt-6 cu-actions">
        <VBtn
          :href="subscribeUrl(creator)"
          target="_blank"
          rel="noopener"
          color="#cc0000"
          variant="flat"
          size="large"
          prepend-icon="mdi-youtube"
          data-cta="creator-subscribe"
          @click="onClick('subscribe')"
        >
          {{ t('subscribe') }}
        </VBtn>
        <VBtn
          :href="channelUrl(creator)"
          target="_blank"
          rel="noopener"
          variant="outlined"
          size="large"
          @click="onClick('channel')"
        >
          {{ t('channel') }}
        </VBtn>
        <VBtn
          :to="localePath('/videos-de-economia-uruguay')"
          variant="text"
          size="large"
          append-icon="mdi-arrow-right"
        >
          {{ t('more') }}
        </VBtn>
      </div>

      <p class="creator-mention__relationship">{{ creator.relationship }}</p>
    </VContainer>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import {
  channelUrl,
  formatVideoDate,
  getCreator,
  getCreatorVideo,
  HOME_CREATOR_FEATURE,
  subscribeUrl,
  videoThumbnail,
  videoUrl,
  type CreatorVideo,
} from '~/utils/creatorVideos'

/**
 * Textual, tal como está en la descripción de «El costo oculto de invertir» (leída el 25/11/2026),
 * que transcribe lo que dice en el video al recomendarnos. Si cambia el primer video de
 * `HOME_CREATOR_FEATURE`, esta cita tiene que salir de ESE video.
 */
const MENTION_QUOTE =
  'Es un proyecto independiente que busca facilitarle a la gente el acceso a información económica y financiera.'

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: '{name} habla de Cambio Uruguay',
      subtitle:
        '{name} es un canal uruguayo de finanzas personales, inversión y psicología del dinero. Nos menciona en sus videos, y estos son algunos de los suyos: si te sirven, suscribite y ayudalo a crecer.',
      quoteSource: '— {name}, en la descripción de',
      mentionsUs: 'Nos menciona',
      subscribe: 'Suscribirme al canal',
      channel: 'Ver el canal',
      more: 'Más videos de economía',
      videosLabel: 'Videos de {name}',
    },
    en: {
      title: '{name} talks about Cambio Uruguay',
      subtitle:
        '{name} is a Uruguayan channel about personal finance, investing and the psychology of money (in Spanish). It mentions us in its videos, and here are a few of them: if they help, subscribe and help it grow.',
      quoteSource: '— {name}, in the description of',
      mentionsUs: 'Mentions us',
      subscribe: 'Subscribe to the channel',
      channel: 'See the channel',
      more: 'More economy videos',
      videosLabel: 'Videos by {name}',
    },
    pt: {
      title: '{name} fala do Cambio Uruguay',
      subtitle:
        '{name} é um canal uruguaio de finanças pessoais, investimentos e psicologia do dinheiro (em espanhol). Ele nos menciona nos seus vídeos, e aqui estão alguns: se forem úteis, inscreva-se e ajude o canal a crescer.',
      quoteSource: '— {name}, na descrição de',
      mentionsUs: 'Menciona a gente',
      subscribe: 'Inscrever-me no canal',
      channel: 'Ver o canal',
      more: 'Mais vídeos de economia',
      videosLabel: 'Vídeos de {name}',
    },
  },
})

const localePath = useLocalePath()
const route = useRoute()
const track = useTrack()

const creator = getCreator(HOME_CREATOR_FEATURE.creatorId)
const videos: CreatorVideo[] = HOME_CREATOR_FEATURE.videoIds
  .map(id => getCreatorVideo(id))
  .filter((v): v is CreatorVideo => Boolean(v))
const mentionVideo = videos.find(v => v.mentionsUs)

/** Para poder contarle al creador cuánta gente le mandamos desde la portada. */
function onClick(linkKind: 'mention' | 'video' | 'channel' | 'subscribe') {
  track('creator_click', {
    creator_id: HOME_CREATOR_FEATURE.creatorId,
    link_kind: linkKind,
    content_path: route.path,
  })
}
</script>

<style scoped>
/* Las variables --ink/--ink-soft/--hairline las define la portada (.home-container); el
   respaldo sirve si el bloque aparece en otra parte. */
.creator-mention__heading {
  margin-bottom: 0;
}

/* Contorno completo, nunca pestaña lateral (DESIGN.md, "The No Side Tab Rule"). */
.creator-mention__quote {
  margin: 0;
  padding: 20px 24px;
  border: 1px solid rgba(var(--v-theme-primary), 0.3);
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.06);
}

.creator-mention__quote blockquote {
  margin: 0;
}

.creator-mention__quote blockquote p {
  margin: 0 0 8px;
  font-size: var(--cu-font-lead);
  font-style: italic;
  line-height: 1.5;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
}

.creator-mention__quote figcaption {
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--ink-soft, rgba(var(--v-theme-on-surface), 0.72));
}

.creator-mention__quote figcaption a {
  color: rgb(var(--v-theme-link));
}

.creator-mention__videos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 24px;
}

.creator-mention__slide {
  min-width: 0;
}

/* Teléfono: tira horizontal con imán. El 84 % deja asomar la tarjeta siguiente, que es la señal de
   que se desliza; la tira llega hasta el borde de la pantalla para que no parezca cortada. */
@media (max-width: 599.98px) {
  .creator-mention__videos {
    grid-template-columns: none;
    grid-auto-flow: column;
    grid-auto-columns: 84%;
    gap: 12px;
    margin-inline: -16px;
    padding: 0 16px 8px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 16px;
    scrollbar-width: none;
  }

  .creator-mention__videos::-webkit-scrollbar {
    display: none;
  }

  .creator-mention__slide {
    scroll-snap-align: start;
  }

  /* Los botones, del mismo ancho y apilados: tres anchos distintos centrados parecían sueltos. */
  .creator-mention__actions > .v-btn {
    flex: 1 1 100%;
    max-width: 360px;
  }
}

.creator-mention__card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--hairline, rgba(var(--v-border-color), 0.16));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

/* La tarjeta ya redondea: el reproductor no repite el radio arriba. */
.creator-mention__card :deep(.yt) {
  border-radius: 0;
}

.creator-mention__card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px 16px;
}

.creator-mention__card-title {
  margin: 0;
  font-size: var(--cu-font-secondary);
  font-weight: 700;
  line-height: 1.35;
}

.creator-mention__card-title a {
  color: var(--ink, rgb(var(--v-theme-on-surface)));
  text-decoration: none;
}

.creator-mention__card-title a:hover,
.creator-mention__card-title a:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}

.creator-mention__card-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin: 0;
  font-size: 0.8rem;
  color: var(--ink-soft, rgba(var(--v-theme-on-surface), 0.72));
}

.creator-mention__relationship {
  max-width: var(--cu-measure);
  margin: 16px 0 0;
  font-size: var(--cu-font-meta);
  line-height: 1.5;
  color: var(--ink-soft, rgba(var(--v-theme-on-surface), 0.72));
}
</style>
