<template>
  <component
    :is="mobile ? VDialog : 'div'"
    v-bind="dialogProps"
    @update:model-value="syncOpen"
    @after-enter="focusHeading"
  >
    <form
      class="car-panel"
      :class="{ 'car-panel--dialog': mobile, 'car-panel--sidebar': !mobile }"
      :aria-label="title"
      @submit.prevent="emit('apply')"
    >
      <header v-if="mobile" class="car-panel__header cu-dialog-tone">
        <h2 id="car-filters-title" ref="heading" tabindex="-1" class="cu-block-title">
          {{ title }}
        </h2>
        <VBtn
          icon="mdi-close"
          variant="text"
          :aria-label="closeLabel"
          data-testid="car-filters-close"
          @click="emit('update:open', false)"
        />
      </header>
      <div class="car-panel__scroll cu-scroll-stable">
        <!-- Sólo en una página de lo que ya no se ofrece (composables/useClosedMode.ts). -->
        <ClosedScopeFilters v-if="closed" :live="!mobile" />
        <slot />
      </div>
      <footer class="car-panel__footer">
        <VBtn
          :variant="liveColumn ? 'outlined' : 'text'"
          data-testid="car-filters-clear"
          @click="clear"
        >
          {{ liveColumn ? liveClearLabel : clearLabel }}
        </VBtn>
        <!-- En la columna que aplica sola no hay nada que confirmar (useLiveFilters). -->
        <VBtn v-if="!liveColumn" color="primary" type="submit" data-testid="car-filters-apply">
          {{ applyLabel }}
        </VBtn>
      </footer>
    </form>
  </component>
</template>

<script setup lang="ts">
import { VDialog } from 'vuetify/components'

const props = withDefaults(
  defineProps<{
    /**
     * En mobile el panel es un popup (pantalla completa en el teléfono, cajón en la tablet:
     * `composables/useFilterDrawer.ts`); en desktop, la columna de siempre.
     */
    mobile: boolean
    open?: boolean
    /**
     * Cuántos avisos va a mostrar lo que hay cargado a la izquierda. El botón dice el
     * número porque en mobile el panel tapa los resultados: sin eso, aplicar es a ciegas.
     * Es el total de la consulta YA aplicada, no una previsualización del borrador.
     */
    total?: number | null
    noun?: string
    nounPlural?: string
    /** Los textos propios del panel, para las páginas traducidas a mano. */
    title?: string
    closeLabel?: string
    clearLabel?: string
    /** Reemplaza «Ver N avisos» entero: el plural de otro idioma no sale de `noun`. */
    applyText?: string
    /**
     * La columna de escritorio aplica cada cambio sola (`composables/useLiveFilters.ts`), así que
     * no muestra «Aplicar». El cajón del celular lo conserva siempre: tapa los resultados.
     */
    live?: boolean
    /**
     * La página escribe la dirección con cada elección, con el cajón todavía abierto. Ahí Atrás no
     * puede tener su propia entrada en el historial: la elección caería sobre ella (el cajón se
     * cerraba con la primera, o la dirección volvía a quedar sin filtros al cerrarlo).
     */
    writesUrl?: boolean
  }>(),
  {
    open: false,
    total: null,
    noun: 'aviso',
    nounPlural: 'avisos',
    title: 'Filtros',
    closeLabel: 'Cerrar filtros',
    clearLabel: 'Limpiar',
    applyText: '',
    live: false,
    writesUrl: false,
  }
)
const emit = defineEmits<{
  apply: []
  clear: []
  'update:open': [value: boolean]
}>()

const closed = useClosed()
const heading = ref<HTMLElement | null>(null)
const liveColumn = computed(() => props.live && !props.mobile)
/** «Limpiar» solo, sin «Aplicar» al lado, no dice qué limpia. */
const liveClearLabel = computed(() =>
  props.clearLabel === 'Limpiar' ? 'Limpiar filtros' : props.clearLabel
)
const applyLabel = computed(() => {
  if (props.applyText) return props.applyText
  if (!props.mobile) return 'Aplicar'
  if (props.total === null) return 'Ver resultados'
  const noun = props.total === 1 ? props.noun : props.nounPlural
  return `Ver ${props.total.toLocaleString('es-UY')} ${noun}`
})

// Hoja a pantalla completa en el teléfono, cajón de fin de línea en la tablet: la forma, la
// transición y el arreglo del teclado (ventana visual) son los de alquileres y viven una sola
// vez en `composables/useFilterDrawer.ts`. Acá queda lo propio: ids, data-testid y la clase.
// Fondo y scroll son los de VDialog (velo y estrategia `block`); alquileres los cambia por un
// motivo que es sólo suyo (ver su `scrollStrategy`).
const { drawerProps } = useFilterDrawer(() => props.mobile && props.open)
// Atrás cierra los filtros en el teléfono. El de Vuetify sólo ve navegaciones del router: a quien
// llegó desde Google y los tenía abiertos, Atrás lo sacaba del sitio (27/12/2026).
useOverlayHistory(() => Boolean(props.open), {
  close: () => emit('update:open', false),
  enabled: () => props.mobile && !props.writesUrl,
})
const dialogProps = computed(() =>
  props.mobile
    ? {
        ...drawerProps.value,
        modelValue: props.open,
        ...(props.writesUrl ? {} : { closeOnBack: false }),
        class: [drawerProps.value.class, 'car-filters-drawer'],
        id: 'car-mobile-filters-dialog',
        'data-testid': 'car-mobile-filters-dialog',
        'aria-labelledby': 'car-filters-title',
      }
    : // El envoltorio de desktop necesita clase propia: `position: sticky` se mide contra el
      // BLOQUE CONTENEDOR, y ese envoltorio mide lo mismo que el formulario (535 px), así que
      // pegar el formulario a él no alcanzaba — se despegaba a los 535 px y desaparecía. El
      // que se pega es el envoltorio, que sí vive en la celda entera de la grilla.
      { class: 'car-panel-shell' }
)

/**
 * VDialog reemite su propio modelo mientras se monta, así que el `false` de recién nacido
 * volvía al padre y cerraba el cajón en el mismo tick en que se abría: se tocaba «Filtros»
 * y no pasaba nada, sin error en consola. Sólo se propaga un cambio real.
 * Es la trampa 1 de las que documenta el repo para los controles de Vuetify.
 */
function syncOpen(value: boolean) {
  if (value === props.open) return
  emit('update:open', value)
}

/** Limpiar saca también los filtros propios de lo que ya no se ofrece: los aplica el directorio. */
function clear() {
  closed?.clear()
  emit('clear')
}

function focusHeading() {
  if (heading.value?.closest('form')?.contains(document.activeElement)) return
  heading.value?.focus({ preventScroll: true })
}
/*
 * Abrir un diálogo tiene que llevar el foco adentro: si no, el teclado y el lector de
 * pantalla siguen parados en el botón que quedó detrás del cajón. El gancho de la
 * transición no alcanza (no siempre llega), así que se mira el estado.
 */
watch(
  () => props.open,
  async open => {
    // Lo elegido sin confirmar se descarta, como el borrador del directorio al reabrir.
    if (open) closed?.reset()
    if (!open || !props.mobile) return
    await nextTick()
    focusHeading()
  }
)
</script>

<style scoped>
.car-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.car-panel--sidebar {
  gap: 12px;
}
/*
 * En desktop la columna ACOMPAÑA el scroll. Antes no: la regla vivía en el `<style scoped>`
 * de la página como `.cars-layout__filters :deep(.car-panel--sidebar)`, y el compilador la
 * emite como `.cars-layout__filters[data-v-pagina] .car-panel--sidebar` — pero esa celda es
 * de `CarsSidebarLayout`, no de la página, así que no lleva ese atributo y la regla no
 * enganchaba con nada: el panel quedaba `static` y a las dos filas de autos los filtros ya
 * no estaban. La regla vive acá, donde la clase es propia y no hace falta `:deep`.
 */
@media (min-width: 960px) {
  .car-panel-shell {
    position: sticky;
    /* 65 px de barra fija + aire. */
    top: 80px;
    /* Nunca más alto que la ventana: con "Más filtros" abierto el panel pasa los 1.000 px
       y sin esto el botón de aplicar queda debajo del borde, inalcanzable sin cerrar el
       grupo. Con tope, la lista de campos scrollea por dentro y el pie no se mueve. */
    max-height: calc(100vh - 96px);
    display: flex;
    flex-direction: column;
  }
  .car-panel--sidebar {
    /* Hijo de un flex con tope: sin esto no se deja achicar y el scroll interno no existe. */
    min-height: 0;
  }
  .car-panel--sidebar .car-panel__scroll {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    /* El foco de un campo dibuja su anillo afuera del borde: sin este aire el scroll lo
       corta. Se compensa con el margen negativo, asi que no mueve nada de lugar. Arriba son 8 px:
       la etiqueta del primer campo se apoya en su borde y sobresale más que el anillo. */
    padding: 8px 4px 4px;
    margin: -8px -4px -4px;
  }
}
.car-panel--dialog {
  height: 100%;
  background: rgb(var(--v-theme-surface));
}
.car-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 8px 8px 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  flex: 0 0 auto;
}
.car-panel__header h2 {
  /* Rol Title de DESIGN.md, con el peso del rol Headline: es el encabezado del cajón. */
  margin: 0;
}
.car-panel__scroll {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
/*
 * `.v-input` trae `flex: 1 1 auto`. En una columna flex con lugar de sobra eso estira CADA
 * campo hasta llenar el alto: en el cajón los seis primeros quedaban de 80 px y "Km máximo"
 * parecía un cuadro de texto. Los campos miden lo que miden.
 */
.car-panel__scroll > * {
  flex: 0 0 auto;
}
.car-panel--dialog .car-panel__scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 16px;
}
.car-panel__footer {
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
}
.car-panel--sidebar .car-panel__footer {
  flex-direction: column-reverse;
  /* Los campos de arriba dejan lugar a la barra de scroll; sin reservar lo mismo, los botones
     salían unos 8 px más anchos. El margen negativo deja entrar el anillo de foco. */
  overflow: hidden;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  margin: -4px;
  padding: 4px;
}
.car-panel--sidebar .car-panel__footer > .v-btn {
  width: 100%;
}
.car-panel--dialog .car-panel__footer {
  align-items: center;
  padding: 12px 16px;
  /* El pie flota sobre la lista de campos: el borde lo separa cuando hay scroll detrás. */
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
  padding-bottom: max(12px, env(safe-area-inset-bottom));
}
.car-panel--dialog .car-panel__footer > .v-btn {
  min-height: 48px;
}
.car-panel__footer > .v-btn {
  /* Sin versales, como la barra: "Ver 18.982 avisos" lleva una cifra adentro. */
  text-transform: none;
  letter-spacing: 0;
}
.car-panel--dialog .car-panel__footer > .v-btn:last-child {
  flex: 1 1 auto;
  font-size: 0.95rem;
}
</style>
