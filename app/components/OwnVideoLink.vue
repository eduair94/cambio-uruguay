<!--
  OwnVideoLink — el video corto del canal propio que resume esta página, como enlace que abre un
  popup.

  Para las páginas donde el lector viene a HACER algo: buscar un auto, sacar la cuenta de la
  patente, mirar su fecha de cobro. Ahí la tarjeta de `OwnVideoHook` (~200 px, y 600 al reproducir)
  empujaba el buscador fuera de la primera pantalla del teléfono (dueño, 2026-12-23). El enlace
  ocupa un renglón que ya existe o uno propio, y el video corre en un popup: la página no se mueve.
  En una guía, donde el video compite con la lectura y no con una herramienta, va `OwnVideoHook`.

  Es un enlace de verdad al Short: sin JavaScript lleva a YouTube. Con JavaScript, nada de YouTube
  hasta el toque: el reproductor se monta recién con el popup abierto, y al cerrarlo se desmonta,
  así que el sonido se corta.

    <OwnVideoLink page="/autos-usados-uruguay" short />
-->
<template>
  <PopupLink
    v-if="video"
    :href="ownVideoUrl(video)"
    icon="mdi-youtube"
    icon-color="#cc0000"
    target="_blank"
    rel="noopener"
    :aria-label="`${label}: ${video.hook}`"
    data-cta="own-video-open"
    @open="open = true"
  >
    {{ label }}
  </PopupLink>

  <VDialog
    v-if="video"
    :model-value="open"
    max-width="400"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="own-video-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="onEnter"
    @after-leave="restoreFocus"
  >
    <VCard>
      <DialogHeader
        ref="header"
        compact
        :title="video.hook"
        :title-id="titleId"
        :close-label="t('close')"
        @close="open = false"
      />
      <VCardText class="own-video-dialog">
        <div class="own-video-dialog__player">
          <VideosEmbed
            ref="player"
            vertical
            :video-id="video.videoId"
            :title="video.title"
            :thumbnail="ownVideoThumbnail(video)"
          />
        </div>
        <a
          :href="OWN_CHANNEL.url"
          target="_blank"
          rel="noopener"
          class="cu-link cu-target"
          @click="onChannel"
        >
          {{ t('channel') }}
        </a>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import {
  OWN_CHANNEL,
  ownVideoFor,
  ownVideoLength,
  ownVideoThumbnail,
  ownVideoUrl,
} from '~/utils/ownVideos'

const props = defineProps<{
  /** Ruta del sitio (sin locale): sin un video vigente de esa página no se dibuja nada. */
  page: string
  /** Sólo «Video», para un renglón que comparte con otros enlaces. */
  short?: boolean
}>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      video: 'Video',
      watch: 'Ver el video ({length})',
      close: 'Cerrar',
      channel: 'Más videos en el canal',
    },
    en: {
      video: 'Video',
      watch: 'Watch the video ({length}, in Spanish)',
      close: 'Close',
      channel: 'More videos on the channel',
    },
    pt: {
      video: 'Vídeo',
      watch: 'Ver o vídeo ({length}, em espanhol)',
      close: 'Fechar',
      channel: 'Mais vídeos no canal',
    },
  },
})

const route = useRoute()
const track = useTrack()
const today = useOwnVideoToday()
const video = computed(() => ownVideoFor(props.page, today.value))
const label = computed(() =>
  props.short ? t('video') : t('watch', { length: ownVideoLength(video.value?.seconds ?? 0) })
)

const open = ref(false)
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const player = ref<{ play: () => void } | null>(null)

/** El toque en el enlace ya fue el «play»: pedir otro adentro del popup sería un paso de más. */
function onEnter() {
  header.value?.focus({ preventScroll: true })
  player.value?.play()
}

function onChannel() {
  track('own_video_click', {
    video_id: video.value?.videoId,
    link_kind: 'channel',
    content_path: route.path,
  })
}
</script>

<style scoped>
.own-video-dialog {
  display: grid;
  justify-items: center;
  gap: 8px;
}

/* El video entero a la vista, sin deslizar: el ancho sale del alto que queda (9/16) una vez
   descontados el margen del popup, su encabezado y el enlace de abajo. */
.own-video-dialog__player {
  width: min(100%, calc((100dvh - 200px) * 9 / 16));
}
</style>
