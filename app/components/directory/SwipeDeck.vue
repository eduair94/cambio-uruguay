<!--
  La vista de cartas del modo repaso (docs/app/MODO_REPASO.md): el aviso como una carta que se
  arrastra, a la derecha para guardarlo y a la izquierda para ocultarlo, como en las apps de citas.
  Es la opción, no la vista por defecto: la elige quien la quiere con el botón de la vista rápida
  (components/directory/QuickView.vue) y queda elegida en este navegador.

  Nunca sólo el gesto (WCAG 2.5.1 y 2.5.7): los cuatro botones de abajo hacen lo mismo que el dedo,
  y deshacer está siempre a un toque. Tocar los costados de la foto pasa de foto; el centro abre la
  ficha corta del aviso.
-->
<template>
  <div class="swipe-deck" :class="{ 'swipe-deck--compact': compact }">
    <div class="swipe-deck__stage">
      <!-- La carta de atrás no es otro aviso: es el borde del mazo, para que se lea como mazo. -->
      <span class="swipe-deck__under" aria-hidden="true" />
      <article
        ref="cardEl"
        :key="cardKey"
        class="swipe-deck__card swipe-deck__card--enter"
        :class="{ 'swipe-deck__card--settling': settling }"
        :style="cardStyle"
        :aria-label="title"
        data-testid="swipe-deck-card"
      >
        <img
          v-if="current && !failed.has(current)"
          :src="current"
          :alt="t('photoOf', { n: photo + 1, total: pictures.length, title })"
          class="swipe-deck__photo"
          referrerpolicy="no-referrer"
          draggable="false"
          @error="failed = new Set(failed).add(current)"
        />
        <span v-else class="swipe-deck__nophoto">
          <VIcon :icon="noPhotoIcon" size="56" />
        </span>
        <div v-if="pictures.length > 1" class="swipe-deck__dots" aria-hidden="true">
          <span
            v-for="(url, index) in pictures.slice(0, 12)"
            :key="url"
            :class="{ 'swipe-deck__dot--on': index === photo }"
          />
        </div>
        <span
          class="swipe-deck__stamp swipe-deck__stamp--save"
          :style="{ opacity: stamp > 0 ? stamp : 0 }"
          aria-hidden="true"
          >{{ t('save') }}</span
        >
        <span
          class="swipe-deck__stamp swipe-deck__stamp--hide"
          :style="{ opacity: stamp < 0 ? -stamp : 0 }"
          aria-hidden="true"
          >{{ t('hide') }}</span
        >
        <div class="swipe-deck__info">
          <p class="swipe-deck__price">
            {{ price }}
            <span v-if="priceLabel" class="swipe-deck__price-label">{{ priceLabel }}</span>
          </p>
          <p class="swipe-deck__title">{{ title }}</p>
          <p v-if="subtitle" class="swipe-deck__subtitle">{{ subtitle }}</p>
          <p v-if="factLine" class="swipe-deck__facts">{{ factLine }}</p>
          <span v-if="credit" class="swipe-deck__credit">{{ credit }}</span>
        </div>
      </article>
    </div>

    <div class="swipe-deck__buttons" role="group" :aria-label="t('actions')">
      <div class="swipe-deck__button">
        <VBtn
          icon="mdi-undo-variant"
          variant="outlined"
          size="48"
          :disabled="!canUndo"
          :aria-label="t('undoLong')"
          data-testid="swipe-deck-undo"
          @click="emit('undo')"
        />
        <span aria-hidden="true">{{ t('undo') }}</span>
      </div>
      <div class="swipe-deck__button">
        <VBtn
          icon="mdi-close"
          variant="outlined"
          size="60"
          :aria-label="t('hideLong', { title })"
          data-testid="swipe-deck-hide"
          @click="fling(-1)"
        />
        <span aria-hidden="true">{{ t('hide') }}</span>
      </div>
      <div class="swipe-deck__button">
        <VBtn
          :icon="saved ? 'mdi-heart' : 'mdi-heart-outline'"
          :variant="saved ? 'flat' : 'outlined'"
          color="primary"
          size="60"
          :aria-label="t(saved ? 'savedLong' : 'saveLong', { title })"
          :aria-pressed="saved"
          data-testid="swipe-deck-save"
          @click="fling(1)"
        />
        <span aria-hidden="true">{{ t(saved ? 'saved' : 'save') }}</span>
      </div>
      <div class="swipe-deck__button">
        <VBtn
          icon="mdi-text-box-outline"
          variant="outlined"
          size="48"
          :aria-label="t('detailsLong')"
          data-testid="swipe-deck-details"
          @click="emit('details')"
        />
        <span aria-hidden="true">{{ t('details') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { QuickViewFact } from '~/utils/directoryQuickView'
import { motionReduced } from '~/utils/motionPresets'
import { SWIPE_CARD_COMMIT_PX } from '~/utils/swipeGesture'

const props = withDefaults(
  defineProps<{
    /** Uno por aviso: al cambiar, la carta nueva entra desde atrás. */
    cardKey: string
    title: string
    subtitle?: string
    price: string
    priceLabel?: string
    pictures: readonly string[]
    credits?: readonly (string | null | undefined)[]
    facts?: readonly QuickViewFact[]
    saved?: boolean
    canUndo?: boolean
    compact?: boolean
    noPhotoIcon?: string
  }>(),
  {
    subtitle: '',
    priceLabel: '',
    credits: () => [],
    facts: () => [],
    saved: false,
    canUndo: false,
    compact: false,
    noPhotoIcon: 'mdi-image-outline',
  }
)
const emit = defineEmits<{
  save: []
  hide: []
  undo: []
  /** El centro de la foto o «Detalle»: la ficha corta del aviso. */
  details: []
}>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      actions: 'Qué hacer con este aviso',
      save: 'Guardar',
      saved: 'Guardado',
      hide: 'Ocultar',
      undo: 'Deshacer',
      details: 'Detalle',
      saveLong: 'Guardar y pasar al siguiente: {title}',
      savedLong: 'Ya está guardado; pasar al siguiente: {title}',
      hideLong: 'Ocultar y pasar al siguiente: {title}',
      undoLong: 'Deshacer lo último',
      detailsLong: 'Ver el detalle del aviso',
      photoOf: 'Foto {n} de {total}: {title}',
    },
    en: {
      actions: 'What to do with this listing',
      save: 'Save',
      saved: 'Saved',
      hide: 'Hide',
      undo: 'Undo',
      details: 'Details',
      saveLong: 'Save and go to the next one: {title}',
      savedLong: 'Already saved; go to the next one: {title}',
      hideLong: 'Hide and go to the next one: {title}',
      undoLong: 'Undo the last step',
      detailsLong: 'See the listing details',
      photoOf: 'Photo {n} of {total}: {title}',
    },
    pt: {
      actions: 'O que fazer com este anúncio',
      save: 'Salvar',
      saved: 'Salvo',
      hide: 'Ocultar',
      undo: 'Desfazer',
      details: 'Detalhes',
      saveLong: 'Salvar e ir para o próximo: {title}',
      savedLong: 'Já está salvo; ir para o próximo: {title}',
      hideLong: 'Ocultar e ir para o próximo: {title}',
      undoLong: 'Desfazer o último passo',
      detailsLong: 'Ver os detalhes do anúncio',
      photoOf: 'Foto {n} de {total}: {title}',
    },
  },
})

const photo = ref(0)
const failed = ref(new Set<string>())
watch(
  () => props.cardKey,
  () => {
    photo.value = 0
    offset.value = 0
    settling.value = false
  }
)
const current = computed(() => props.pictures[photo.value] ?? null)
const credit = computed(() => props.credits[photo.value] ?? '')
/** Tres datos en una línea («2019 · 87.700 km · Nafta»): la carta es para decidir rápido. */
const factLine = computed(() =>
  props.facts
    .slice(0, 3)
    .map(fact => fact.value)
    .join(' · ')
)

// --- El arrastre: la carta sigue al dedo, gira un poco, y el sello dice qué va a pasar al soltar.
const cardEl = ref<HTMLElement | null>(null)
const offset = ref(0)
const settling = ref(false)
usePointerSwipe(cardEl, {
  onMove: dx => {
    settling.value = false
    offset.value = dx
  },
  onEnd: outcome => {
    if (outcome === 0) {
      settling.value = true
      offset.value = 0
      return
    }
    fling(outcome)
  },
  onTap: event => {
    const box = cardEl.value?.getBoundingClientRect()
    if (!box) return
    const x = (event.clientX - box.left) / box.width
    if (x < 1 / 3 && photo.value > 0) photo.value--
    else if (x > 2 / 3 && photo.value < props.pictures.length - 1) photo.value++
    else if (x >= 1 / 3 && x <= 2 / 3) emit('details')
  },
  commitPx: () => SWIPE_CARD_COMMIT_PX,
})
/** -1 a 1: cuánto falta para que soltar cuente; el sello se va encendiendo con eso. */
const stamp = computed(() => Math.max(-1, Math.min(1, offset.value / SWIPE_CARD_COMMIT_PX)))
const cardStyle = computed(() =>
  offset.value
    ? { transform: `translateX(${offset.value}px) rotate(${offset.value / 22}deg)` }
    : undefined
)

/** La carta sale de pantalla hacia ese lado y recién ahí se avisa (guardar u ocultar). */
function fling(direction: -1 | 1) {
  const act = () => emit(direction > 0 ? 'save' : 'hide')
  if (motionReduced() || !cardEl.value) {
    act()
    return
  }
  settling.value = true
  offset.value = direction * (cardEl.value.offsetWidth * 1.4)
  setTimeout(() => {
    act()
    // Si el aviso no cambió (el último de la lista), la carta vuelve.
    settling.value = false
    offset.value = 0
  }, 200)
}

defineExpose({ fling })
</script>

<style scoped>
.swipe-deck {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 16px;
  height: 100%;
  min-height: 0;
  padding: 16px 16px 8px;
}
.swipe-deck__stage {
  position: relative;
  min-height: 0;
  width: 100%;
  max-width: 440px;
  justify-self: center;
}
.swipe-deck__under,
.swipe-deck__card {
  position: absolute;
  inset: 0;
  border-radius: 16px;
}
.swipe-deck__under {
  transform: translateY(10px) scale(0.95);
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.swipe-deck__card {
  overflow: hidden;
  /* Las fotos vienen de cualquier tamaño: el mismo fondo oscuro que la galería de la vista rápida. */
  background: #0a0e1a;
  color: #fff;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
  touch-action: pan-y;
  user-select: none;
  cursor: grab;
  will-change: transform;
}
.swipe-deck__card:active {
  cursor: grabbing;
}
.swipe-deck__card--settling {
  transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1);
}
.swipe-deck__card--enter {
  animation: swipe-deck-enter 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes swipe-deck-enter {
  from {
    transform: translateY(10px) scale(0.95);
  }
}
.swipe-deck__photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  pointer-events: none;
}
.swipe-deck__nophoto {
  display: grid;
  place-content: center;
  height: 100%;
  color: #5d6780;
}
.swipe-deck__dots {
  position: absolute;
  inset: 8px 12px auto;
  display: flex;
  gap: 4px;
}
.swipe-deck__dots span {
  flex: 1;
  height: 3px;
  border-radius: 999px;
  /* on-dark: sobre la foto, en los dos temas */
  background: rgba(255, 255, 255, 0.4);
}
.swipe-deck__dots .swipe-deck__dot--on {
  background: #fff;
}
.swipe-deck__stamp {
  position: absolute;
  top: 28px;
  padding: 4px 12px;
  border: 3px solid currentColor;
  border-radius: 8px;
  background: rgba(10, 14, 26, 0.55);
  font-size: 1.25rem;
  font-weight: 800;
  pointer-events: none;
}
.swipe-deck__stamp--save {
  left: 16px;
  color: #90caf9;
  transform: rotate(-10deg);
}
.swipe-deck__stamp--hide {
  right: 16px;
  color: #fff;
  transform: rotate(10deg);
}
.swipe-deck__info {
  position: absolute;
  inset: auto 0 0;
  padding: 56px 16px 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.88) 45%);
  pointer-events: none;
}
.swipe-deck__info p {
  margin: 0;
}
.swipe-deck__price {
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.swipe-deck__price-label {
  margin-inline-start: 4px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #d5dae6;
}
.swipe-deck__title {
  margin-top: 4px !important;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.swipe-deck__subtitle,
.swipe-deck__facts {
  font-size: 0.875rem;
  line-height: 1.4;
  color: #d5dae6;
}
.swipe-deck__credit {
  display: inline-block;
  margin-top: 8px;
  font-size: 0.75rem;
  color: #aab2c5;
}
.swipe-deck__buttons {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.swipe-deck__button {
  display: grid;
  justify-items: center;
  gap: 4px;
  min-width: 64px;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
@media (prefers-reduced-motion: reduce) {
  .swipe-deck__card--settling,
  .swipe-deck__card--enter {
    transition: none;
    animation: none;
  }
}
</style>
