<!--
  OwnVideoHook — el video corto del canal propio que resume esta página, como gancho.

  POR QUÉ EXISTE: una guía larga pide leer, y parte de la gente prefiere 30 segundos de video antes
  de decidir si lee. El gancho va ARRIBA, al lado del título: una portada chica, la cifra o la
  pregunta con la que abre el video y un botón. El que mira el video se queda en la página, con la
  cuenta completa y las fuentes abajo. Qué video va en qué página lo dice `utils/ownVideos.ts`; un
  video vencido (`until`) deja de dibujarse solo.

  Cómo está hecho:
    - el reproductor es la fachada de `videos/Embed.vue` (nada de YouTube hasta el play, sin
      cookies), en su caja vertical: los videos del canal son Shorts;
    - antes del play ocupa una portada de 88 px; al reproducir, la tarjeta le da lugar. El cambio
      de tamaño lo pide el lector con su clic, así que no cuenta como salto de la página;
    - `video` + `read-more` es la misma tarjeta en un listado (`/videos-de-economia-uruguay`), con
      el enlace de vuelta a la página que el video resume.
-->
<template>
  <section
    v-if="shown"
    class="own-video"
    :class="{ 'own-video--open': open }"
    :aria-labelledby="headingId"
  >
    <SurfaceCard padding="compact">
      <div class="own-video__layout">
        <div ref="playerBox" class="own-video__player" tabindex="-1">
          <VideosEmbed
            ref="player"
            vertical
            :video-id="shown.videoId"
            :title="shown.title"
            :thumbnail="ownVideoThumbnail(shown)"
            @play="onPlay"
          />
        </div>

        <div class="own-video__body">
          <p class="cu-eyebrow own-video__eyebrow">
            <VIcon color="#cc0000" size="18" aria-hidden="true">mdi-youtube</VIcon>
            <span>{{ t('eyebrow') }}</span>
            <span class="own-video__length">· {{ ownVideoLength(shown.seconds) }}</span>
          </p>
          <component :is="headingTag" :id="headingId" class="own-video__hook">
            {{ shown.hook }}
          </component>
          <p class="own-video__summary cu-ink-soft">{{ shown.summary }}</p>

          <div class="own-video__actions">
            <VBtn
              v-if="!open"
              color="primary"
              variant="flat"
              prepend-icon="mdi-play"
              data-cta="own-video-play"
              @click="start"
            >
              {{ t('watch') }}
            </VBtn>
            <NuxtLink
              v-if="readMore"
              :to="localePath(shown.page)"
              class="cu-link cu-target"
              @click="onLink('page')"
            >
              {{ shown.readLabel }}
            </NuxtLink>
            <a
              v-if="channel && open"
              :href="OWN_CHANNEL.url"
              target="_blank"
              rel="noopener"
              class="cu-link cu-target"
              @click="onLink('channel')"
            >
              {{ t('channel') }}
            </a>
          </div>
        </div>
      </div>
    </SurfaceCard>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import {
  OWN_CHANNEL,
  isCurrent,
  ownVideoFor,
  ownVideoLength,
  ownVideoThumbnail,
  type OwnVideo,
} from '~/utils/ownVideos'

const props = withDefaults(
  defineProps<{
    /** Ruta del sitio (sin locale): dibuja el video vigente de esa página, si lo hay. */
    page?: string
    /** O un video ya elegido (un listado). */
    video?: OwnVideo
    /** Enlace a la página que el video resume: para un listado, no para esa misma página. */
    readMore?: boolean
    /** Enlace al canal, una vez que el video corre: antes, la tarjeta tiene una sola acción.
     *  Un listado lo ofrece una vez, no en cada tarjeta. */
    channel?: boolean
    headingTag?: 'h2' | 'h3'
  }>(),
  { page: '', video: undefined, readMore: false, channel: true, headingTag: 'h2' }
)

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: { eyebrow: 'En video', watch: 'Ver el video', channel: 'Más videos en el canal' },
    en: {
      eyebrow: 'On video (in Spanish)',
      watch: 'Watch the video',
      channel: 'More videos on the channel',
    },
    pt: {
      eyebrow: 'Em vídeo (em espanhol)',
      watch: 'Ver o vídeo',
      channel: 'Mais vídeos no canal',
    },
  },
})

const localePath = useLocalePath()
const route = useRoute()
const track = useTrack()
const today = useOwnVideoToday()

const shown = computed<OwnVideo | undefined>(() => {
  if (props.video) return isCurrent(props.video, today.value) ? props.video : undefined
  return props.page ? ownVideoFor(props.page, today.value) : undefined
})

const headingId = computed(() => `own-video-${shown.value?.videoId ?? ''}`)

const open = ref(false)
const player = ref<{ play: () => void } | null>(null)
const playerBox = ref<HTMLElement | null>(null)

/** El botón de texto arranca el mismo reproductor que la portada. */
function start() {
  player.value?.play()
}

async function onPlay() {
  open.value = true
  await nextTick()
  // El botón que tenía el foco ya no está: el foco sigue al reproductor, y la página se mueve sólo
  // lo necesario para que entre entero.
  playerBox.value?.focus({ preventScroll: true })
  playerBox.value?.scrollIntoView({ block: 'nearest' })
}

function onLink(linkKind: 'channel' | 'page') {
  track('own_video_click', {
    video_id: shown.value?.videoId,
    link_kind: linkKind,
    content_path: route.path,
  })
}
</script>

<style scoped>
.own-video__layout {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  align-items: start;
  gap: 14px;
}

/* El aro: la portada es casi negra y sobre la tarjeta del tema oscuro perdía el borde. */
.own-video__player {
  min-width: 0;
  border-radius: 12px;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.14);
}

/* Foco puesto por código tras el play: el reproductor ya muestra dónde está la acción. */
.own-video__player:focus {
  outline: none;
}

.own-video__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

/* `.own-video` delante: SurfaceCard les pone 12 px de margen inferior a sus párrafos con (0,2,1),
   y acá el ritmo lo da el `gap` de la columna. */
.own-video .own-video__eyebrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  margin: 0;
}

/* «30 s» no va en mayúsculas ni en azul: es un dato, no parte del rótulo. */
.own-video__length {
  color: rgba(var(--v-theme-on-surface), 0.72);
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

.own-video__hook {
  margin: 0;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.3;
  text-wrap: balance;
}

.own-video .own-video__summary {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.45;
  max-width: 60ch;
}

.own-video__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 6px;
  font-size: 0.875rem;
}

/* Con lugar, el texto es más bajo que la portada y se centra contra ella. */
@media (min-width: 600px) {
  .own-video__layout {
    grid-template-columns: 104px minmax(0, 1fr);
    align-items: center;
    gap: 18px;
  }

  .own-video__hook {
    font-size: var(--cu-font-lead);
  }
}

/* Reproduciendo: en un teléfono el video toma el ancho de la tarjeta (hasta 300 px) y el texto
   baja; con lugar, quedan lado a lado. */
.own-video--open .own-video__layout {
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  justify-items: start;
}

.own-video--open .own-video__player {
  width: min(100%, 300px);
  justify-self: center;
}

@media (min-width: 600px) {
  .own-video--open .own-video__layout {
    grid-template-columns: minmax(0, 300px) minmax(0, 1fr);
  }

  .own-video--open .own-video__player {
    width: 100%;
  }
}
</style>
