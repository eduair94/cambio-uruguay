import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * NINGUNA TABLA SE DESLIZA DE COSTADO EN EL TELÉFONO. Nunca.
 *
 * Es una regla del dueño del sitio, dicha el 2026-11-30 al ver una página nueva cuyas tablas se
 * deslizaban a propósito (`overflow-x: auto` más `white-space: nowrap`, «para no partir las
 * celdas»): una tabla que se desliza esconde columnas y en un teléfono se siente rota. Lo que se usa
 * en su lugar, en este orden de preferencia:
 *
 *   1. `<VDataTable … :mobile="smAndDown">` para tablas de registros: apila cada fila con el rótulo
 *      de su columna y de paso ordena. El servidor ya la dibuja apilada (Vuetify no conoce el ancho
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
 */
const APP = join(__dirname, '..', '..')

const DEBT: Readonly<Record<string, number>> = Object.freeze({
  'components/account/ApiClientsAdminPanel.vue': 3,
  'components/computadoras/PartsBreakdown.vue': 1,
  'components/computadoras/ReportTable.vue': 1,
  'components/rentals/zones/PriceImpact.vue': 3,
  'pages/analiticas.vue': 1,
  'pages/buscar-con-ia.vue': 1,
  'pages/conviene-comprar-en-cuotas.vue': 3,
  'pages/cuenta/sin-publicidad.vue': 1,
  'pages/datos-abiertos-uruguay.vue': 1,
  'pages/herramientas/calculadora-iva.vue': 2,
  'pages/indicadores/[indicador].vue': 1,
  'pages/mercado-it-uruguay.vue': 1,
  'pages/odoo-tipo-de-cambio-uruguay.vue': 2,
  'pages/oportunidades-reddit.vue': 1,
  'pages/origen-del-trafico.vue': 1,
  'pages/pizarra.vue': 1,
  'pages/precios-componentes-pc-uruguay.vue': 1,
  'pages/precios-notebooks-usadas-uruguay.vue': 2,
  'pages/prestamos-uruguay.vue': 1,
  'pages/retirar-efectivo-uruguay.vue': 1,
  'pages/widget.vue': 1,
})

const TABLE = /<(VTable|v-table|table)\b([^>]*)>([\s\S]*?)<\/\1>/g
const DATA_TABLE = /<(VDataTable|v-data-table|VDataTableServer|v-data-table-server)\b([^>]*?)\/?>/g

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
  /** VDataTable sin `:mobile`, por archivo. */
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
      if (!/(?:^|\s):?mobile(?:-breakpoint)?(?:=|\s|$)/.test(match[2]!))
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
      'Tabla ancha nueva sin contrato de teléfono. Usá <VDataTable :mobile="smAndDown"> o class="cu-mobile-cards" con data-label en cada <td>'
    ).toEqual([])
  })

  it('la deuda declarada es exacta: lo que se arregla se borra de la lista', () => {
    expect(found.withoutCards).toEqual({ ...DEBT })
  })

  it('todo VDataTable trae su modo de teléfono', () => {
    expect(found.withoutMobile).toEqual({})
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
      expect(match[2]).toMatch(/:mobile="smAndDown"/)
      expect(match[2]).toMatch(/hide-default-footer/)
      expect(match[2]).toMatch(/:items-per-page="-1"/)
    }
  })
})
