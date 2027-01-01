<template>
  <!--
    Las fotos de un aviso a pantalla completa (comp de la vista rápida v2, aprobado el 2026-12-02):
    fondo negro, la foto entera, flechas y deslizamiento entre fotos, doble clic o doble toque para
    acercar, pellizco en el celular y «Descargar» con un nombre útil. Esc vuelve a la vista rápida,
    y Atrás también: cierra sólo el visor, que es la entrada de más arriba del historial
    (composables/useOverlayHistory.ts).
  -->
  <VDialog
    :model-value="open"
    fullscreen
    transition="photo-viewer-transition"
    class="photo-viewer-dialog"
    :close-on-back="false"
    :aria-label="t('dialog', { title })"
    data-testid="photo-viewer"
    @update:model-value="syncOpen"
  >
    <div class="photo-viewer" @keydown.left.stop="step(-1)" @keydown.right.stop="step(1)">
      <header class="photo-viewer__bar">
        <VBtn
          icon="mdi-close"
          variant="text"
          :aria-label="t('close')"
          data-testid="photo-viewer-close"
          @click="emit('update:open', false)"
        />
        <span class="photo-viewer__position" aria-live="polite">
          {{ t('position', { n: current + 1, total: pictures.length }) }}
        </span>
        <VBtn
          v-if="downloadable"
          icon="mdi-download"
          variant="text"
          :loading="saving"
          :aria-label="t('download')"
          data-testid="photo-viewer-download"
          @click="download"
        />
        <!-- Sin descarga, un hueco del ancho del botón deja «Foto n de total» centrado. -->
        <span v-else class="photo-viewer__spacer" aria-hidden="true" />
      </header>

      <div class="photo-viewer__stage">
        <!-- Con la foto acercada las flechas se esconden por CSS y no con `show-arrows`: VWindow guarda
             sus botones entre un dibujo y otro, y al sacarlos y volver a ponerlos la de «siguiente»
             no volvía a aparecer (Sentry CAMBIO-URUGUAY-BACKEND-40). -->
        <VWindow
          v-model="current"
          :show-arrows="pictures.length > 1 ? 'hover' : false"
          :touch="!zoomed"
          class="photo-viewer__window"
          :class="{ 'photo-viewer__window--zoomed': zoomed }"
        >
          <VWindowItem v-for="(url, index) in pictures" :key="url" :value="index">
            <div
              class="photo-viewer__frame"
              :class="{ 'photo-viewer__frame--zoomed': zoomed && index === current }"
              @dblclick="toggleZoom($event)"
              @wheel.prevent="onWheel"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerUp"
            >
              <img
                :src="url"
                :alt="t('photoOf', { n: index + 1, total: pictures.length, title })"
                class="photo-viewer__photo"
                :style="index === current ? transformStyle : undefined"
                referrerpolicy="no-referrer"
                draggable="false"
                :loading="Math.abs(index - current) <= 1 ? 'eager' : 'lazy'"
              />
            </div>
          </VWindowItem>
        </VWindow>
      </div>

      <footer v-if="pictures.length > 1" class="photo-viewer__thumbs">
        <VBtn
          v-for="(url, index) in pictures"
          :key="url"
          variant="text"
          :ripple="false"
          class="photo-viewer__thumb"
          :class="{ 'photo-viewer__thumb--active': index === current }"
          :aria-label="t('photoN', { n: index + 1, total: pictures.length })"
          :aria-pressed="index === current"
          @click="current = index"
        >
          <img :src="url" alt="" class="cu-cover" loading="lazy" referrerpolicy="no-referrer" />
        </VBtn>
      </footer>
      <p class="photo-viewer__hint">
        <span v-if="credits[current]" class="photo-viewer__credit">{{ credits[current] }}</span>
        {{ t(compact ? 'hintTouch' : 'hintMouse') }}
      </p>
    </div>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'

const props = withDefaults(
  defineProps<{
    open: boolean
    pictures: readonly string[]
    /** La foto abierta, como índice en `pictures`. */
    index: number
    title: string
    /** El nombre del archivo sin número ni extensión ("toyota-corolla-cross-2021"). */
    downloadName: string
    /** El crédito de cada foto, en el orden de `pictures`: «Foto: InfoCasas». */
    credits?: readonly (string | null | undefined)[]
    /** Apagado cuando las fotos son de terceros. */
    downloadable?: boolean
  }>(),
  { credits: () => [], downloadable: true }
)
const emit = defineEmits<{ 'update:open': [value: boolean]; 'update:index': [value: number] }>()

// Atrás cierra el visor y deja abierta la vista rápida; el de Vuetify queda apagado arriba.
useOverlayHistory(() => props.open, { close: () => emit('update:open', false) })

const { smAndDown } = useDisplay()
const compact = computed(() => smAndDown.value)

const current = computed({
  get: () => Math.min(props.index, Math.max(0, props.pictures.length - 1)),
  set: value => emit('update:index', value),
})
function step(delta: number) {
  if (zoomed.value) return
  const next = current.value + delta
  if (next >= 0 && next < props.pictures.length) current.value = next
}

// --- Zoom: doble clic o doble toque alterna 2,5×; con dos dedos, pellizco; con la rueda, de a
// poco hacia el cursor; acercada, se arrastra.
const MAX_SCALE = 4
const scale = ref(1)
const offset = reactive({ x: 0, y: 0 })
const zoomed = computed(() => scale.value > 1.01)
const transformStyle = computed(() =>
  zoomed.value
    ? { transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale.value})` }
    : undefined
)
function resetZoom() {
  scale.value = 1
  offset.x = 0
  offset.y = 0
}
watch(current, resetZoom)
watch(
  () => props.open,
  open => {
    if (!open) resetZoom()
  }
)

// En el celular llegan el doble toque propio y, a veces, también el `dblclick` del navegador.
let lastToggle = 0
function toggleZoom(event: MouseEvent) {
  const now = Date.now()
  if (now - lastToggle < 350) return
  lastToggle = now
  if (zoomed.value) return resetZoom()
  // Acerca hacia donde se hizo clic, no hacia el centro.
  const frame = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const next = 2.5
  scale.value = next
  offset.x = (frame.width / 2 - (event.clientX - frame.left)) * (next - 1)
  offset.y = (frame.height / 2 - (event.clientY - frame.top)) * (next - 1)
}

/**
 * La rueda (o el gesto de dos dedos de un panel táctil) acerca y aleja de a poco, dejando quieto el
 * punto que está bajo el cursor: la foto gira alrededor de su centro, así que el desplazamiento se
 * recalcula para ese punto. De vuelta en 1× se centra sola.
 */
function onWheel(event: WheelEvent) {
  const frame = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const next = Math.min(MAX_SCALE, Math.max(1, scale.value * Math.exp(-event.deltaY * 0.0015)))
  if (next <= 1.01) return resetZoom()
  const x = event.clientX - frame.left - frame.width / 2
  const y = event.clientY - frame.top - frame.height / 2
  offset.x = x - ((x - offset.x) * next) / scale.value
  offset.y = y - ((y - offset.y) * next) / scale.value
  scale.value = next
}

const pointers = new Map<number, { x: number; y: number }>()
let pinchStart: { distance: number; scale: number } | null = null
let lastTap = 0
const distance = () => {
  const [a, b] = [...pointers.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}
function onPointerDown(event: PointerEvent) {
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pointers.size === 2) pinchStart = { distance: distance(), scale: scale.value }
  if (event.pointerType === 'touch' && pointers.size === 1) {
    // Doble toque: el `dblclick` no siempre llega en el celular.
    const now = Date.now()
    if (now - lastTap < 300) toggleZoom(event)
    lastTap = now
  }
  if (zoomed.value || pointers.size === 2)
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  const point = { x: event.clientX, y: event.clientY }
  pointers.set(event.pointerId, point)
  if (pointers.size === 2 && pinchStart) {
    scale.value = Math.min(
      MAX_SCALE,
      Math.max(1, (pinchStart.scale * distance()) / pinchStart.distance)
    )
    if (!zoomed.value) resetZoom()
  } else if (zoomed.value && pointers.size === 1) {
    offset.x += point.x - previous.x
    offset.y += point.y - previous.y
  }
}
function onPointerUp(event: PointerEvent) {
  pointers.delete(event.pointerId)
  if (pointers.size < 2) pinchStart = null
}

// --- Descarga
const { saving, download: downloadPhoto } = usePhotoDownload()
const download = () =>
  downloadPhoto(props.pictures[current.value], props.downloadName, current.value + 1)

/** VDialog reemite su modelo al montar: sólo se propaga un cambio real. */
function syncOpen(value: boolean) {
  if (value !== props.open) emit('update:open', value)
}

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      dialog: 'Fotos de {title}',
      close: 'Cerrar las fotos',
      position: 'Foto {n} de {total}',
      download: 'Descargar la foto',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      hintTouch: 'Deslizá para pasar · pellizcá para acercar',
      hintMouse: 'Flechas para pasar · rueda o doble clic para acercar',
    },
    en: {
      dialog: 'Photos of {title}',
      close: 'Close the photos',
      position: 'Photo {n} of {total}',
      download: 'Download the photo',
      photoN: 'Photo {n} of {total}',
      photoOf: 'Photo {n} of {total}: {title}',
      hintTouch: 'Swipe to move · pinch to zoom',
      hintMouse: 'Arrow keys to move · scroll or double-click to zoom',
    },
    pt: {
      dialog: 'Fotos de {title}',
      close: 'Fechar as fotos',
      position: 'Foto {n} de {total}',
      download: 'Baixar a foto',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      hintTouch: 'Deslize para passar · pince para ampliar',
      hintMouse: 'Setas para passar · roda ou clique duplo para ampliar',
    },
  },
})
</script>

<style scoped>
.photo-viewer {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  height: 100%;
  background: #000;
  color: #fff;
}
.photo-viewer__bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: calc(4px + env(safe-area-inset-top, 0px)) 4px 4px;
}
.photo-viewer__bar .v-btn {
  color: #fff;
}
.photo-viewer__position {
  flex: 1;
  text-align: center;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}
.photo-viewer__spacer {
  width: 48px;
}
.photo-viewer__credit {
  display: block;
  margin-bottom: 4px;
  color: #fff;
  font-weight: 600;
}
.photo-viewer__stage {
  min-height: 0;
  display: grid;
}
.photo-viewer__window,
.photo-viewer__window :deep(.v-window__container),
.photo-viewer__window :deep(.v-window-item) {
  height: 100%;
}
.photo-viewer__window--zoomed :deep(.v-window__controls) {
  visibility: hidden;
}
.photo-viewer__frame {
  height: 100%;
  overflow: hidden;
  display: grid;
  place-items: center;
  cursor: zoom-in;
  /* El navegador no hace su propio zoom ni su propio arrastre: los maneja el visor. */
  touch-action: pan-y;
  user-select: none;
}
.photo-viewer__frame--zoomed {
  cursor: grab;
  touch-action: none;
}
.photo-viewer__photo {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
  transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
  will-change: transform;
}
.photo-viewer__thumbs {
  display: flex;
  /* Si la tira desborda, centrarla deja las primeras fotos fuera del alcance del dedo. */
  justify-content: safe center;
  gap: 8px;
  padding: 8px 12px 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.photo-viewer__thumb.v-btn {
  flex: 0 0 auto;
  width: 64px;
  min-width: 0;
  height: auto;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: #121a2e;
  opacity: 0.6;
}
.photo-viewer__thumb :deep(.v-btn__content) {
  width: 100%;
  height: 100%;
}
.photo-viewer__thumb.photo-viewer__thumb--active {
  border-color: #fff;
  opacity: 1;
}
.photo-viewer__hint {
  margin: 0;
  padding: 8px 12px calc(12px + env(safe-area-inset-bottom, 0px));
  text-align: center;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
}
@media (prefers-reduced-motion: reduce) {
  .photo-viewer__photo {
    transition: none;
  }
}
</style>

<style>
/* Transición con nombre: VDialogTransition no está registrado (ver components/directory/QuickView.vue). */
.photo-viewer-dialog > .v-overlay__content.photo-viewer-transition-enter-active,
.photo-viewer-dialog > .v-overlay__content.photo-viewer-transition-leave-active {
  transition: opacity 160ms cubic-bezier(0.16, 1, 0.3, 1);
}
.photo-viewer-dialog > .v-overlay__content.photo-viewer-transition-enter-from,
.photo-viewer-dialog > .v-overlay__content.photo-viewer-transition-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .photo-viewer-dialog > .v-overlay__content {
    transition: none !important;
  }
}
.photo-viewer-dialog > .v-overlay__content:focus-visible {
  outline: none;
}
</style>
