import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'vue/compiler-sfc'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

/**
 * Un botón de texto conserva su aire a los costados (DESIGN.md, Buttons → Padding).
 *
 * El fondo que Vuetify pinta al tocar, pasar el mouse o enfocar ES la caja del botón. Con
 * `padding-inline: 0` el rótulo queda pegado al borde de ese fondo y el botón se ve cortado; en
 * reposo no se nota, así que ni la revisión ni las capturas lo ven. Volvió en «Filtros aplicados»
 * de todos los directorios (23/12/2026) con la regla ya escrita: faltaba esta prueba.
 *
 * Si el rótulo tiene que quedar en la vertical del texto de arriba: `cu-btn-flush`, que conserva el
 * aire y corre la caja.
 */
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** El mínimo que usa Vuetify (`--size-x-small`). */
const MIN_AIR = 8

/** Rótulos CENTRADOS en una celda de ancho repartido: el aire lo da la celda, no el relleno. */
const CENTRED: Record<string, string> = {
  'assets/css/records.css | .record-card__foot > .v-btn': 'acciones al pie, en columnas iguales',
  'components/directory/QuickView.vue | .quick-view--compact .quick-view__actions .quick-view__review-btn':
    'barra de cuatro columnas del teléfono',
  'components/directory/QuickView.vue | .quick-view--compact .quick-view__nav-btn':
    'barra de cuatro columnas del teléfono',
  'components/property-sales/RentLens.vue | .sale-rent-lens__controls .cu-btn-grid > .v-btn':
    'opciones en columnas iguales, menos de 360 px',
  'pages/analiticas.vue | .series-reference__only': 'a ese ancho el rótulo se va y queda el ícono',
  'pages/conviene-pasar-dolares-a-pesos-uruguay.vue | .in-toggle :deep(.v-btn)':
    'opciones en columnas iguales, a lo ancho del teléfono',
  'pages/descuentos-con-tarjeta-uruguay/index.vue | .fs-bar :deep(.v-btn)':
    'barra de cuatro columnas del mapa',
}

type Node = {
  type: number
  tag?: string
  props?: any[]
  children?: Node[]
  content?: any
  branches?: Node[]
}
interface Button {
  classes: Set<string>
  around: Set<string>
}

const ELEMENT = 1
const TEXT = 2
const INTERPOLATION = 5
const isButton = (tag = '') => /^(?:Lazy)?(?:VBtn|v-btn)$/.test(tag)

/** Las clases fijas y las que pueda poner `:class`. */
function classesOf(node: Node): string[] {
  return (node.props ?? []).flatMap(prop => {
    if (prop.type === 6 && prop.name === 'class') return prop.value?.content.split(/\s+/) ?? []
    if (prop.type === 7 && prop.name === 'bind' && prop.arg?.content === 'class')
      return prop.exp?.content.match(/[\w-]+/g) ?? []
    return []
  })
}

/** `:icon="x ? 'mdi-…' : undefined"` también se dibuja con su texto. */
const isIcon = (node: Node) =>
  (node.props ?? []).some(
    prop =>
      (prop.type === 6 && prop.name === 'icon') ||
      (prop.arg?.content === 'icon' && !prop.exp?.content.includes('undefined'))
  )

const hasText = (node: Node): boolean =>
  (node.children ?? []).some(
    child =>
      (child.type === TEXT && child.content.trim() !== '') ||
      child.type === INTERPOLATION ||
      (child.type === ELEMENT && hasText(child))
  )

function textButtons(root: Node): Button[] {
  const found: Button[] = []
  const visit = (node: Node, around: string[]) => {
    const own = node.type === ELEMENT ? classesOf(node) : []
    if (isButton(node.tag) && !isIcon(node) && hasText(node))
      found.push({ classes: new Set([...own, 'v-btn']), around: new Set(around) })
    for (const child of node.children ?? []) visit(child, [...around, ...own])
  }
  visit(root, [])
  return found
}

const toPx = (value = '') => {
  const [, number, unit] = /^(-?[\d.]+)(px|rem|em)?$/.exec(value) ?? []
  return number === undefined ? null : Number(number) * (unit && unit !== 'px' ? 16 : 1)
}

/** El menor relleno lateral que declara una regla, en px; `null` si no declara ninguno medible. */
function sideAir(body: string): number | null {
  const sides: (number | null)[] = []
  for (const [, side, raw] of body.matchAll(
    /(?<![\w-])padding(-inline(?:-start|-end)?|-left|-right)?\s*:\s*([^;]+)/g
  )) {
    const values = raw!.replace('!important', '').trim().split(/\s+/)
    if (side) sides.push(...values.map(toPx))
    else sides.push(toPx(values[1] ?? values[0]), toPx(values[3] ?? values[1] ?? values[0]))
  }
  const known = sides.filter(side => side !== null)
  return known.length ? Math.min(...known) : null
}

/** Un control cuadrado (sólo su ícono): el ancho está escrito en la misma regla. */
const isSquare = (body: string) =>
  /(?<![\w-])(?:width|flex-basis)\s*:\s*[\d.]+(?:px|rem)/.test(body) ||
  /(?<![\w-])flex\s*:\s*\S+\s+\S+\s+[\d.]+(?:px|rem)/.test(body)

/** Las reglas que dejan sin aire a un botón de texto. */
function tightRules(css: string) {
  return Array.from(
    css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g),
    ([, selectors, body]) => ({ selectors: selectors!, body: body! })
  )
    .filter(({ body }) => (sideAir(body) ?? MIN_AIR) < MIN_AIR && !isSquare(body))
    .flatMap(({ selectors }) =>
      // Una coma dentro de `:is(a, b)` no separa selectores.
      selectors.split(/,(?![^(]*\))/).map(selector => selector.trim().replace(/\s+/g, ' '))
    )
}

function reaches(selector: string, button: Button): boolean {
  // `::before` y los pedazos de adentro (`.v-btn__content`) no son la caja del botón.
  if (selector.includes('::')) return false
  const parts = selector
    .replace(/:deep\(([^)]*)\)/g, '$1')
    .split(/\s*[>+~]\s*|\s+/)
    .map(part => Array.from(part.matchAll(/\.([\w-]+)/g), ([, name]) => name!))
  const own = parts.pop() ?? []
  if (!own.length || !own.every(name => button.classes.has(name))) return false
  return own.some(name => name !== 'v-btn') || parts.flat().every(name => button.around.has(name))
}

function offenders(source: string): string[] {
  const { descriptor } = parse(source)
  if (!descriptor.template?.ast) return []
  const buttons = textButtons(descriptor.template.ast as unknown as Node)
  const utilities = buttons.flatMap(({ classes }) =>
    [...classes].filter(name => /^p[axselr]-[01]$/.test(name))
  )
  const rules = tightRules(descriptor.styles.map(style => style.content).join('\n')).filter(
    selector => buttons.some(button => reaches(selector, button))
  )
  return [...new Set([...utilities, ...rules])]
}

const files = await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })
const sheets = await glob('assets/css/*.css', { cwd: appRoot, absolute: true })
const inSheet = (css: string) => tightRules(css).filter(rule => /\.v-btn[^\s_]*$/.test(rule))
const found = [
  ...files.map(file => ({ file, what: offenders(readFileSync(file, 'utf8')) })),
  ...sheets.map(file => ({ file, what: inSheet(readFileSync(file, 'utf8')) })),
].flatMap(({ file, what }) =>
  what.map(entry => `${relative(appRoot, file).replace(/\\/g, '/')} | ${entry}`)
)

describe('un botón de texto conserva su aire a los costados', () => {
  const sfc = (button: string, css: string) =>
    `<template><div class="bar">${button}</div></template><style scoped>${css}</style>`

  it('reconoce el defecto en cada forma en que se escribió', () => {
    const text = '<VBtn class="more">Ver más</VBtn>'
    expect(offenders(sfc(text, '.more { padding-inline: 0; }'))).toEqual(['.more'])
    expect(offenders(sfc(text, '.more { padding: 8px 0; }'))).toEqual(['.more'])
    expect(offenders(sfc(text, '@media (max-width: 9px) { .bar > .more { padding: 0 } }'))).toEqual(
      ['.bar > .more']
    )
    expect(offenders(sfc(text, '.bar :deep(.v-btn) { padding: 0 2px; }'))).toEqual([
      '.bar :deep(.v-btn)',
    ])
    expect(offenders(sfc('<v-btn class="px-0">Ver más</v-btn>', ''))).toEqual(['px-0'])
  })

  it('no marca un botón con aire, uno de ícono, uno cuadrado ni lo que no es la caja', () => {
    const text = '<VBtn class="more">Ver más</VBtn>'
    expect(offenders(sfc(text, '.more { padding-block: 8px; }'))).toEqual([])
    expect(offenders(sfc(text, '.more { padding: 0 12px; }'))).toEqual([])
    expect(offenders(sfc(text, '.more { width: 44px; padding: 0; }'))).toEqual([])
    expect(offenders(sfc(text, '.more :deep(.v-btn__content) { padding: 0; }'))).toEqual([])
    expect(offenders(sfc(text, '.other :deep(.v-btn) { padding: 0; }'))).toEqual([])
    expect(offenders(sfc('<VBtn icon="mdi-x" class="more" />', '.more { padding: 0; }'))).toEqual(
      []
    )
  })

  it('encuentra los componentes', () => {
    expect(files.length).toBeGreaterThan(300)
    expect(sheets.length).toBeGreaterThan(5)
  })

  it('ningún botón del sitio lo pierde', () => {
    expect(found.filter(entry => !(entry in CENTRED))).toEqual([])
  })

  it('cada excepción sigue existiendo', () => {
    expect(Object.keys(CENTRED).filter(entry => !found.includes(entry))).toEqual([])
  })
})
