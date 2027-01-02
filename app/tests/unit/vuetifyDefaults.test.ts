import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { selectFilter } from '../../utils/countedOptions'
import { TABLE_ROWS_MENU, TABLE_SORT_MENU, VUETIFY_BLUEPRINT } from '../../utils/vuetifyBlueprint'
import { VUETIFY_DEFAULTS, VUETIFY_FACTORY_VALUES } from '../../utils/vuetifyDefaults'

/**
 * EL ESTILO DEL SITIO VIVE EN LA CONFIGURACIÓN DE VUETIFY, no repetido en cada página.
 *
 * `utils/vuetifyDefaults.ts` declara los valores por defecto de cada componente y
 * el blueprint del sitio (`utils/vuetifyBlueprint.ts`) se los pasa a `createVuetify`. Este test fija
 * tres cosas:
 *
 *   1. que el blueprint los lleve (sin eso el archivo es letra muerta y nada falla);
 *   2. los valores, para que cambiar el aspecto de todo el sitio sea una decisión que se ve en un
 *      diff de este archivo y no un efecto de costado;
 *   3. que cada prop con valor del sitio tenga escrito su valor de fábrica: es lo que una página
 *      tiene que poner para apartarse, y lo que se les escribió el día que esto se activó a los
 *      257 usos que venían mostrando el aspecto de fábrica.
 *
 * Y una cuarta, que es la que evita la regresión silenciosa: un valor que NO es de aspecto
 * (`hideDetails`, `mandatory`, `clearable`…) no puede entrar acá. Un default de comportamiento
 * cambia formularios enteros sin que ningún test de página lo vea.
 */
const APP = join(__dirname, '..', '..')

// `collapseIcon`: el plegable del sitio muestra UN chevron que gira, no dos íconos que se turnan.
const LOOK_PROPS = new Set([
  'variant',
  'density',
  'color',
  'mobileBreakpoint',
  'collapseIcon',
  'rounded',
])

// Un valor anidado es el de un componente que Vuetify dibuja DENTRO de otro: el «Ordenado por» de una
// tabla apilada. Sus props siguen siendo sólo de aspecto.
const NESTED = new Set(['VDataTableHeaders.VSelect'])

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

describe('valores por defecto de Vuetify', () => {
  // El blueprint llega a createVuetify por el plugin: eso lo fija tests/unit/vuetifyBlueprint.test.ts.
  it('el blueprint del sitio los lleva', () => {
    // Las tres adaptaciones de comportamiento: esperar al montaje antes de bloquear el scroll de un
    // diálogo (dialogScroll.test.ts), comparar lo escrito en un buscador de opciones sin tildes ni
    // espacios de más (selectFilter.test.ts) y abrir en un popup, en el teléfono, los dos selectores
    // que Vuetify dibuja dentro de una tabla (phonePicker.test.ts).
    expect(VUETIFY_BLUEPRINT.defaults).toEqual({
      ...VUETIFY_DEFAULTS,
      VDialog: { scrollStrategy: expect.any(Function) },
      VBottomSheet: { scrollStrategy: expect.any(Function) },
      VAutocomplete: { ...VUETIFY_DEFAULTS.VAutocomplete, customFilter: selectFilter },
      VCombobox: { ...VUETIFY_DEFAULTS.VCombobox, customFilter: selectFilter },
      VDataTableHeaders: { VSelect: { variant: 'outlined', menuProps: TABLE_SORT_MENU } },
      VDataTableFooter: { VSelect: { menuProps: TABLE_ROWS_MENU } },
    })
    // Vacías hasta que el navegador dice que es un teléfono: en el servidor y el escritorio, nada.
    expect([TABLE_SORT_MENU, TABLE_ROWS_MENU]).toEqual([{}, {}])
  })

  it('son los del sitio', () => {
    const field = { variant: 'outlined', density: 'comfortable' }
    const dataTable = { density: 'comfortable', mobileBreakpoint: 'md' }
    expect(VUETIFY_DEFAULTS).toEqual({
      VTextField: field,
      VSelect: field,
      VAutocomplete: field,
      VCombobox: field,
      VTextarea: field,
      VNumberInput: field,
      VFileInput: field,
      VSwitch: { color: 'primary' },
      VBtnToggle: { variant: 'outlined', density: 'comfortable' },
      VCard: { variant: 'flat' },
      VAlert: { variant: 'tonal' },
      VTable: { density: 'comfortable' },
      VDataTable: dataTable,
      VDataTableServer: dataTable,
      VDataTableVirtual: dataTable,
      VDataTableHeaders: { VSelect: { variant: 'outlined' } },
      VExpansionPanels: { variant: 'accordion', collapseIcon: '$expand', rounded: true },
    })
  })

  it('sólo declaran aspecto, nunca comportamiento', () => {
    for (const [component, props] of Object.entries(VUETIFY_DEFAULTS)) {
      for (const [prop, value] of Object.entries(props)) {
        const names = NESTED.has(`${component}.${prop}`) ? Object.keys(value as object) : [prop]
        for (const name of names) expect(LOOK_PROPS.has(name), `${component}.${name}`).toBe(true)
      }
    }
  })

  it('cada variante y densidad del sitio tiene escrito su valor de fábrica, y es otro', () => {
    const factory: Record<string, Record<string, string>> = VUETIFY_FACTORY_VALUES
    for (const [component, props] of Object.entries(VUETIFY_DEFAULTS)) {
      for (const [prop, value] of Object.entries(props)) {
        if (prop !== 'variant' && prop !== 'density') continue
        expect(factory[component]?.[prop], `${component}.${prop}`).toBeTruthy()
        expect(factory[component]![prop], `${component}.${prop}`).not.toBe(value)
      }
    }
  })

  // Un `<VDefaultsProvider>` o un segundo `defaults` en otro plugin partiría el estilo en dos
  // fuentes: la página dejaría de poder confiar en que un componente sin props es el del sitio.
  it('no hay una segunda fuente de valores por defecto', () => {
    const offenders: string[] = []
    const files = ['components', 'pages', 'layouts'].flatMap(dir => vueFiles(join(APP, dir)))
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      if (/<(?:VDefaultsProvider|v-defaults-provider)\b/.test(text))
        offenders.push(relative(APP, file))
    }
    expect(offenders).toEqual([])
    const plugins = readdirSync(join(APP, 'plugins')).filter(name => name !== 'vuetify.ts')
    for (const name of plugins) {
      expect(readFileSync(join(APP, 'plugins', name), 'utf8'), name).not.toMatch(/createVuetify\(/)
    }
  })
})
