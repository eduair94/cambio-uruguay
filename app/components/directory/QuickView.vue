<template>
  <!--
    Vista rápida de un aviso: galería y lo esencial sin salir de la lista, con flechas para pasar
    al aviso anterior o siguiente de la MISMA lista. Comp aprobado el 2026-12-02
    (https://claude.ai/code/artifact/970d0f1d-a629-45f0-88fd-eb71475cd8fd). Es sólo presentación:
    cada directorio le pasa sus datos ya armados (ver components/cars/QuickView.vue).

    Celular: VDialog a pantalla completa con los dos pasos que siguen fijos abajo. Escritorio: un
    diálogo de 960 px, galería a la izquierda. La galería es un VWindow (registrado en el plugin,
    se desliza con el dedo) y no un VCarousel, que sumaría su peso a todas las páginas.

    Atrás (el botón o el gesto del celular) la cierra en vez de salir de la lista
    (composables/useOverlayHistory.ts), y al cerrarse el foco vuelve a quien la abrió.
  -->
  <VDialog
    :model-value="open"
    :fullscreen="compact"
    :max-width="compact ? undefined : 960"
    transition="quick-view-transition"
    class="quick-view-dialog"
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="quick-view"
    @update:model-value="syncOpen"
  >
    <div
      class="quick-view"
      :class="{ 'quick-view--compact': compact }"
      @keydown.left="onArrow($event, 'prev')"
      @keydown.right="onArrow($event, 'next')"
    >
      <header class="quick-view__bar cu-dialog-tone">
        <VBtn
          v-if="compact"
          icon="mdi-close"
          variant="text"
          :aria-label="t('close')"
          data-testid="quick-view-close"
          @click="emit('update:open', false)"
        />
        <span class="quick-view__position" aria-live="polite">
          {{ positionLabel }}
        </span>
        <!-- Al pasar de aviso se anuncia también cuál es, no sólo su número. -->
        <span class="d-sr-only" aria-live="polite">{{ title }}</span>
        <VBtn
          ref="prevBtn"
          icon="mdi-chevron-left"
          variant="text"
          :disabled="!hasPrev"
          :aria-label="t('prev')"
          data-testid="quick-view-prev"
          @click="emit('prev')"
        />
        <VBtn
          ref="nextBtn"
          icon="mdi-chevron-right"
          variant="text"
          :disabled="!hasNext"
          :aria-label="t('next')"
          data-testid="quick-view-next"
          @click="emit('next')"
        />
        <VBtn
          v-if="!compact"
          icon="mdi-close"
          variant="text"
          :aria-label="t('close')"
          data-testid="quick-view-close"
          @click="emit('update:open', false)"
        />
      </header>

      <div class="quick-view__scroll">
        <div class="quick-view__media">
          <div
            ref="galleryEl"
            class="quick-view__gallery"
            :aria-label="t('photos')"
            :aria-busy="pendingPictures > 0"
          >
            <!-- Uno nuevo por aviso: al cambiarle las fotos, VWindow conservaba la selección
                 anterior y un aviso abría en su sexta foto. -->
            <VWindow
              v-if="pictures.length"
              :key="listingId"
              v-model="photo"
              :show-arrows="compact || pictures.length < 2 ? false : 'hover'"
              class="quick-view__window"
            >
              <VWindowItem v-for="(url, index) in pictures" :key="url" :value="index">
                <img
                  v-if="!failed.has(url)"
                  :src="url"
                  :alt="t('photoOf', { n: index + 1, total: pictures.length, title })"
                  class="quick-view__photo"
                  referrerpolicy="no-referrer"
                  :loading="index === 0 ? 'eager' : 'lazy'"
                  @click="viewerOpen = true"
                  @error="markFailed(url)"
                />
                <span v-else class="quick-view__nophoto">
                  <VIcon icon="mdi-image-off-outline" size="48" />
                </span>
              </VWindowItem>
            </VWindow>
            <span v-else class="quick-view__nophoto">
              <VIcon :icon="noPhotoIcon" size="56" />
              <span v-if="noPhotoLabel">{{ noPhotoLabel }}</span>
            </span>
            <div v-if="pictures.length" class="quick-view__tools">
              <VBtn
                v-if="downloadable"
                icon="mdi-download"
                size="small"
                variant="flat"
                :loading="saving"
                :aria-label="t('download')"
                data-testid="quick-view-download"
                @click="download"
              />
              <VBtn
                icon="mdi-fullscreen"
                size="small"
                variant="flat"
                :aria-label="t('fullscreen')"
                data-testid="quick-view-fullscreen"
                @click="viewerOpen = true"
              />
            </div>
            <!-- De qué portal es la foto: las de alquileres son de terceros. -->
            <span v-if="credits[photo]" class="quick-view__credit">{{ credits[photo] }}</span>
            <span v-if="pictureCount > 1" class="quick-view__counter">
              {{ photo + 1 }} / {{ pictureCount }}
            </span>
          </div>
          <div v-if="showThumbs" class="quick-view__thumbs">
            <VBtn
              v-for="(url, index) in pictures"
              :key="url"
              variant="text"
              :ripple="false"
              class="quick-view__thumb"
              :class="{ 'quick-view__thumb--active': index === photo }"
              :aria-label="t('photoN', { n: index + 1, total: pictures.length })"
              :aria-pressed="index === photo"
              @click="photo = index"
            >
              <img :src="url" alt="" loading="lazy" referrerpolicy="no-referrer" />
            </VBtn>
            <!-- Las fotos que todavía no llegaron ya ocupan su lugar: la tira no salta al cargar. -->
            <span
              v-for="n in pendingPictures"
              :key="`pending-${n}`"
              class="quick-view__thumb-pending"
              aria-hidden="true"
            />
          </div>
          <div v-if="$slots['media-note']" class="quick-view__media-note">
            <slot name="media-note" />
          </div>
          <VProgressLinear
            v-if="loading"
            indeterminate
            color="primary"
            height="2"
            class="quick-view__loading"
            :aria-label="t('loading')"
          />
        </div>

        <div class="quick-view__body">
          <div class="quick-view__heading">
            <h2 :id="titleId" class="quick-view__title">{{ title }}</h2>
            <p v-if="subtitle" class="quick-view__subtitle">{{ subtitle }}</p>
          </div>
          <VAlert
            v-for="notice in notices"
            :key="notice.text"
            :type="notice.type"
            variant="outlined"
            density="compact"
          >
            {{ notice.text }}
          </VAlert>
          <p class="quick-view__price" data-testid="quick-view-price">
            {{ price }}
            <span v-if="priceLabel" class="quick-view__price-label">{{ priceLabel }}</span>
            <small v-if="priceNote">{{ priceNote }}</small>
          </p>
          <VAlert
            v-if="compare"
            type="success"
            :icon="compareIcon"
            density="compact"
            class="quick-view__compare"
          >
            {{ compare }}
          </VAlert>
          <!-- Lo que este directorio tiene para decir antes de la ficha de datos (en alquileres,
               el barrio frente a los demás: lo que ningún portal dice va arriba de lo que todos dicen). -->
          <slot name="lead" />
          <dl v-if="facts.length" class="quick-view__facts">
            <div v-for="fact in facts" :key="fact.label" class="quick-view__fact">
              <dt>{{ fact.label }}</dt>
              <dd>{{ fact.value }}</dd>
            </div>
          </dl>
          <slot />
        </div>
      </div>

      <footer class="quick-view__actions">
        <div v-if="$slots.actions" class="quick-view__extra"><slot name="actions" /></div>
        <!-- Con una acción propia en el pie (el corazón de alquileres) no entran dos botones de
             texto: «Aviso original» se partía en dos renglones a 390 px, y en escritorio «Ver en
             Mercado Libre» mandaba «Ver ficha completa» a un segundo renglón (medido en producción a
             1280 px, 5/12/2026). El ícono es el mismo que lleva la tarjeta de la lista. -->
        <VBtn
          v-if="
            externalHref && (externalIcon === 'always' || (compact && externalIcon === 'compact'))
          "
          :href="externalHref"
          target="_blank"
          :rel="externalRel"
          icon="mdi-open-in-new"
          size="44"
          variant="text"
          color="link"
          :aria-label="externalLabel || t('original')"
          :title="externalLabel || t('original')"
          data-testid="quick-view-external"
        />
        <VBtn
          v-else-if="externalHref"
          :href="externalHref"
          target="_blank"
          :rel="externalRel"
          variant="outlined"
          append-icon="mdi-open-in-new"
          data-testid="quick-view-external"
        >
          <!-- En el celular el botón es de medio ancho: «Ver en Facebook Marketplace» ocupaba tres renglones. -->
          {{ compact ? t('original') : externalLabel }}
        </VBtn>
        <VBtn
          :to="detailTo"
          color="primary"
          data-testid="quick-view-detail"
          @click="emit('detail')"
        >
          {{ compact ? t('detailShort') : t('detail') }}
        </VBtn>
      </footer>
    </div>
    <DirectoryPhotoViewer
      v-model:open="viewerOpen"
      v-model:index="photo"
      :pictures="pictures"
      :credits="credits"
      :downloadable="downloadable"
      :title="title"
      :download-name="downloadName || slugifyText(title)"
    />
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import type { QuickViewFact, QuickViewNotice } from '~/utils/directoryQuickView'
import { slugifyText } from '~/utils/longform'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    pictures: readonly string[]
    price: string
    priceNote?: string | null
    /** Una línea contra autos iguales; sólo cuando hay con qué comparar. */
    compare?: string | null
    notices?: readonly QuickViewNotice[]
    facts: readonly QuickViewFact[]
    detailTo: string
    externalHref?: string | null
    externalLabel?: string
    /** El enlace al aviso original va sólo como ícono (44 px): nunca, en el celular o siempre. */
    externalIcon?: 'never' | 'compact' | 'always'
    /** «Aviso 3 de 214»: la posición en la lista y su total. */
    position: number
    total: number | null
    hasPrev: boolean
    hasNext: boolean
    /** La ficha (galería completa) todavía no llegó; lo de la lista ya está a la vista. */
    loading?: boolean
    /** El nombre de las fotos descargadas, sin número ni extensión; por defecto, el título. */
    downloadName?: string
    /** Una línea bajo el título: dónde queda («Pocitos, Montevideo»). */
    subtitle?: string
    /** Qué es el precio, a su lado: «Alquiler + gastos comunes». */
    priceLabel?: string
    compareIcon?: string
    /** El ícono (y el texto) del aviso sin fotos: cada directorio pone el suyo. */
    noPhotoIcon?: string
    noPhotoLabel?: string
    /** El crédito de cada foto, en el orden de `pictures`: «Foto: InfoCasas». */
    credits?: readonly (string | null | undefined)[]
    /**
     * Cuántas fotos tiene el aviso cuando `pictures` todavía no las trae todas: el contador dice el
     * total y la tira de miniaturas reserva el lugar de las que faltan.
     */
    pictureTotal?: number | null
    /**
     * La foto en la que abre el aviso (la que se tocó en su tarjeta). Sin valor, cada aviso empieza
     * en la primera y reabrir el mismo lo deja donde estaba.
     */
    startPhoto?: number | null
    /** Apagado cuando las fotos son de terceros. */
    downloadable?: boolean
    /** En el celular, la tira de miniaturas bajo la foto; sin ella quedan el dedo y el contador. */
    compactThumbs?: boolean
    externalRel?: string
  }>(),
  {
    priceNote: null,
    compare: null,
    notices: () => [],
    externalHref: null,
    externalLabel: '',
    externalIcon: 'never',
    loading: false,
    downloadName: '',
    subtitle: '',
    priceLabel: '',
    compareIcon: 'mdi-trending-down',
    noPhotoIcon: 'mdi-car-outline',
    noPhotoLabel: '',
    credits: () => [],
    pictureTotal: null,
    startPhoto: null,
    downloadable: true,
    compactThumbs: true,
    externalRel: 'noopener nofollow',
  }
)
const emit = defineEmits<{
  'update:open': [value: boolean]
  prev: []
  next: []
  /** Se tocó «Ver ficha»: la lista recuerda la búsqueda y el aviso antes de navegar. */
  detail: []
  /** Ya cerrada y con el foco devuelto: la lista puede llevarlo al aviso que quedó a la vista. */
  closed: []
}>()

const { smAndDown } = useDisplay()
const compact = computed(() => smAndDown.value)
const titleId = useId()
const galleryEl = ref<HTMLElement | null>(null)
/** Uno por aviso: al cambiar, la galería se arma de nuevo (ver el VWindow). */
const listingId = computed(() => props.title + props.position)
const startAt = () =>
  Math.min(Math.max(props.startPhoto ?? 0, 0), Math.max(props.pictures.length - 1, 0))
const photo = ref(startAt())
const failed = ref(new Set<string>())
// Otro aviso empieza en su primera foto, o en la que se tocó en su tarjeta.
watch(listingId, () => {
  photo.value = startAt()
})
watch(
  () => props.pictures.length,
  length => {
    if (photo.value >= length) photo.value = 0
  }
)
const pictureCount = computed(() => Math.max(props.pictures.length, props.pictureTotal ?? 0))
/** Lugares reservados en la tira; con un tope, que una galería de 60 no la llene de cuadros. */
const pendingPictures = computed(() =>
  props.pictures.length ? Math.min(pictureCount.value - props.pictures.length, 12) : 0
)
const showThumbs = computed(
  () =>
    pictureCount.value > 1 && props.pictures.length > 0 && (props.compactThumbs || !compact.value)
)
function markFailed(url: string) {
  failed.value = new Set(failed.value).add(url)
}
const viewerOpen = ref(false)

// Atrás cierra la vista rápida en vez de salir de la lista; el de Vuetify queda apagado arriba.
useOverlayHistory(() => props.open, { close: () => emit('update:open', false) })

/** Quien tenía el foco al abrir (la foto o el botón de la tarjeta): ahí vuelve al cerrar. */
let opener: HTMLElement | null = null
function rememberOpener() {
  const active = document.activeElement
  opener = active instanceof HTMLElement && active !== document.body ? active : null
}
if (import.meta.client && props.open) rememberOpener()
watch(
  () => props.open,
  async (open, was) => {
    if (open === was) return
    if (open) {
      rememberOpener()
      if (props.startPhoto !== null) photo.value = startAt()
      return
    }
    // Cerrar la vista rápida cierra también la pantalla completa.
    viewerOpen.value = false
    const target = opener
    opener = null
    await nextTick()
    if (target?.isConnected) target.focus({ preventScroll: true })
    emit('closed')
  }
)
const { saving, download: downloadPhoto } = usePhotoDownload()
const download = () =>
  downloadPhoto(
    props.pictures[photo.value],
    props.downloadName || slugifyText(props.title),
    photo.value + 1
  )

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      close: 'Cerrar',
      prev: 'Aviso anterior',
      next: 'Aviso siguiente',
      position: 'Aviso {n} de {total}',
      positionAlone: 'Aviso {n}',
      photos: 'Fotos del aviso',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      loading: 'Cargando las fotos del aviso',
      detail: 'Ver ficha completa',
      detailShort: 'Ver ficha',
      original: 'Aviso original',
      download: 'Descargar la foto',
      fullscreen: 'Ver las fotos a pantalla completa',
    },
    en: {
      close: 'Close',
      prev: 'Previous listing',
      next: 'Next listing',
      position: 'Listing {n} of {total}',
      positionAlone: 'Listing {n}',
      photos: 'Listing photos',
      photoN: 'Photo {n} of {total}',
      photoOf: 'Photo {n} of {total}: {title}',
      loading: 'Loading the listing photos',
      detail: 'See full listing',
      detailShort: 'Full listing',
      original: 'Original listing',
      download: 'Download the photo',
      fullscreen: 'See the photos full screen',
    },
    pt: {
      close: 'Fechar',
      prev: 'Anúncio anterior',
      next: 'Próximo anúncio',
      position: 'Anúncio {n} de {total}',
      positionAlone: 'Anúncio {n}',
      photos: 'Fotos do anúncio',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      loading: 'Carregando as fotos do anúncio',
      detail: 'Ver anúncio completo',
      detailShort: 'Ver anúncio',
      original: 'Anúncio original',
      download: 'Baixar a foto',
      fullscreen: 'Ver as fotos em tela cheia',
    },
  },
})
const positionLabel = computed(() => {
  const n = props.position.toLocaleString(locale.value)
  return props.total
    ? t('position', { n, total: props.total.toLocaleString(locale.value) })
    : t('positionAlone', { n })
})

/** VDialog reemite su modelo al montar: sólo se propaga un cambio real (ver directory/FilterPanel). */
function syncOpen(value: boolean) {
  if (value !== props.open) emit('update:open', value)
}

// En el primer aviso o en el último, la flecha que se acaba de usar se deshabilita: el foco se
// pasa a la otra, que si no caía al body y el teclado quedaba fuera del diálogo.
const prevBtn = ref<{ $el?: HTMLElement } | null>(null)
const nextBtn = ref<{ $el?: HTMLElement } | null>(null)
watch(
  () => [props.hasPrev, props.hasNext] as const,
  ([hasPrev, hasNext]) => {
    const active = document.activeElement
    const prev = prevBtn.value?.$el
    const next = nextBtn.value?.$el
    if (!hasPrev && hasNext && active === prev) next?.focus()
    else if (!hasNext && hasPrev && active === next) prev?.focus()
  },
  // Antes de que el botón se deshabilite: un botón deshabilitado ya perdió el foco.
  { flush: 'pre' }
)

/**
 * Las flechas del teclado pasan de aviso. Dentro de la galería las maneja el VWindow (de foto en
 * foto), y en un campo o botón con su propio uso de las flechas no se tocan.
 */
function onArrow(event: KeyboardEvent, direction: 'prev' | 'next') {
  const target = event.target as HTMLElement | null
  if (target && galleryEl.value?.contains(target)) return
  if (target?.closest('input, textarea, select, [role="slider"]')) return
  if (direction === 'prev' ? !props.hasPrev : !props.hasNext) return
  event.preventDefault()
  emit(direction)
}
</script>

<style scoped>
.quick-view {
  display: grid;
  /* Mitad y mitad: con la galería más ancha los dos botones del pie no entraban en un renglón. */
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'media bar'
    'media body'
    'media actions';
  max-height: min(640px, calc(100dvh - 48px));
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 16px 40px rgba(20, 25, 40, 0.14);
}
.quick-view__bar {
  grid-area: bar;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 8px 0 20px;
}
.quick-view__position {
  flex: 1;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
}
.quick-view__media {
  grid-area: media;
  position: relative;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  /* Las fotos de los avisos vienen de cualquier tamaño: un fondo oscuro las enmarca a todas igual. */
  background: #0a0e1a;
  min-height: 0;
}
.quick-view__gallery {
  position: relative;
  min-height: 320px;
  display: grid;
}
.quick-view__window,
.quick-view__window :deep(.v-window__container),
.quick-view__window :deep(.v-window-item) {
  height: 100%;
}
.quick-view__photo {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  cursor: zoom-in;
}
/* Descargar y pantalla completa, sobre la foto: botones redondos claros sobre el fondo oscuro. */
.quick-view__tools {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 8px;
  z-index: 1;
}
.quick-view__tools .v-btn {
  /* on-dark */
  background: rgba(255, 255, 255, 0.92);
  color: #141a2b;
}
.quick-view__nophoto {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  height: 100%;
  min-height: 240px;
  color: #5d6780;
  font-size: 0.875rem;
}
/* El texto sobre el fondo oscuro fijo lleva su propia tinta (4,5:1), no la del ícono. */
.quick-view__nophoto span {
  color: #aab2c5;
}
.quick-view__counter {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.quick-view__credit {
  position: absolute;
  left: 12px;
  bottom: 12px;
  max-width: calc(100% - 96px);
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}
.quick-view__thumbs {
  display: flex;
  gap: 8px;
  padding: 12px;
  overflow-x: auto;
  /* Se desliza con el dedo o la rueda; la barra gris sobre el fondo oscuro sólo ensuciaba. */
  scrollbar-width: none;
}
/* Un VBtn sin su caja: la miniatura es la foto, con el borde de la elegida. */
.quick-view__thumb.v-btn {
  flex: 0 0 auto;
  width: 72px;
  min-width: 0;
  height: auto;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: #121a2e;
  cursor: pointer;
}
.quick-view__thumb :deep(.v-btn__content) {
  width: 100%;
  height: 100%;
}
.quick-view__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.quick-view__thumb.quick-view__thumb--active {
  border-color: rgb(var(--v-theme-primary));
}
.quick-view__thumb:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
/* El lugar de una foto que todavía no llegó: la misma caja, sin foto. */
.quick-view__thumb-pending {
  flex: 0 0 auto;
  width: 72px;
  aspect-ratio: 4 / 3;
  border-radius: 8px;
  background: #121a2e;
}
/* Una nota sobre la galería (no se pudo traer el resto), en la columna oscura. */
.quick-view__media-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 0 12px 12px;
  color: #d5dae6;
  font-size: 0.8rem;
  line-height: 1.4;
}
.quick-view__loading {
  position: absolute;
  inset: 0 0 auto;
}
/* En escritorio la galería y los datos son dos columnas; en el celular, una sola zona que se desliza. */
.quick-view__scroll {
  display: contents;
}
.quick-view__body {
  grid-area: body;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 20px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
/* El cuerpo scrollea: cada bloque mide su contenido. Sin esto la tabla (overflow: hidden) quedaba
   en 0 px al sumar consumo y medidas, y VAlert, que trae `flex: 1 1 0%`, quedaba en un renglón
   cortado. */
.quick-view__body > * {
  flex: none;
}
.quick-view__title {
  margin: 0;
  /* Rol Title de DESIGN.md con el peso de Headline, como el encabezado del cajón de filtros. */
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  text-wrap: balance;
}
.quick-view__subtitle {
  margin: 4px 0 0;
  font-size: 0.875rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__price {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}
.quick-view__price-label {
  margin-inline-start: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__price small {
  display: block;
  margin-top: 4px;
  font-size: 0.8rem;
  font-weight: 400;
  letter-spacing: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__compare {
  margin: 0;
  font-size: 0.875rem;
}
.quick-view__facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin: 0;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  overflow: hidden;
}
.quick-view__fact {
  padding: 8px 12px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  min-width: 0;
}
.quick-view__fact:nth-child(odd) {
  border-right: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.quick-view__fact:nth-last-child(1),
.quick-view__fact:nth-last-child(2):nth-child(odd) {
  border-bottom: 0;
}
/* Con un número impar de datos el último ocupa el renglón entero: sin celda vacía al lado. */
.quick-view__fact:last-child:nth-child(odd) {
  grid-column: 1 / -1;
  border-right: 0;
}
.quick-view__fact dt {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__fact dd {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
/* En escritorio cada botón mide su texto («Ver en Mercado Libre» partía en dos renglones). */
.quick-view__actions {
  grid-area: actions;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Lo que suma cada directorio (guardar) va al otro extremo de los dos pasos. */
.quick-view__extra {
  display: flex;
  align-items: center;
  margin-inline-end: auto;
}

/* Celular: una columna, la barra arriba, los dos pasos fijos abajo, todo lo demás se desliza. */
.quick-view--compact {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'bar'
    'scroll'
    'actions';
  height: 100%;
  max-height: none;
  border-radius: 0;
  box-shadow: none;
}
.quick-view--compact .quick-view__bar {
  padding: 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.quick-view--compact .quick-view__position {
  text-align: center;
}
.quick-view--compact .quick-view__scroll {
  grid-area: scroll;
  display: block;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.quick-view--compact .quick-view__body {
  padding: 16px 16px 24px;
  overflow: visible;
}
.quick-view--compact .quick-view__gallery {
  min-height: 0;
  aspect-ratio: 4 / 3;
}
.quick-view--compact .quick-view__actions {
  flex-wrap: nowrap;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
}
/* Los dos pasos se reparten el ancho por igual, con 44 px para el dedo; lo que suma el directorio
   mide lo suyo. */
.quick-view--compact .quick-view__actions > .v-btn {
  flex: 1 1 0;
  min-width: 0;
  min-height: 44px;
}
.quick-view--compact .quick-view__extra {
  flex: none;
  margin-inline-end: 0;
}
</style>

<style>
/*
 * Transición con nombre, no la de VDialog: el plugin registra Vuetify a mano y
 * VDialogTransition no está en la lista (mismo rodeo que components/directory/FilterPanel.vue).
 */
.quick-view-dialog > .v-overlay__content.quick-view-transition-enter-active,
.quick-view-dialog > .v-overlay__content.quick-view-transition-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.16, 1, 0.3, 1),
    transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
.quick-view-dialog > .v-overlay__content.quick-view-transition-enter-from,
.quick-view-dialog > .v-overlay__content.quick-view-transition-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
@media (prefers-reduced-motion: reduce) {
  .quick-view-dialog > .v-overlay__content {
    transition: none !important;
  }
}
/* El diálogo recibe el foco para atraparlo adentro; el anillo visible es el de cada control,
   no un rectángulo alrededor de la tarjeta redondeada. */
.quick-view-dialog > .v-overlay__content:focus-visible {
  outline: none;
}
</style>
