/**
 * El estilo del sitio, dicho UNA vez y a Vuetify: los valores por defecto de cada componente
 * (`createVuetify({ defaults })`, vía el blueprint del sitio en `utils/vuetifyBlueprint.ts`).
 *
 * POR QUÉ EXISTE. Hasta el 2026-11-30 el plugin no declaraba ninguno y cada página repetía el
 * aspecto del sitio a mano: 397 de 425 campos de texto escribían `variant="outlined"`, 578 de 627
 * avisos `variant="tonal"`, 142 de 156 acordeones `variant="accordion"`. Quien se olvidaba salía
 * con el aspecto de fábrica de Vuetify (un campo relleno entre campos con borde), y quien reemplazaba
 * un `<select>` hecho a mano tenía que saber de memoria qué props copiar. Con esto un componente de
 * Vuetify sin props YA es el del sitio, y una página sólo escribe lo que la aparta de él.
 *
 * CÓMO SE ELIGIÓ CADA VALOR. Es el que ya usaba la mayoría, medido sobre los 650 archivos .vue; no
 * es una preferencia nueva. Donde no había mayoría clara (la variante y el tamaño de los botones,
 * la densidad de los avisos, el tamaño de los chips) no se declara nada.
 *
 * EL DÍA QUE SE ACTIVÓ NO CAMBIÓ NINGÚN PÍXEL: a los usos que no declaraban la prop se les escribió
 * el valor de fábrica que venían mostrando (`variant="filled"`, `density="default"`,
 * `variant="elevated"`…). Esos valores explícitos son los apartados del estilo del sitio, a la
 * vista y buscables: sacar uno es una decisión de diseño de esa página, no una limpieza.
 *
 * REGLAS
 * - Un valor explícito en la página gana siempre. Para volver al de fábrica se escribe ese valor
 *   (`density="default"`), no se borra la prop.
 * - Acá van props de ASPECTO que valen para todo el sitio. Nada de comportamiento
 *   (`hide-details`, `mandatory`, `clearable`): eso lo decide cada formulario.
 * - Las claves son nombres de componente, no imports: este archivo no agrega un byte al bundle ni
 *   registra nada (los componentes de uso puntual se siguen importando donde se usan,
 *   `tests/unit/vuetifyLocalComponents.test.ts`).
 * - `tests/unit/vuetifyDefaults.test.ts` fija los valores y que el plugin los use.
 */

/** Campos de formulario: con borde y 48 px de alto (DESIGN.md, Inputs / Fields). */
const FIELD = Object.freeze({ variant: 'outlined', density: 'comfortable' } as const)

/** Tablas de registros: se apilan en tarjetas por debajo de `md` (960 px), en el teléfono vertical
 *  y apaisado, sin que cada página tenga que pasar `:mobile`. En el servidor Vuetify no conoce el
 *  ancho y parte de 0, así que la primera pintura ya llega apilada. */
const DATA_TABLE = Object.freeze({ density: 'comfortable', mobileBreakpoint: 'md' } as const)

export const VUETIFY_DEFAULTS = Object.freeze({
  VTextField: FIELD,
  VSelect: FIELD,
  VAutocomplete: FIELD,
  VCombobox: FIELD,
  VTextarea: FIELD,
  VNumberInput: FIELD,
  VFileInput: FIELD,
  // El interruptor encendido es Action Blue en las 63 páginas que lo usan.
  VSwitch: Object.freeze({ color: 'primary' } as const),
  // Un grupo de opciones excluyentes: borde fino, misma altura que un campo.
  VBtnToggle: Object.freeze({ variant: 'outlined', density: 'comfortable' } as const),
  // DESIGN.md, The Flat Until Needed Rule: la tarjeta de contenido no lleva sombra en reposo.
  VCard: Object.freeze({ variant: 'flat' } as const),
  VAlert: Object.freeze({ variant: 'tonal' } as const),
  VTable: Object.freeze({ density: 'comfortable' } as const),
  VDataTable: DATA_TABLE,
  VDataTableServer: DATA_TABLE,
  VDataTableVirtual: DATA_TABLE,
  // «Ordenado por», el selector de la tabla apilada: lo dibuja el encabezado de la tabla, `underlined`
  // si nadie dice otra cosa (no mira el valor general de VSelect).
  VDataTableHeaders: Object.freeze({
    VSelect: Object.freeze({ variant: 'outlined' } as const),
  } as const),
  // Un solo chevron que gira al abrir (la animación vive en `assets/css/collapsibles.css`,
  // «Collapsibles»): con el par de fábrica Vuetify cambia un ícono por otro y no hay giro.
  // `rounded: true`: la prop es Boolean y, sin escribirla, Vue la vuelve `false` y Vuetify le
  // pone `rounded-0` al acordeón (capa de utilidades, le gana a los 12 px del sitio). Con `true`
  // emite `v-expansion-panels--rounded`, que no tiene CSS propio, y mandan los 12 px. Medido en
  // producción el 30/11/2026: las esquinas salían cuadradas en todas las páginas.
  VExpansionPanels: Object.freeze({
    variant: 'accordion',
    collapseIcon: '$expand',
    rounded: true,
  } as const),
})

/** El valor de fábrica de Vuetify para cada prop que este archivo cambia: lo que hay que escribir
 *  en una página para apartarse del estilo del sitio y volver al de la biblioteca. */
export const VUETIFY_FACTORY_VALUES = Object.freeze({
  VTextField: Object.freeze({ variant: 'filled', density: 'default' }),
  VSelect: Object.freeze({ variant: 'filled', density: 'default' }),
  VAutocomplete: Object.freeze({ variant: 'filled', density: 'default' }),
  VCombobox: Object.freeze({ variant: 'filled', density: 'default' }),
  VTextarea: Object.freeze({ variant: 'filled', density: 'default' }),
  VNumberInput: Object.freeze({ variant: 'filled', density: 'default' }),
  VFileInput: Object.freeze({ variant: 'filled', density: 'default' }),
  VBtnToggle: Object.freeze({ variant: 'elevated', density: 'default' }),
  VCard: Object.freeze({ variant: 'elevated' }),
  VAlert: Object.freeze({ variant: 'flat' }),
  VTable: Object.freeze({ density: 'default' }),
  VDataTable: Object.freeze({ density: 'default' }),
  VDataTableServer: Object.freeze({ density: 'default' }),
  VDataTableVirtual: Object.freeze({ density: 'default' }),
  VExpansionPanels: Object.freeze({
    variant: 'default',
    collapseIcon: '$collapse',
    rounded: false,
  }),
})
