<template>
  <!--
    La galería de fotos de un aviso: la foto entera sobre un fondo oscuro (nunca recortada: es lo
    que se está comprando), flechas y deslizamiento, «Foto n de N», «Ampliar» al visor a pantalla
    completa (directory/PhotoViewer, con zoom) y la tira de miniaturas.

    Salió de la vista rápida (comp aprobado el 2026-12-02) para que las fichas de autos, motos y
    computadoras dejen de dibujar cada una su propia tira con la barra gris del navegador. La tira
    sigue a los referentes del rubro (Carvana, Kavak, Mercado Libre): sin barra, con los bordes
    desvanecidos cuando hay más fotos de un lado, flechas sólo si desborda y con mouse, y la
    miniatura de la foto actual siempre a la vista.

    `framed`: la versión de una página (un marco con su radio, la tira sobre el fondo de la página).
    Sin `framed` llena a su contenedor, que pone el fondo oscuro (la columna de la vista rápida).
    Con `--gallery-min` y `--gallery-ratio`, o con `--gallery-height`, el contenedor elige el alto de
    la foto.
  -->
  <div
    class="dir-gallery"
    :class="{ 'dir-gallery--framed': framed }"
    role="region"
    :aria-label="t('photos')"
    @keydown.left="onArrow($event, -1)"
    @keydown.right="onArrow($event, 1)"
  >
    <div class="dir-gallery__stage" :aria-busy="pending > 0">
      <!-- Las flechas también en el celular, de 48 px: deslizar la foto no se descubre solo. -->
      <VWindow
        v-if="pictures.length"
        v-model="current"
        :show-arrows="pictures.length < 2 ? false : compact ? true : 'hover'"
        class="dir-gallery__window"
      >
        <!-- La clave es el lugar y no la URL: cuando llega una copia mejor de la misma foto, el
             navegador deja la anterior a la vista hasta tener la nueva, sin un cuadro negro. En la
             vista rápida la foto ya vino con la tarjeta: `sync` la pinta en el primer cuadro. -->
        <VWindowItem v-for="(url, position) in pictures" :key="position" :value="position">
          <img
            v-if="!failed.has(url)"
            :src="url"
            :alt="t('photoOf', { n: position + 1, total: pictures.length, title })"
            class="dir-gallery__photo"
            referrerpolicy="no-referrer"
            :decoding="position === current && !priority ? 'sync' : 'async'"
            :loading="position === current ? 'eager' : 'lazy'"
            :fetchpriority="priority && position === 0 ? 'high' : undefined"
            @click="viewerOpen = true"
            @error="markFailed(url)"
          />
          <span v-else class="dir-gallery__nophoto">
            <VIcon icon="mdi-image-off-outline" size="48" />
          </span>
        </VWindowItem>
      </VWindow>
      <span v-else class="dir-gallery__nophoto">
        <VIcon :icon="noPhotoIcon" size="56" />
        <span v-if="noPhotoLabel">{{ noPhotoLabel }}</span>
      </span>

      <div v-if="pictures.length" class="dir-gallery__tools">
        <VBtn
          v-if="downloadable"
          icon="mdi-download"
          size="small"
          variant="flat"
          :loading="saving"
          :aria-label="t('download')"
          data-testid="gallery-download"
          @click="download"
        />
        <VBtn
          prepend-icon="mdi-arrow-expand"
          size="small"
          variant="flat"
          class="text-none"
          :title="t('fullscreen')"
          data-testid="gallery-fullscreen"
          @click="viewerOpen = true"
          >{{ t('enlarge') }}</VBtn
        >
      </div>
      <!-- De qué portal es la foto: las de alquileres son de terceros. -->
      <span v-if="credits[current]" class="dir-gallery__credit">{{ credits[current] }}</span>
      <span v-if="pictureCount > 1" class="dir-gallery__counter" aria-live="polite">
        {{ t('photoN', { n: current + 1, total: pictureCount }) }}
      </span>
    </div>

    <div
      v-if="showThumbs || stripReserved"
      class="dir-gallery__strip"
      :class="{ 'dir-gallery__strip--reserved': stripReserved }"
    >
      <div
        v-if="showThumbs"
        ref="track"
        class="dir-gallery__thumbs cu-edge-fade"
        :style="edgeFade"
        data-testid="gallery-thumbs"
        @scroll.passive="measure"
      >
        <VBtn
          v-for="(url, position) in pictures"
          :key="url"
          variant="text"
          :ripple="false"
          class="dir-gallery__thumb"
          :class="{ 'dir-gallery__thumb--active': position === current }"
          :aria-label="t('photoN', { n: position + 1, total: pictures.length })"
          :aria-pressed="position === current"
          :disabled="failed.has(url)"
          @click="current = position"
        >
          <img
            class="cu-cover"
            :src="url"
            alt=""
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
          />
        </VBtn>
        <!-- Las fotos que todavía no llegaron ya ocupan su lugar: la tira no salta al cargar. -->
        <span
          v-for="n in pending"
          :key="`pending-${n}`"
          class="dir-gallery__thumb-pending"
          aria-hidden="true"
        />
      </div>
      <!-- Para el mouse, que no desliza de costado; con el teclado se llega a cada miniatura. -->
      <VBtn
        v-if="canPrev"
        class="dir-gallery__page dir-gallery__page--prev"
        icon="mdi-chevron-left"
        size="small"
        variant="flat"
        tabindex="-1"
        aria-hidden="true"
        @click="page(-1)"
      />
      <VBtn
        v-if="canNext"
        class="dir-gallery__page dir-gallery__page--next"
        icon="mdi-chevron-right"
        size="small"
        variant="flat"
        tabindex="-1"
        aria-hidden="true"
        @click="page(1)"
      />
    </div>

    <DirectoryPhotoViewer
      v-model:open="viewerOpen"
      v-model:index="current"
      :pictures="pictures"
      :credits="credits"
      :downloadable="downloadable"
      :title="title"
      :download-name="fileName"
    />
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { slugifyText } from '~/utils/longform'

const props = withDefaults(
  defineProps<{
    pictures: readonly string[]
    title: string
    /** El nombre del archivo sin número ni extensión ("toyota-corolla-cross-2021"); si no, el título. */
    downloadName?: string
    /** El crédito de cada foto, en el orden de `pictures`: «Foto: InfoCasas». */
    credits?: readonly (string | null | undefined)[]
    /** Cuántas fotos tiene el aviso aunque no hayan llegado todas (la tira les guarda lugar). */
    pictureTotal?: number | null
    /** Apagado cuando las fotos son de terceros. */
    downloadable?: boolean
    thumbs?: boolean
    /**
     * El renglón de las miniaturas ocupa su lugar desde el principio, haya una foto o veinte: en un
     * aviso de Facebook las demás llegan después de abrir y la foto se achicaba de golpe.
     */
    reserveStrip?: boolean
    framed?: boolean
    /** La primera foto es lo más grande de la página: el navegador la pide antes que el resto. */
    priority?: boolean
    noPhotoIcon?: string
    noPhotoLabel?: string
  }>(),
  {
    downloadName: '',
    credits: () => [],
    pictureTotal: null,
    downloadable: true,
    thumbs: true,
    reserveStrip: false,
    framed: false,
    priority: false,
    noPhotoIcon: 'mdi-image-outline',
    noPhotoLabel: '',
  }
)
/** La foto a la vista, como índice en `pictures`. */
const current = defineModel<number>('index', { default: 0 })
/** El visor a pantalla completa; quien lo contiene puede cerrarlo (la vista rápida, al cerrarse). */
const viewerOpen = defineModel<boolean>('viewer', { default: false })

const { smAndDown } = useDisplay()
const compact = computed(() => smAndDown.value)

watch(
  () => props.pictures.length,
  length => {
    if (current.value >= length) current.value = 0
  }
)

const failed = ref(new Set<string>())
function markFailed(url: string) {
  failed.value = new Set(failed.value).add(url)
}

const pictureCount = computed(() => Math.max(props.pictures.length, props.pictureTotal ?? 0))
/** Lugares reservados en la tira; con un tope, que una galería de 60 no la llene de cuadros. */
const pending = computed(() =>
  props.pictures.length ? Math.min(pictureCount.value - props.pictures.length, 12) : 0
)
const showThumbs = computed(() => props.thumbs && pictureCount.value > 1 && !!props.pictures.length)
const stripReserved = computed(() => props.thumbs && props.reserveStrip)

/** De foto en foto con las flechas del teclado, salvo en un campo que las usa. */
function onArrow(event: KeyboardEvent, delta: -1 | 1) {
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [role="slider"]')) return
  const next = current.value + delta
  if (next < 0 || next >= props.pictures.length) return
  event.preventDefault()
  current.value = next
}

const track = ref<HTMLElement | null>(null)
const { canPrev, canNext, measure, page, reveal, edgeFade } = useScrollEdges(track)
// La miniatura de la foto actual, siempre a la vista: al pasar con las flechas grandes, la tira la
// sigue (sin mover la página).
watch(
  () => props.pictures.length,
  () => nextTick(measure)
)
watch(current, async position => {
  await nextTick()
  reveal(track.value?.children[position] as HTMLElement | undefined)
})

const { saving, download: downloadPhoto } = usePhotoDownload()
const fileName = computed(() => props.downloadName || slugifyText(props.title))
const download = () =>
  downloadPhoto(props.pictures[current.value], fileName.value, current.value + 1)

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      photos: 'Fotos del aviso',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      download: 'Descargar la foto',
      fullscreen: 'Ver las fotos a pantalla completa',
      enlarge: 'Ampliar',
    },
    en: {
      photos: 'Listing photos',
      photoN: 'Photo {n} of {total}',
      photoOf: 'Photo {n} of {total}: {title}',
      download: 'Download the photo',
      fullscreen: 'See the photos full screen',
      enlarge: 'Enlarge',
    },
    pt: {
      photos: 'Fotos do anúncio',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      download: 'Baixar a foto',
      fullscreen: 'Ver as fotos em tela cheia',
      enlarge: 'Ampliar',
    },
  },
})
</script>

<style scoped>
.dir-gallery {
  /* El alto de la foto lo elige quien contiene la galería con --gallery-min y --gallery-ratio, o con
     --gallery-height (sin declararlos acá: una regla del contenedor con la misma especificidad perdería por el orden). */
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  min-width: 0;
  min-height: 0;
}
.dir-gallery__stage {
  position: relative;
  display: grid;
  min-height: var(--gallery-min, 320px);
  height: var(--gallery-height, auto);
  aspect-ratio: var(--gallery-ratio, auto);
}
.dir-gallery__window,
.dir-gallery__window :deep(.v-window__container),
.dir-gallery__window :deep(.v-window-item) {
  height: 100%;
}
.dir-gallery__photo {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  cursor: zoom-in;
}
/* Descargar y Ampliar, sobre la foto: botones claros sobre el fondo oscuro. */
.dir-gallery__tools {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 8px;
  z-index: 1;
}
.dir-gallery__tools .v-btn,
.dir-gallery__page.v-btn {
  /* on-dark */
  background: rgba(255, 255, 255, 0.92);
  color: #141a2b;
  min-height: 40px;
}
.dir-gallery__tools .v-btn:not(.v-btn--icon) {
  padding-inline: 12px 16px;
  font-weight: 600;
}
/* Las flechas de la foto, también en el celular: 48 px, claras sobre el fondo oscuro. */
.dir-gallery__window :deep(.v-window__controls) {
  padding-inline: 8px;
}
.dir-gallery__window :deep(.v-window__controls .v-btn) {
  /* on-dark */
  width: 48px;
  height: 48px;
  background: rgba(255, 255, 255, 0.92);
  color: #141a2b;
}
.dir-gallery__nophoto {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  height: 100%;
  min-height: min(240px, var(--gallery-height, 240px));
  color: #5d6780;
  font-size: 0.875rem;
}
/* El texto sobre el fondo oscuro fijo lleva su propia tinta (4,5:1), no la del ícono. */
.dir-gallery__nophoto span {
  color: #aab2c5;
}
.dir-gallery__counter,
.dir-gallery__credit {
  position: absolute;
  bottom: 12px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  pointer-events: none;
}
.dir-gallery__counter {
  right: 12px;
  font-variant-numeric: tabular-nums;
}
.dir-gallery__credit {
  left: 12px;
  max-width: calc(100% - 128px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dir-gallery__strip {
  position: relative;
  min-width: 0;
}
/* Lo que mide la tira con fotos: la miniatura (4:3) más su aire de 12 px arriba y abajo. */
.dir-gallery__strip--reserved {
  min-height: calc(var(--gallery-thumb, 72px) * 0.75 + 24px);
}
.dir-gallery__thumbs {
  display: flex;
  gap: 8px;
  padding: 12px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  /* Se desliza con el dedo o con las flechas de la tira; la barra gris sólo ensuciaba. */
  scrollbar-width: none;
}
.dir-gallery__thumbs::-webkit-scrollbar {
  display: none;
}
/* Un VBtn sin su caja: la miniatura es la foto, con el borde de la elegida. Las demás, un poco
   apagadas: la elegida se encuentra de un vistazo. */
.dir-gallery__thumb.v-btn {
  flex: 0 0 auto;
  width: var(--gallery-thumb, 72px);
  min-width: 0;
  height: auto;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: #121a2e;
  cursor: pointer;
  opacity: 0.72;
  scroll-snap-align: start;
  transition:
    opacity 160ms ease-out,
    border-color 160ms ease-out;
}
.dir-gallery__thumb :deep(.v-btn__content) {
  width: 100%;
  height: 100%;
}
.dir-gallery__thumb.v-btn:hover,
.dir-gallery__thumb.dir-gallery__thumb--active {
  opacity: 1;
}
.dir-gallery__thumb.dir-gallery__thumb--active {
  border-color: rgb(var(--v-theme-primary));
}
.dir-gallery__thumb:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
/* El lugar de una foto que todavía no llegó: la misma caja, sin foto. */
.dir-gallery__thumb-pending {
  flex: 0 0 auto;
  width: var(--gallery-thumb, 72px);
  aspect-ratio: 4 / 3;
  border-radius: 8px;
  background: #121a2e;
}
/* Las flechas de la tira, sobre sus bordes desvanecidos. */
.dir-gallery__page.v-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  min-height: 32px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
}
.dir-gallery__page--prev {
  left: 4px;
}
.dir-gallery__page--next {
  right: 4px;
}
/* En una pantalla táctil la tira se desliza con el dedo: las flechas sobran. */
@media (hover: none) {
  .dir-gallery__page.v-btn {
    display: none;
  }
}

/* En una página: la foto en su marco, la tira sobre el fondo de la página. */
.dir-gallery--framed {
  --gallery-min: 0px;
  --gallery-ratio: 4 / 3;
  --gallery-thumb: 88px;
}
.dir-gallery--framed .dir-gallery__stage {
  overflow: hidden;
  border-radius: var(--cu-radius-md);
  /* Las fotos de los avisos vienen de cualquier tamaño: un fondo oscuro las enmarca a todas igual. */
  background: #0a0e1a;
  border: 1px solid var(--cu-panel-stroke);
}
/* En el tema oscuro ese fondo es el de la página: el marco desaparecía y «Foto n de N» quedaba
   suelto en una esquina sin nada alrededor (dueño, 12/12/2026). La superficie de las tarjetas lo
   devuelve a la vista sin aclarar la foto. */
.v-theme--dark .dir-gallery--framed .dir-gallery__stage {
  background: rgb(var(--v-theme-surface));
}
.dir-gallery--framed .dir-gallery__thumbs {
  padding: 8px 2px 4px;
}
.dir-gallery--framed .dir-gallery__thumb:focus-visible {
  outline-color: rgb(var(--v-theme-primary));
}
@media (max-width: 599.98px) {
  .dir-gallery--framed {
    --gallery-thumb: 72px;
  }
}
</style>
