<!--
  Cómo se maneja un mapa a pantalla completa, escrito al pie del mapa.

  Pedido del dueño (21/12/2026): «agregar el cómo se controla en la parte inferior para que el
  usuario tenga dónde buscar la información con los ojos si no puede hacer algo». A pantalla
  completa el mapa toma todos los gestos y nada en la pantalla decía cuáles: mover, acercar, abrir
  un comercio, cambiar el punto desde donde se busca, salir.

  Una tira de renglones cortos, cada uno un ícono y qué hace ese gesto. Dice los gestos del
  dispositivo que la persona tiene en la mano (dedos o mouse), no los dos. Se puede plegar a un
  botón «Cómo se usa el mapa» y queda así en ese navegador; plegada sigue estando en el mismo
  lugar.

  Mientras la página espera un toque para ubicar el punto (`picking`), la tira se reemplaza por esa
  única instrucción y la forma de cancelar: es lo único que importa en ese momento. El slot
  `pick-actions` suma ahí los atajos de la página («Usar mi ubicación», «Quitar el punto»).

  Uso (en el slot `fullscreen` de LocationsMap):
    <MapControlsLegend :movable-point="!!userLocation" :picking="picking" @cancel="picking = false" />
-->
<template>
  <div class="map-legend" :class="{ 'map-legend--picking': picking }">
    <div v-if="picking" class="map-legend__pick" role="status">
      <v-icon size="20" aria-hidden="true">mdi-map-marker-plus-outline</v-icon>
      <span>{{ text.pick }}</span>
      <slot name="pick-actions" />
      <v-btn size="small" variant="text" class="text-none" @click="emit('cancel')">
        {{ text.cancel }}
      </v-btn>
    </div>
    <template v-else>
      <v-btn
        :id="toggleId"
        size="small"
        variant="text"
        class="map-legend__toggle text-none"
        prepend-icon="mdi-help-circle-outline"
        :append-icon="open ? 'mdi-chevron-down' : 'mdi-chevron-up'"
        :aria-expanded="open"
        :aria-controls="listId"
        @click="toggle"
      >
        {{ text.title }}
      </v-btn>
      <ul v-show="open" :id="listId" class="map-legend__list cu-list-reset">
        <li v-for="item in items" :key="item.icon">
          <v-icon size="18" aria-hidden="true">{{ item.icon }}</v-icon>
          <span>
            <strong>{{ item.gesture }}</strong> {{ item.does }}
          </span>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    /** Hay un punto del visitante en el mapa y se puede arrastrar. */
    movablePoint?: boolean
    /** El mapa ofrece ubicar el punto con un toque (la página pone el botón «Punto»). */
    canPick?: boolean
    /** La página está esperando ese toque. */
    picking?: boolean
    /** Qué se abre al tocar un pin: «el comercio», «la sucursal»… */
    pinNoun?: string
  }>(),
  { movablePoint: false, canPick: false, picking: false, pinNoun: '' }
)
const emit = defineEmits<{ cancel: [] }>()

const MESSAGES = {
  es: {
    title: 'Cómo se usa el mapa',
    pick: 'Tocá el mapa en el lugar desde donde querés buscar.',
    cancel: 'Cancelar',
    pin: 'el lugar',
    touch: {
      move: ['Un dedo:', 'mover el mapa'],
      zoom: ['Dos dedos o + / −:', 'acercar y alejar'],
      open: ['Tocar un pin:', 'ver'],
      drag: ['Arrastrar el punto azul:', 'buscar desde otro lugar'],
      pick: ['Botón «Punto»:', 'elegir desde dónde buscar'],
      exit: ['Botón de arriba a la derecha:', 'salir'],
    },
    mouse: {
      move: ['Arrastrar:', 'mover el mapa'],
      zoom: ['Rueda o + / −:', 'acercar y alejar'],
      open: ['Clic en un pin:', 'ver'],
      drag: ['Arrastrar el punto azul:', 'buscar desde otro lugar'],
      pick: ['Botón «Punto»:', 'elegir desde dónde buscar'],
      exit: ['Esc:', 'salir de pantalla completa'],
    },
  },
  en: {
    title: 'How to use the map',
    pick: 'Tap the map where you want to search from.',
    cancel: 'Cancel',
    pin: 'the place',
    touch: {
      move: ['One finger:', 'move the map'],
      zoom: ['Two fingers or + / −:', 'zoom in and out'],
      open: ['Tap a pin:', 'see'],
      drag: ['Drag the blue point:', 'search from somewhere else'],
      pick: ['«Punto» button:', 'choose where to search from'],
      exit: ['Top right button:', 'exit'],
    },
    mouse: {
      move: ['Drag:', 'move the map'],
      zoom: ['Wheel or + / −:', 'zoom in and out'],
      open: ['Click a pin:', 'see'],
      drag: ['Drag the blue point:', 'search from somewhere else'],
      pick: ['«Punto» button:', 'choose where to search from'],
      exit: ['Esc:', 'exit full screen'],
    },
  },
  pt: {
    title: 'Como usar o mapa',
    pick: 'Toque no mapa no lugar de onde quer buscar.',
    cancel: 'Cancelar',
    pin: 'o lugar',
    touch: {
      move: ['Um dedo:', 'mover o mapa'],
      zoom: ['Dois dedos ou + / −:', 'aproximar e afastar'],
      open: ['Tocar um pino:', 'ver'],
      drag: ['Arrastar o ponto azul:', 'buscar a partir de outro lugar'],
      pick: ['Botão «Punto»:', 'escolher de onde buscar'],
      exit: ['Botão no canto superior direito:', 'sair'],
    },
    mouse: {
      move: ['Arrastar:', 'mover o mapa'],
      zoom: ['Roda ou + / −:', 'aproximar e afastar'],
      open: ['Clique em um pino:', 'ver'],
      drag: ['Arrastar o ponto azul:', 'buscar a partir de outro lugar'],
      pick: ['Botão «Punto»:', 'escolher de onde buscar'],
      exit: ['Esc:', 'sair da tela cheia'],
    },
  },
} as const

const { locale } = useI18n()
const text = computed(
  () =>
    MESSAGES[(locale.value as keyof typeof MESSAGES) in MESSAGES ? (locale.value as 'es') : 'es']
)

/** Dedos o mouse: se pregunta al navegador al montar (el servidor no dibuja el mapa completo). */
const coarse = ref(false)
const STORAGE = 'cu_map_legend_closed'
const open = ref(true)
onMounted(() => {
  coarse.value = window.matchMedia('(pointer: coarse)').matches
  try {
    open.value = window.localStorage.getItem(STORAGE) !== '1'
  } catch {
    // Sin almacenamiento la tira arranca abierta, que es el valor seguro.
  }
})
function toggle() {
  open.value = !open.value
  try {
    if (open.value) window.localStorage.removeItem(STORAGE)
    else window.localStorage.setItem(STORAGE, '1')
  } catch {
    // Ídem: sólo se pierde la memoria de la elección.
  }
}

const uid = useId()
const toggleId = `${uid}-toggle`
const listId = `${uid}-list`

const items = computed(() => {
  const set = coarse.value ? text.value.touch : text.value.mouse
  const pin = props.pinNoun || text.value.pin
  const rows: { icon: string; gesture: string; does: string }[] = [
    { icon: 'mdi-cursor-move', gesture: set.move[0], does: set.move[1] },
    { icon: 'mdi-magnify-plus-outline', gesture: set.zoom[0], does: set.zoom[1] },
    { icon: 'mdi-map-marker-outline', gesture: set.open[0], does: `${set.open[1]} ${pin}` },
  ]
  if (props.movablePoint)
    rows.push({ icon: 'mdi-crosshairs-gps', gesture: set.drag[0], does: set.drag[1] })
  else if (props.canPick)
    rows.push({ icon: 'mdi-crosshairs-gps', gesture: set.pick[0], does: set.pick[1] })
  rows.push({ icon: 'mdi-fullscreen-exit', gesture: set.exit[0], does: set.exit[1] })
  return rows
})
</script>

<style scoped>
/* Sobre el mapa: superficie del tema casi opaca, para leerse encima de cualquier tesela. */
.map-legend {
  max-width: 720px;
  margin-inline: auto;
  padding: 4px 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--cu-radius-md);
  background: rgba(var(--v-theme-surface), 0.94);
  color: rgb(var(--v-theme-on-surface));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
  font-size: var(--cu-font-meta);
  line-height: 1.35;
}
.map-legend__toggle {
  min-height: 32px;
}
.map-legend__list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: 4px 16px;
  padding: 2px 8px 6px;
}
.map-legend__list li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px;
  align-items: start;
}
.map-legend__list strong {
  font-weight: 600;
}
.map-legend__pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  padding: 4px;
  font-weight: 600;
}
.map-legend__pick > span {
  flex: 1 1 200px;
  min-width: 0;
}
.map-legend--picking {
  border-color: rgb(var(--v-theme-primary));
}
</style>
