// The anti-drift guard.
//
// The filesystem is the source of truth for what pages exist; `siteNav.ts` is
// the source of truth for what is reachable. This test asserts the two agree in
// BOTH directions, so dropping a new `.vue` into `pages/` without wiring it into
// the navigation model turns CI red — which is exactly how
// `/preguntas-frecuentes`, `/por-que-sube-el-dolar` and `/dolar/records` became
// orphans in the first place.

import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  DYNAMIC_ROUTE_KEYS,
  EXCLUDED_ROUTES,
  NAV_SECTIONS,
  UNLISTED_ROUTES,
  navRoutes,
} from '../../utils/siteNav'
import { MOST_VIEWED_PAGES } from '../../utils/mostViewed'
import { toolSlugs } from '../../utils/tools'

const PAGES_DIR = join(__dirname, '..', '..', 'pages')

/** Every `.vue` file under `pages/`, as a posix path relative to `pages/`. */
function pageFiles(dir: string = PAGES_DIR): string[] {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return pageFiles(full)
    if (!name.endsWith('.vue')) return []
    return [relative(PAGES_DIR, full).split(sep).join('/')]
  })
}

/** `herramientas/index.vue` -> `/herramientas`; `index.vue` -> `/`. */
function fileToRoute(file: string): string {
  const withoutExt = file.replace(/\.vue$/, '')
  const withoutIndex = withoutExt.replace(/(^|\/)index$/, '')
  return withoutIndex ? `/${withoutIndex}` : '/'
}

const files = pageFiles()
const staticFiles = files.filter(f => !f.includes('['))
const dynamicFiles = files.filter(f => f.includes('['))

const staticRoutes = staticFiles.map(fileToRoute)
const navSet = new Set(navRoutes())
const excludedSet = new Set(EXCLUDED_ROUTES)
const unlistedSet = new Set(UNLISTED_ROUTES.map(r => r.to))
const toolRoutes = new Set(toolSlugs().map(s => `/herramientas/${s}`))

describe('page inventory', () => {
  it('finds the pages directory', () => {
    expect(files.length).toBeGreaterThan(40)
  })
})

describe('every static page is reachable', () => {
  it('has no orphans', () => {
    const orphans = staticRoutes.filter(
      route =>
        !navSet.has(route) &&
        !excludedSet.has(route) &&
        !unlistedSet.has(route) &&
        !toolRoutes.has(route)
    )
    expect(orphans).toEqual([])
  })

  it('reaches the pages that used to be orphaned', () => {
    for (const route of ['/preguntas-frecuentes', '/por-que-sube-el-dolar', '/dolar/records']) {
      expect(navSet.has(route)).toBe(true)
    }
  })

  it('reaches the pages that used to be footer-only', () => {
    for (const route of [
      '/prestamos-uruguay',
      '/inversiones-uruguay',
      '/casas-de-cambio',
      '/casa-de-cambio-cerca-de-mi',
      '/couriers-uruguay',
      '/desarrolladores',
      '/newsletter',
      '/contacto',
      '/privacidad',
      '/terminos',
    ]) {
      expect(navSet.has(route)).toBe(true)
    }
  })
})

describe('every dynamic page is declared', () => {
  it('maps each bracketed page file to a DYNAMIC_ROUTE_KEYS entry', () => {
    const keys = dynamicFiles.map(f => f.replace(/\.vue$/, ''))
    const undeclared = keys.filter(k => !(k in DYNAMIC_ROUTE_KEYS))
    expect(undeclared).toEqual([])
  })

  it('has no stale DYNAMIC_ROUTE_KEYS entries', () => {
    const keys = new Set(dynamicFiles.map(f => f.replace(/\.vue$/, '')))
    const stale = Object.keys(DYNAMIC_ROUTE_KEYS).filter(k => !keys.has(k))
    expect(stale).toEqual([])
  })

  it('assigns every dynamic route to a real section', () => {
    const sectionIds = new Set(NAV_SECTIONS.map(s => s.id))
    for (const section of Object.values(DYNAMIC_ROUTE_KEYS)) {
      expect(sectionIds.has(section)).toBe(true)
    }
  })
})

describe('the navigation model has no dead links', () => {
  it('resolves every internal nav route to an existing page file', () => {
    const routeSet = new Set(staticRoutes)
    const dead = navRoutes().filter(route => !routeSet.has(route))
    expect(dead).toEqual([])
  })

  it('resolves every excluded route to an existing page file', () => {
    const routeSet = new Set(staticRoutes)
    const dead = EXCLUDED_ROUTES.filter(route => !routeSet.has(route))
    expect(dead).toEqual([])
  })

  it('resolves every unlisted route to an existing page file', () => {
    const routeSet = new Set(staticRoutes)
    const dead = UNLISTED_ROUTES.filter(route => !routeSet.has(route.to))
    expect(dead).toEqual([])
  })

  // Pinned as a list rather than a count: the exclusion list is how a page removes itself from
  // the navigation AND from the SEO ratchet, so it must stay small and every addition deliberate.
  it('excludes exactly the non-content routes', () => {
    // Los rankings con pocas visitas para un buscador (utils/mostViewed.ts) salen de su registro.
    const rankings = new Set(
      MOST_VIEWED_PAGES.filter(page => !page.indexed).map(page => page.path as string)
    )
    expect(rankings.size).toBe(12)
    expect(EXCLUDED_ROUTES.filter(route => rankings.has(route))).toHaveLength(rankings.size)
    expect(EXCLUDED_ROUTES.filter(route => !rankings.has(route)).sort()).toEqual([
      '/autos-usados-uruguay/comparar',
      '/bicicletas-electricas-uruguay/comparar',
      '/boton-de-arrepentimiento',
      '/contactos-autos-uruguay',
      '/contactos-comerciales',
      '/contactos-inmobiliarios-uruguay',
      '/contactos-productos-uruguay',
      '/cuenta',
      '/cuenta/autorizar',
      '/cuenta/sin-publicidad',
      '/descuentos-con-tarjeta-uruguay/cerca-de-mi',
      '/equipar-casa-uruguay/mi-lista',
      '/estadisticas-de-busqueda',
      '/estadisticas-de-uso',
      '/estadisticas-por-pagina',
      '/monopatines-electricos-uruguay/comparar',
      '/motos-usadas-uruguay/comparar',
      '/offline',
      '/opinion-alquileres',
      '/opinion-detallada',
      '/opiniones-alquileres',
      '/oportunidades-reddit',
      '/ranking-usuarios-charruadevs',
      '/widget',
    ])
  })

  it('has no duplicate routes across sections', () => {
    const routes = navRoutes()
    expect(routes.length).toBe(new Set(routes).size)
  })

  it('gives every entry an i18n key and an icon', () => {
    for (const section of NAV_SECTIONS) {
      for (const entry of section.entries) {
        expect(entry.labelKey).toBeTruthy()
        expect(entry.icon).toMatch(/^mdi-/)
        expect(Boolean(entry.to) !== Boolean(entry.href)).toBe(true)
      }
    }
  })

  it('groups the bank and card tier lists under dedicated navigation', () => {
    const banking = NAV_SECTIONS.find(section => section.id === 'banking')
    expect(banking?.titleKey).toBe('search.section.banking')
    expect(banking?.entries.map(entry => entry.to)).toEqual([
      '/mejores-bancos-uruguay',
      // The Bankos-fed discounts map: which stores each bank/card discounts.
      '/descuentos-con-tarjeta-uruguay',
      // El descuento que no lo pone el emisor sino la ley: dos puntos de IVA con débito, nueve en
      // gastronomía. Va pegado al mapa porque llega al mismo ticket por otra vía.
      '/descuento-de-iva-con-tarjeta-uruguay',
      // Lo mismo para quien paga con una tarjeta de otro país: IVA cero de temporada y bancos.
      '/descuentos-tarjetas-extranjeras-uruguay',
      // Its data-driven companion: coverage per issuer, charted.
      '/que-banco-tiene-mas-descuentos-uruguay',
      // The other side of the counter: loyalty programmes run by the shop, not
      // the issuer, which the discounts map cannot see.
      '/apps-de-beneficios-uruguay',
      // Why-use-this-instead-of-the-app comparison (Bankos is the data source).
      '/alternativa-a-bankos-uruguay',
      // Credenciales de socio que dan descuentos sin ser tarjeta bancaria.
      '/tarjetas-de-socio-uruguay',
      '/tarjetas-de-credito-uruguay',
      '/tarjetas-de-debito-uruguay',
      // Cuánto cobra cada una en una compra afuera, con la calculadora: salió del ranking.
      '/comprar-en-dolares-con-tarjeta-uruguay',
      // Quien no cobra sueldo: qué débito saca sin recibo y qué crédito con certificado o RUT.
      '/tarjetas-sin-recibo-de-sueldo-uruguay',
      // El techo legal del OTRO medio de pago. Va acá y no en trámites porque la pregunta llega
      // eligiendo cómo pagar («¿lo pago en efectivo o transfiero?»), que es la misma decisión que
      // resuelven las dos entradas de arriba.
      '/limite-de-efectivo-uruguay',
      // El tercer medio de pago, y el único atado a una cuenta corriente: un cheque rebotado
      // suspende SEIS MESES todas las cuentas del librador en ese banco, y a la segunda el BCU se
      // las cierra en todos. Va pegado al límite de efectivo porque contesta la misma pregunta
      // desde el otro lado: con qué se puede pagar y qué cuesta hacerlo mal.
      '/cheques-uruguay',
      // What the same account pays you for leaving money in it — the other side
      // of the card comparison, and where the debit ranking sends the reader.
      '/cuenta-remunerada-uruguay',
      // La pregunta que esa página deja abierta para quien ahorra en dólares: venderlos para que
      // rindan en pesos tiene un peaje (el spread de ida y vuelta) que el rendimiento paga recién
      // a los meses. Va pegada a la cuenta remunerada porque es su calculadora.
      '/conviene-pasar-dolares-a-pesos-uruguay',
      // Y la maniobra que esas dos entradas invitan a hacer: dejar el saldo rindiendo y pagar
      // todo con la tarjeta de crédito. Va pegada a ellas porque la decide lo que ya está acá:
      // el rendimiento del saldo contra los dos puntos de IVA que sólo da el débito.
      '/conviene-pagar-todo-con-credito-uruguay',
      // La variante que sí puede dejar plata, y el número que la decide: Itaú no publica cuánto
      // vale una milla Volar, así que la página despeja cuánto tendría que valer. Va acá porque
      // se apoya en las mismas dos piezas: el rendimiento del saldo y los dos puntos de IVA.
      '/cuanto-vale-una-milla-itau-uruguay',
      // The head-to-head hub belongs here: every pair it lists is built from
      // the three rankings above (plus the couriers one).
      '/comparativas',
      // Cash itself, moved here from the old catch-all section when the topics were split
      // (2026-12-08): where to take it out and where to find coins.
      '/retirar-efectivo-uruguay',
      '/donde-conseguir-monedas-uruguay',
    ])
  })
})

describe('the tools catalogue matches the filesystem', () => {
  it('has one page per slug and one slug per page, both ways', () => {
    const fsSlugs = staticFiles
      .filter(f => f.startsWith('herramientas/') && f !== 'herramientas/index.vue')
      .map(f => f.replace('herramientas/', '').replace(/\.vue$/, ''))
      .sort()
    expect(toolSlugs().slice().sort()).toEqual(fsSlugs)
  })
})
