/**
 * La forma del panel de filtros de los directorios cuando es un popup (por debajo de 960 px; en
 * escritorio es la columna de siempre). La usan `components/rentals/SearchFilters.vue` y
 * `components/directory/FilterPanel.vue` a través de `composables/useFilterDrawer.ts`; el CSS de la
 * forma y de la transición vive una sola vez en `assets/css/dialogs.css`.
 *
 * Dos formas, por el corte `xs` de Vuetify (600 px):
 *  - TELÉFONO: pantalla completa que sube desde abajo. Medido el 4/12/2026 a 390 px en 15 portales
 *    (Airbnb, Booking, Zillow, Idealista, ZonaProp, InfoCasas, Mercado Libre…): ninguno abre los
 *    filtros como cajón lateral en el teléfono, y 13 usan pantalla completa u hoja desde abajo. Un
 *    cajón de 366 px sobre 390 dejaba una franja de 24 px de página que no servía para nada.
 *  - TABLET: el cajón de 420 px pegado al lado de fin de línea, sobre los resultados que siguen a
 *    la vista.
 *
 * Funciones puras a propósito: `tests/unit/filterDrawer.test.ts` mide las dos formas sin Vuetify.
 */

/** La clase compartida del VDialog; cada panel suma además la suya (pruebas y scripts la usan). */
export const FILTER_DRAWER_CLASS = 'cu-filter-drawer'

/**
 * Transiciones CSS con nombre, NO la que VDialog trae por defecto: este repo registra Vuetify a
 * mano (`plugins/vuetify.ts`) y `VDialogTransition` no está en esa lista.
 */
export const FILTER_DRAWER_TRANSITION = {
  sheet: 'cu-filter-drawer-sheet',
  side: 'cu-filter-drawer-side',
} as const

/** El cajón de tablet nunca tapa la página entera: deja 24 px de resultados a la vista. */
export const FILTER_DRAWER_SIDE_WIDTH = 'min(420px, calc(100vw - 24px))'

/** La ventana visual (`window.visualViewport`): el teclado del celular la achica. */
export interface FilterDrawerViewport {
  height: number
  top: number
}

/**
 * El estilo del contenido del VDialog (`contentProps.style`). Alto y tope salen de la ventana
 * VISUAL y no de `innerHeight`: el teclado del celular achica la primera sin tocar la segunda, y
 * sin esto el pie con «Aplicar» queda debajo del teclado justo cuando se tipea un precio. Antes de
 * la primera lectura (o sin `visualViewport`) vale `100dvh`.
 *
 * Los lados van en propiedades físicas y no en `inset-inline-*` porque Safari anterior a 14.1 no
 * las conoce, y un `inset-inline-end` ignorado no deja el cajón contra el borde sino CENTRADO (el
 * VDialog centra su contenido); `rtl` lo pasa al lado izquierdo en árabe, persa, urdu y hebreo.
 */
export function filterDrawerContentStyle(
  sheet: boolean,
  viewport: FilterDrawerViewport | null,
  rtl = false
): Record<string, string> {
  const common = {
    height: viewport ? `${viewport.height}px` : '100dvh',
    maxHeight: '100%',
    top: `${viewport?.top ?? 0}px`,
    margin: '0',
    overflow: 'hidden',
  }
  if (sheet) return { ...common, width: '100%', maxWidth: '100%', left: '0', right: '0' }
  return {
    ...common,
    width: FILTER_DRAWER_SIDE_WIDTH,
    maxWidth: 'calc(100vw - 24px)',
    left: rtl ? '0' : 'auto',
    right: rtl ? 'auto' : '0',
  }
}
