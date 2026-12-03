import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { VUETIFY_DEFAULTS } from '../../utils/vuetifyDefaults'

/**
 * NINGUNA TABLA SE DESLIZA DE COSTADO EN EL TELÉFONO. Nunca.
 *
 * Es una regla del dueño del sitio, dicha el 2026-11-30 al ver una página nueva cuyas tablas se
 * deslizaban a propósito (`overflow-x: auto` más `white-space: nowrap`, «para no partir las
 * celdas»): una tabla que se desliza esconde columnas y en un teléfono se siente rota. Lo que se usa
 * en su lugar, en este orden de preferencia:
 *
 *   1. `<VDataTable>` para tablas de registros: apila cada fila con el rótulo de su columna y de
 *      paso ordena. Se apila sola por debajo de 960 px: es el valor por defecto del sitio
 *      (`mobileBreakpoint: 'md'` en utils/vuetifyDefaults.ts), así que ninguna página tiene que
 *      acordarse de pasar `:mobile`. El servidor ya la dibuja apilada (Vuetify no conoce el ancho
 *      en SSR y parte del más chico), así que en un teléfono nunca llega a verse ancha.
 *   2. `<VTable class="cu-mobile-cards">` con `data-label` en cada `<td>` para las tablas chicas o
 *      explicativas (assets/css/responsive-tables.css): es sólo CSS, sin salto al hidratar.
 *
 * QUÉ MIDE ESTE TEST. Lee las plantillas, no el navegador: cuenta las tablas «anchas» —tres columnas
 * o más en su `<thead>`— que no declaran ninguno de los dos contratos. Una tabla de dos columnas, o
 * sin encabezado, no entra en la cuenta: cabe en 360 px. Es un piso, no un certificado: una tabla
 * cuyas columnas salen de un `v-for` cuenta un solo `<th>` y pasa sin que nadie la mire, y una con
 * el contrato puesto todavía puede desbordar por un `white-space: nowrap` en una celda. Lo que
 * confirma es el navegador a 390 px, midiendo `scrollWidth` de la tabla Y de su envoltorio.
 *
 * `DEBT` SÓLO PUEDE BAJAR. Son las tablas anchas que ya existían sin contrato cuando se escribió la
 * regla. Si CI falla acá porque un archivo subió, la tabla nueva necesita uno de los dos contratos;
 * si falla porque bajó, borrá o achicá su renglón en el mismo commit.
 *
 * El 2026-11-30 se barrieron las 30 que había (21 archivos): 26 pasaron a tarjetas, tres a
 * `VDataTable` y queda UNA, con motivo:
 *
 *   - `pages/widget.vue` — el recuadro que otros sitios pegan en un iframe. No es una página que
 *     alguien abra en su teléfono: el ancho y el ALTO los fija quien lo pega (el código que
 *     entregamos trae un alto calculado por moneda), y apilar cada moneda en una tarjeta lo
 *     desbordaría hacia abajo en todos los sitios donde ya está pegado. Son tres columnas cortas
 *     (moneda, compra, venta) dentro de un `overflow: hidden`: no hay nada que deslizar. Medido de
 *     240 px —el mínimo que deja el generador— a 390: la tabla entra entera.
 */
const APP = join(__dirname, '..', '..')

const DEBT: Readonly<Record<string, number>> = Object.freeze({
  'pages/widget.vue': 1,
})

/**
 * Los archivos barridos el 2026-11-30. En ellos el contrato se mira celda por celda, porque una
 * tabla con la clase puesta y una celda sin rótulo se apila igual… y esa celda sale sin nombre.
 */
const SWEPT: readonly string[] = Object.freeze([
  'components/account/ApiClientsAdminPanel.vue',
  'components/computadoras/PartsBreakdown.vue',
  'components/computadoras/ReportTable.vue',
  'components/rentals/zones/PriceImpact.vue',
  'pages/analiticas.vue',
  'pages/buscar-con-ia.vue',
  'pages/conviene-comprar-en-cuotas.vue',
  'pages/cuenta/sin-publicidad.vue',
  'pages/datos-abiertos-uruguay.vue',
  'pages/herramientas/calculadora-iva.vue',
  'pages/indicadores/[indicador].vue',
  'pages/mercado-it-uruguay.vue',
  'pages/odoo-tipo-de-cambio-uruguay.vue',
  'pages/oportunidades-reddit.vue',
  'pages/origen-del-trafico.vue',
  'pages/pizarra.vue',
  'pages/precios-componentes-pc-uruguay.vue',
  'pages/precios-notebooks-usadas-uruguay.vue',
  'pages/prestamos-uruguay.vue',
  'pages/retirar-efectivo-uruguay.vue',
])

const TABLE = /<(VTable|v-table|table)\b([^>]*)>([\s\S]*?)<\/\1>/g
// `DataTableTools` es la tabla de registros del sitio: un VDataTable que ya trae su marco, su barra y
// su pie, y no deja pasar props que le apaguen la fila apilada.
const DATA_TABLE =
  /<(VDataTable|v-data-table|VDataTableServer|v-data-table-server|DataTableTools)\b([^>]*?)\/?>/g

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

interface TableAudit {
  tables: number
  wide: number
  dataTables: number
  /** Tablas anchas sin `cu-mobile-cards`, por archivo. */
  withoutCards: Record<string, number>
  /** VDataTable que APAGA el modo de teléfono que trae por defecto, por archivo. */
  withoutMobile: Record<string, number>
  /** Hojas de estilo de la página que vuelven a poner una tabla a deslizarse. */
  scrolling: string[]
}

function audit(): TableAudit {
  const result: TableAudit = {
    tables: 0,
    wide: 0,
    dataTables: 0,
    withoutCards: {},
    withoutMobile: {},
    scrolling: [],
  }
  for (const file of [...vueFiles(join(APP, 'pages')), ...vueFiles(join(APP, 'components'))]) {
    const text = readFileSync(file, 'utf8')
    const template = text.slice(0, text.lastIndexOf('</template>') + 1)
    const name = relative(APP, file).replace(/\\/g, '/')
    for (const match of template.matchAll(TABLE)) {
      result.tables++
      const head = match[3]!.match(/<thead[\s\S]*?<\/thead>/)
      const columns = head ? (head[0].match(/<th\b/g) ?? []).length : 0
      if (columns < 3) continue
      result.wide++
      if (!/cu-mobile-cards/.test(match[2]!))
        result.withoutCards[name] = (result.withoutCards[name] ?? 0) + 1
    }
    for (const match of template.matchAll(DATA_TABLE)) {
      result.dataTables++
      // El modo de teléfono viene de fábrica (VUETIFY_DEFAULTS.VDataTable.mobileBreakpoint). Lo
      // único que puede romperlo es que una página lo apague o le BAJE el corte: uno propio de
      // 960 px o más (la pizarra apila hasta 1.100) sigue cubriendo el teléfono entero.
      const attrs = match[2]!
      const own = /(?:^|\s):?mobile-breakpoint="([^"]*)"/.exec(attrs)?.[1]
      const lowered =
        own !== undefined && !(Number(own) >= 960 || ['md', 'lg', 'xl', 'xxl'].includes(own))
      if (/(?:^|\s):mobile="false"/.test(attrs) || lowered)
        result.withoutMobile[name] = (result.withoutMobile[name] ?? 0) + 1
    }
  }
  return result
}

describe('ninguna tabla se desliza de costado en el teléfono', () => {
  const found = audit()

  it('encuentra las tablas que tiene que mirar', () => {
    // Si el lector deja de ver tablas, todo lo demás pasa en vacío.
    expect(found.tables).toBeGreaterThan(400)
    expect(found.wide).toBeGreaterThan(300)
    expect(found.dataTables).toBeGreaterThanOrEqual(20)
  })

  it('toda tabla ancha declara cómo se apila, salvo la deuda que ya existía', () => {
    const grew = Object.entries(found.withoutCards)
      .filter(([file, count]) => count > (DEBT[file] ?? 0))
      .map(([file, count]) => `${file}: ${count} (declaradas ${DEBT[file] ?? 0})`)
    expect(
      grew,
      'Tabla ancha nueva sin contrato de teléfono. Usá <VDataTable> (se apila sola) o class="cu-mobile-cards" con data-label en cada <td>'
    ).toEqual([])
  })

  it('la deuda declarada es exacta: lo que se arregla se borra de la lista', () => {
    expect(found.withoutCards).toEqual({ ...DEBT })
  })

  it('todo VDataTable se apila en el teléfono: el corte es el del sitio y nadie lo apaga', () => {
    expect(VUETIFY_DEFAULTS.VDataTable.mobileBreakpoint).toBe('md')
    expect(VUETIFY_DEFAULTS.VDataTableServer.mobileBreakpoint).toBe('md')
    expect(found.withoutMobile).toEqual({})
  })
})

/**
 * Las reglas que valen en el teléfono: todo lo que NO está dentro de un `@media (min-width: 600px)`
 * o más ancho. Desde 600 px la tabla vuelve a ser tabla, y ahí un marco que se desplaza es la red
 * que evita que una pantalla intermedia ensanche la página entera.
 */
function phoneRules(style: string): string {
  const open = /@media[^{]*\(min-width:\s*(\d+)(?:\.\d+)?px\)[^{]*\{/g
  let out = ''
  let from = 0
  for (let match = open.exec(style); match; match = open.exec(style)) {
    if (Number(match[1]) < 600) continue
    out += style.slice(from, match.index)
    let depth = 1
    let at = open.lastIndex
    for (; at < style.length && depth > 0; at++) {
      if (style[at] === '{') depth++
      else if (style[at] === '}') depth--
    }
    from = at
    open.lastIndex = at
  }
  return out + style.slice(from)
}

describe('las tablas barridas el 2026-11-30', () => {
  it.each(SWEPT)('%s: cada celda de una tabla apilada lleva su rótulo', file => {
    const text = readFileSync(join(APP, file), 'utf8')
    const template = text.slice(0, text.lastIndexOf('</template>') + 1)
    let stacked = 0
    for (const match of template.matchAll(TABLE)) {
      if (!/cu-mobile-cards/.test(match[2]!)) continue
      stacked++
      // El contrato apila el cuerpo: el pie, si lo hay, lo apila la hoja de estilos del componente.
      const body = match[3]!.slice(match[3]!.indexOf('<tbody'), match[3]!.indexOf('</tbody>'))
      // Un `<th>` en el cuerpo no se apila: el contrato es de `<td>`.
      expect(body).not.toMatch(/<th\b/)
      expect(body).not.toMatch(/rowspan|colspan/)
      // La etiqueta se lee entera aunque un atributo traiga un `>` (`:class="x > 0 ? …"`).
      for (const cell of body.match(/<td\b(?:[^>"']|"[^"]*"|'[^']*')*>/g) ?? []) {
        expect(cell, cell).toMatch(/:?data-label=/)
      }
    }
    const dataTables = [...template.matchAll(DATA_TABLE)]
    for (const match of dataTables) {
      // Se apila sola: el modo de teléfono es el valor por defecto del sitio. Lo que no puede
      // hacer es apagarlo.
      expect(match[2]).not.toMatch(/:mobile="false"/)
      if (match[1] === 'DataTableTools') continue
      expect(match[2]).toMatch(/hide-default-footer/)
      expect(match[2]).toMatch(/:items-per-page="-1"/)
    }
    expect(stacked + dataTables.length, 'ni tarjetas ni VDataTable').toBeGreaterThan(0)
    expect(DEBT[file]).toBeUndefined()
  })

  it.each(SWEPT)('%s no vuelve a poner una tabla a deslizarse', file => {
    const text = readFileSync(join(APP, file), 'utf8')
    const style = text.slice(text.lastIndexOf('<style'))
    const rules = phoneRules(style.replace(/\/\*[\s\S]*?\*\//g, ''))
    // Las reglas que nombran una tabla o su marco: en el teléfono ninguna la pone a deslizarse de
    // costado. (El gráfico de /origen-del-trafico sí se desplaza en su contenedor: no es una tabla.)
    const named = /[^{}]*(?:table|pc-frame|pc-parts__frame|pz-table-wrap)[^{}]*\{[^{}]*\}/gi
    for (const rule of rules.match(named) ?? []) {
      expect(rule, rule).not.toMatch(/overflow-x\s*:\s*(auto|scroll)/)
      expect(rule, rule).not.toMatch(/min-width\s*:\s*[1-9]\d{2,}px/)
    }
  })
})

describe('phoneRules', () => {
  it('saca lo que sólo vale desde 600 px y deja lo demás', () => {
    const css = [
      '.a { overflow-x: auto; }',
      '@media (min-width: 600px) { .frame { overflow-x: auto; } .b { color: red; } }',
      '@media (min-width: 400px) { .c { min-width: 320px; } }',
      '@media (max-width: 599.98px) { .d { display: none; } }',
      '.e { color: blue; }',
    ].join('\n')
    const kept = phoneRules(css)
    expect(kept).toContain('.a {')
    expect(kept).not.toContain('.frame')
    expect(kept).not.toContain('.b {')
    expect(kept).toContain('.c {')
    expect(kept).toContain('.d {')
    expect(kept).toContain('.e {')
  })
})

describe('las páginas del tasador y de la comparativa', () => {
  const PAGES = [
    'pages/comparativa-tasadores-de-autos-uruguay.vue',
    'pages/calculadora-de-patente-uruguay.vue',
  ]

  it.each(PAGES)('%s no vuelve a poner una tabla a deslizarse', page => {
    const text = readFileSync(join(APP, page), 'utf8')
    const style = text.slice(text.lastIndexOf('<style'))
    // Los comentarios cuentan por qué no están; las reglas no pueden tenerlas.
    const rules = style.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(rules).not.toMatch(/overflow-x\s*:\s*(auto|scroll)/)
    expect(rules).not.toMatch(/white-space\s*:\s*nowrap/)
    expect(rules).not.toMatch(/min-width\s*:\s*[1-9]\d{2,}px/)
    expect(DEBT[page]).toBeUndefined()
  })

  it.each(PAGES)('%s: cada celda de una tabla apilada lleva su rótulo', page => {
    const text = readFileSync(join(APP, page), 'utf8')
    const template = text.slice(0, text.lastIndexOf('</template>') + 1)
    let tables = 0
    for (const match of template.matchAll(TABLE)) {
      tables++
      expect(match[2], 'sin cu-mobile-cards').toMatch(/cu-mobile-cards/)
      const body = match[3]!.slice(match[3]!.indexOf('<tbody'))
      // Un `<th>` en el cuerpo no se apila: el contrato es de `<td>`.
      expect(body).not.toMatch(/<th\b/)
      expect(body).not.toMatch(/rowspan|colspan/)
      for (const cell of body.match(/<td\b[^>]*>/g) ?? []) {
        expect(cell, cell).toMatch(/:?data-label=/)
      }
    }
    expect(tables).toBeGreaterThan(0)
    const dataTables = [...template.matchAll(DATA_TABLE)]
    expect(dataTables.length).toBeGreaterThan(0)
    for (const match of dataTables) {
      // Se apila sola: el modo de teléfono es el valor por defecto del sitio. Lo que no puede
      // hacer es apagarlo.
      expect(match[2]).not.toMatch(/:mobile="false"/)
      if (match[1] === 'DataTableTools') continue
      expect(match[2]).toMatch(/hide-default-footer/)
      expect(match[2]).toMatch(/:items-per-page="-1"/)
    }
  })
})
