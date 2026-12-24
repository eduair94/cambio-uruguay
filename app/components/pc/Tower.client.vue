<!--
  La torre en 3D del armador: dónde va cada pieza. Se gira arrastrando o con los dos botones, y
  tocar una pieza (en el dibujo o en la lista de abajo) la marca y dice cuál es.

  Nada depende de ella: las tarjetas dicen lo mismo. Sin WebGL no se muestra, y three.js se baja
  recién cuando la torre está por entrar en pantalla.
-->
<template>
  <section v-if="!failed" class="cu-surface pc-tower" aria-label="Dónde va cada pieza">
    <div ref="stage" class="pc-tower__stage" data-testid="pc-tower" :data-ready="ready || null">
      <LoadingState v-if="!ready" label="Dibujando la torre…" />
      <span
        v-if="ready && at && current"
        class="pc-tower__tag"
        :style="{ left: `${at.x}px`, top: `${at.y}px` }"
        aria-hidden="true"
        >{{ t(`pcParts.${current}`) }}</span
      >
    </div>
    <div class="pc-tower__tools">
      <VBtn
        size="small"
        variant="tonal"
        :prepend-icon="apart ? 'mdi-arrow-collapse' : 'mdi-arrow-expand'"
        :aria-pressed="apart"
        @click="apart = !apart"
      >
        {{ apart ? 'Juntar piezas' : 'Separar piezas' }}
      </VBtn>
      <VBtn
        icon="mdi-rotate-left"
        size="small"
        variant="text"
        aria-label="Girar a la izquierda"
        @click="tower?.turn(-1)"
      />
      <VBtn
        icon="mdi-rotate-right"
        size="small"
        variant="text"
        aria-label="Girar a la derecha"
        @click="tower?.turn(1)"
      />
    </div>
    <ul class="cu-list-reset pc-tower__roles">
      <li v-for="role in PC_ROLES" :key="role">
        <VBtn
          size="small"
          :variant="current === role ? 'flat' : 'text'"
          :color="current === role ? 'primary' : undefined"
          :prepend-icon="missing.includes(role) ? 'mdi-alert-outline' : PC_ROLE_ICON[role]"
          :aria-pressed="current === role"
          @click="current = current === role ? null : role"
        >
          {{ t(`pcParts.${role}`) }}
        </VBtn>
      </li>
    </ul>
    <div class="pc-tower__now" aria-live="polite">
      <template v-if="current">
        <p>
          <strong
            ><span>{{ t(`pcParts.${current}`) }}</span
            >:</strong
          >{{ ' ' }}
          <template v-if="slots[current]">
            <span>{{ slots[current]!.offer.label }}</span> · <span>{{ price }}</span>
          </template>
          <span v-else>{{ empty }}</span>
        </p>
        <VBtn size="small" variant="tonal" @click="emit('change', current)">
          {{ slots[current] ? t('pcParts.change') : 'Elegir' }}
        </VBtn>
      </template>
      <p v-else class="cu-ink-soft">Tocá una pieza para ver cuál es y cambiarla.</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useTheme } from 'vuetify'
import { computerUsd } from '~/utils/computadoras'
import { PC_ROLES, PC_ROLE_ICON, type PcRole, type PcSlots } from '~/utils/pcBuilder'
import { scrollMotion } from '~/utils/motionPresets'
import { pcTowerPieces } from '~/utils/pcTower'
import type { PcTowerScene } from '~/utils/pcTower/scene'

const props = defineProps<{ slots: PcSlots; missing: readonly PcRole[] }>()
const emit = defineEmits<{ change: [role: PcRole] }>()
/** La pieza marcada: también la marca quien arma (el asistente al cambiar una). */
const current = defineModel<PcRole | null>('current', { default: null })

const stage = ref<HTMLElement | null>(null)
const ready = ref(false)
const failed = ref(false)
const apart = ref(false)
const at = ref<{ x: number; y: number } | null>(null)
const tower = shallowRef<PcTowerScene>()
const theme = useTheme()
const { t } = useI18n()
const look = () => ({
  accent: String(theme.current.value.colors.primary),
  dark: theme.current.value.dark,
})
const pieces = computed(() => pcTowerPieces(props.slots, props.missing))

const price = computed(() => {
  const slot = current.value && props.slots[current.value]
  if (!slot) return ''
  if (slot.owned) return 'Ya la tenés'
  return computerUsd(slot.brought && slot.us ? slot.us.usd : slot.offer.priceUsd)
})
const empty = computed(() => {
  if (current.value && props.missing.includes(current.value)) return 'Falta elegirla.'
  return current.value === 'cooler'
    ? 'Viene con el procesador.'
    : 'Usa los gráficos del procesador.'
})

let near: IntersectionObserver | undefined
let size: ResizeObserver | undefined
let gone = false
async function start() {
  near?.disconnect()
  try {
    const { createPcTower } = await import('~/utils/pcTower/scene')
    if (gone || !stage.value) return
    const scene = createPcTower(stage.value, {
      ...look(),
      still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onPick: role => (current.value = role),
      onAnchor: point => (at.value = point),
    })
    size = new ResizeObserver(() => scene.resize())
    size.observe(stage.value)
    scene.set(pieces.value)
    scene.select(current.value)
    tower.value = scene
    ready.value = true
  } catch {
    // Sin WebGL (o sin red para bajarlo): las tarjetas alcanzan.
    failed.value = true
  }
}
// En `onMounted` el lienzo puede no existir: al activar la página que dibujó el servidor, Nuxt monta
// un hueco y dibuja la plantilla después.
watch(
  stage,
  element => {
    near?.disconnect()
    if (!element || tower.value) return
    near = new IntersectionObserver(
      entries => entries.some(entry => entry.isIntersecting) && start(),
      { rootMargin: '300px' }
    )
    near.observe(element)
  },
  { flush: 'post' }
)
/** Lleva la torre a la vista, para mostrar un cambio que no hizo el lector con sus controles. */
const reveal = () => stage.value?.scrollIntoView({ block: 'start', behavior: scrollMotion() })
defineExpose({ reveal })

watch(pieces, next => tower.value?.set(next))
watch(current, role => tower.value?.select(role))
watch(apart, on => tower.value?.spread(on))
watch(
  () => theme.name.value,
  () => tower.value?.restyle(look())
)
onBeforeUnmount(() => {
  gone = true
  near?.disconnect()
  size?.disconnect()
  tower.value?.destroy()
})
</script>

<style scoped>
.pc-tower {
  display: grid;
  gap: var(--cu-space-3);
  padding: var(--cu-space-3);
}
.pc-tower__stage {
  position: relative;
  display: grid;
  place-items: center;
  height: var(--pc-tower-height, 340px);
  /* Siempre el alto entero de la barra: aunque ahora esté escondida, vuelve al subir. */
  scroll-margin-top: calc(var(--cu-header-height) + var(--cu-space-3));
}
.pc-tower__stage :deep(canvas) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: grab;
}
.pc-tower__stage :deep(canvas:active) {
  cursor: grabbing;
}
.pc-tower__tag {
  position: absolute;
  z-index: 1;
  padding: 2px var(--cu-space-2);
  border-radius: var(--cu-radius-sm);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: var(--cu-font-meta);
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
  transform: translate(-50%, -110%);
}
.pc-tower__tools,
.pc-tower__roles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-1);
}
.pc-tower__now {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2) var(--cu-space-3);
  align-items: center;
  min-height: 44px;
}
.pc-tower__now p {
  margin: 0;
  overflow-wrap: anywhere;
}
@media (min-width: 960px) {
  .pc-tower__stage {
    height: 420px;
  }
}
</style>
