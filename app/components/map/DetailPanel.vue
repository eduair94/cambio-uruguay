<!--
  El panel del punto elegido en un mapa: el marco, sin el contenido.

  Va DENTRO del marco del mapa (slot `overlay` de LocationsMap), así viaja con él a pantalla
  completa. En escritorio flota contra el borde derecho; en el teléfono es una hoja abajo, fija a
  la ventana mientras el mapa está embebido en la página y dentro del marco a pantalla completa.
  `docked` lo deja llenar la columna que lo contiene (la lista al costado del mapa): ahí no flota.

  La geometría es la del panel de alquileres (components/rentals/MapPropertyDetail.vue), que
  todavía trae la suya: es el que falta pasar a este marco.

    <MapDetailPanel :title="t('facts')" :close-label="t('close')" :fullscreen="fullscreen"
      :busy="pending" @close="close()">…</MapDetailPanel>
-->
<template>
  <aside
    class="map-detail"
    :class="{ 'map-detail--fullscreen': fullscreen, 'map-detail--docked': docked }"
    role="region"
    :aria-labelledby="headingId"
    :aria-busy="busy"
    :data-testid="testid"
    @keydown.esc.stop.prevent="emit('close')"
  >
    <header class="map-detail__header">
      <!-- Acoplado a una lista, cerrar es volver a ella: la flecha lo dice mejor que una cruz. -->
      <VBtn
        v-if="docked"
        icon="mdi-arrow-left"
        variant="text"
        :aria-label="closeLabel"
        :title="closeLabel"
        :data-testid="`${testid}-close`"
        @click="emit('close')"
      />
      <h3 :id="headingId" ref="heading" tabindex="-1">{{ title }}</h3>
      <VBtn
        v-if="!docked"
        icon="mdi-close"
        variant="text"
        :aria-label="closeLabel"
        :data-testid="`${testid}-close`"
        @click="emit('close')"
      />
    </header>
    <div ref="body" class="map-detail__body" tabindex="0" :aria-label="title">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="map-detail__footer">
      <slot name="footer" />
    </footer>
  </aside>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string
    closeLabel: string
    busy?: boolean
    /** El mapa ocupa la pantalla: el panel se acomoda dentro de su marco. */
    fullscreen?: boolean
    /** Llena la columna que lo contiene en vez de flotar sobre el mapa. */
    docked?: boolean
    /** Al cambiar (otro punto elegido), el cuerpo vuelve arriba. */
    resetOn?: string | null
    testid?: string
  }>(),
  { busy: false, fullscreen: false, docked: false, resetOn: null, testid: 'map-detail' }
)
const emit = defineEmits<{ close: [] }>()
const headingId = useId()
const heading = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
watch(
  () => props.resetOn,
  () => {
    if (body.value) body.value.scrollTop = 0
  }
)
// El foco entra al panel al abrirse, sin mover la página: quien navega con teclado o lector de
// pantalla llega al aviso, no se queda en el punto del mapa.
onMounted(async () => {
  await nextTick()
  heading.value?.focus({ preventScroll: true })
})
</script>

<style scoped>
.map-detail {
  position: absolute;
  inset: 12px 12px 12px auto;
  z-index: 2;
  display: flex;
  width: min(360px, calc(100% - 72px));
  flex-direction: column;
  overflow: hidden;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.24);
  font-size: 0.875rem;
  line-height: 1.5;
}
.map-detail__header,
.map-detail__footer {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
}
.map-detail__header {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.map-detail__footer {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.map-detail__header h3 {
  flex: 1;
  margin: 0;
  font-size: 0.875rem;
}
.map-detail__header .v-btn,
.map-detail__footer .v-btn {
  min-width: 44px;
  min-height: 44px;
}
.map-detail__body {
  min-height: 0;
  padding: 12px 16px 20px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}
.map-detail__body:focus-visible,
.map-detail__header h3:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
/* A pantalla completa, en escritorio: debajo del botón de salir y sobre la atribución del mapa. */
.map-detail--fullscreen {
  inset: 76px 12px 32px auto;
}
/* Acoplado: es la columna. Sin sombra ni esquinas, que son de lo que flota. */
.map-detail--docked {
  position: static;
  width: 100%;
  height: 100%;
  border-radius: 0;
  box-shadow: none;
}
@media (max-width: 959px) {
  .map-detail:not(.map-detail--docked) {
    position: fixed;
    inset: auto max(8px, env(safe-area-inset-right))
      calc(60px + max(12px, env(safe-area-inset-bottom))) max(8px, env(safe-area-inset-left));
    /* Sobre los controles de Leaflet (1000), debajo de la barra del sitio, el velo y el menú
       (1004-1006): tests/unit/fixedBarsBelowDrawer.test.ts. */
    z-index: 1003;
    width: auto;
    max-height: min(62dvh, calc(100dvh - 170px));
  }
  /* A pantalla completa es una hoja DENTRO del marco del mapa (que ya descuenta las áreas
     seguras): abajo, sobre la atribución, y nunca más alta que lo que deja libre la barra. */
  .map-detail--fullscreen:not(.map-detail--docked) {
    position: absolute;
    inset: auto 8px 32px;
    max-height: min(62%, calc(100% - 160px));
  }
}
</style>
