// 301 para las URL que la gente (y los chats de IA) escriben mal y hoy terminan en 404.
//
// Medido en GA4 (título «Página no encontrada», 28 días al 2026-12-09): `/alquiler/montevideo`
// (5 personas), `/alquileres` (3), `/alquileres-en-uruguay`, `/alquiler/maldonado`,
// `/herramientas/calculadora-de-sueldo-liquido`, y una familia que no es un error de tipeo sino
// de copiado: `/autos-usados-uruguay),`, `/evolucion-precio-alquileres-uruguay.`,
// `/franquicia-aduana-uruguay),`, `/apps-hechas-en-uruguay).` y
// `/precios-de-supermercado-uruguay](https://cambio-uruguay.com/...`. Son enlaces en Markdown
// o en una oración que el chat (chatgpt.com trae ~250 sesiones cada 3 días) o el foro
// convierte en URL con la puntuación de la oración pegada.
//
// Reglas, en este orden y una sola vuelta (nunca una cadena de redirects):
//  1. Se corta lo que sigue a `](` (enlace Markdown roto) y la puntuación final de oración.
//  2. Alias exactos de rutas que existen con otro nombre.
//  3. `/alquiler/<departamento>` sin barrio va al directorio filtrado por ese departamento:
//     `/alquiler/<departamento>/<barrio>` sí existe, y quien borra el barrio de la URL busca eso.
//  4. `/marca/<slug>` es la ficha de una marca de descuentos sin su directorio delante.
//  5. `/autos-usados-uruguay/hasta-<monto>` (sin «-dolares»: GA4, 2026-11-24, desde chatgpt.com)
//     va a la página del tope si el monto es uno de los publicados y, si no, al directorio
//     filtrado por ese precio máximo, que es lo que la URL pide.
//  6. `/descuentos-con-tarjeta-uruguay/rubro/<casi un rubro>` («farmacia», «librería»,
//     «combustible») va al rubro, y `/descuentos-con-tarjeta-uruguay/<banco sin guiones>`
//     («mercadopago», «clubelpais») a la página del banco: daban 404 (21/12/2026). El rubro sin
//     `/rubro/` delante («/descuentos-con-tarjeta-uruguay/librerias») también va al rubro.
//  7. Una tilde en el primer tramo (`/tarjetas-de-débito-uruguay`, enlazada así en Reddit) se saca:
//     ninguna página del sitio la lleva ahí.
// Y antes de todo, `/es/...` pierde el prefijo: el español es el idioma sin prefijo, así que
// `/es/<lo que sea>` era un 404 seguro (GA4, 28 días al 2026-12-10:
// `/es/equipar-casa-uruguay/productos/cocina`; el mismo destino responde 200 sin el prefijo).
// Con prefijo de idioma, el destino conserva el prefijo. Rutas técnicas (`/api`, `/_nuxt`, `/__…`)
// no se tocan nunca.

import { bankPageSlugs, categoryPageSlugs, nearCategoryPageSlug } from './bankosPages'
import { carBudgetPath, parseCarBudget } from './carBudget'
import { CARS_PATH } from './cars'
import { slugifyDepartment } from './departments'
import { LOCALE_PREFIX_RE } from './locales'
import { RENTAL_DEPARTMENTS } from './rentals'
import { landingAt } from './searchLandings/core'
import { RENTAL_LANDINGS } from './searchLandings/rentals'

/** Puntuación que una oración o un enlace Markdown deja pegada al final de la URL. */
const TRAILING_JUNK = [
  ')',
  ']',
  '}',
  '>',
  '.',
  ',',
  ';',
  ':',
  '!',
  "'",
  '"',
  '%29',
  '%5D',
  '%7D',
  '%3E',
  '%2C',
  '%22',
  '%27',
]

/** Rutas que existen con otro nombre (claves en minúscula, sin prefijo de idioma). */
export const GUESSED_URL_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  '/alquiler': '/alquileres-uruguay',
  '/alquileres': '/alquileres-uruguay',
  '/alquileres-en-uruguay': '/alquileres-uruguay',
  '/alquiler-uruguay': '/alquileres-uruguay',
  '/herramientas/calculadora-de-sueldo-liquido': '/herramientas/calculadora-sueldo-liquido',
  // Agregados el 2026-12-10, mismo origen (GA4, título «Página no encontrada», 28 días).
  '/euro': '/cotizacion/euro',
  // El BCU lista dos veces este local (`DUPLICATE_BRANCHES`): queda una sola ficha (2026-12-28).
  '/sucursal/cambio-sir-avenida-arocena-1649-local-003':
    '/sucursal/cambio-sir-avda-arocena-1649-local-003',
  '/alquileres-uruguay/zonas': '/barrios-alquileres-uruguay',
  '/guias/garantia-de-alquiler': '/guias/garantias-de-alquiler-uruguay',
  '/guias/como-leer-una-cotizacion': '/guias/como-leer-cotizacion-dolar',
  // Agregados el 2026-12-24: `/real-hoy` llegó desde Uruguay (GA4, 14 días) por analogía con
  // `/dolar-hoy`, que sí existe; sus hermanas daban el mismo 404.
  '/real-hoy': '/cotizacion/real',
  // 2027-01-01: la raíz de `/videos/<un video>` y `/videos/semana`.
  '/videos': '/videos-de-economia-uruguay',
  '/videos-de-tiktok': '/videos-de-tiktok-uruguay',
  '/euro-hoy': '/cotizacion/euro',
  '/peso-argentino-hoy': '/cotizacion/peso-argentino',
  '/real': '/cotizacion/real',
  '/peso-argentino': '/cotizacion/peso-argentino',
  // Pasada de rotura del 2026-12-24: el nombre corto de páginas que existen.
  '/planes-antel': '/planes-antel-uruguay',
  '/becas-uruguay': '/becas-para-estudiar-uruguay',
  '/cotizacion/dolares': '/cotizacion/usd',
  '/cotizacion/euros': '/cotizacion/euro',
  '/cotizacion/reales': '/cotizacion/real',
  // 2026-12-23: 404 desde Google.
  '/repuestos': '/repuestos-de-autos-uruguay',
  // 2026-12-27: dos visitas desde Google en tres días (GA4); la página se escribe «0km» junto.
  '/autos-0-km': '/autos-0km-uruguay',
  '/autos-0-km-uruguay': '/autos-0km-uruguay',
  '/autos-0km': '/autos-0km-uruguay',
  // Pasada de rotura del 2026-12-27: la sigla o el nombre corto de páginas que existen.
  '/indicadores/ur': '/indicadores/unidad-reajustable',
  '/indicadores/ui': '/indicadores/unidad-indexada',
  '/unidad-reajustable': '/indicadores/unidad-reajustable',
  '/unidad-indexada': '/indicadores/unidad-indexada',
  '/valor-ur': '/indicadores/unidad-reajustable',
  '/valor-ur-hoy': '/indicadores/unidad-reajustable',
  '/seguro-de-paro': '/seguro-de-paro-uruguay',
  '/depositos-uruguay': '/depositos-y-galpones-en-alquiler-uruguay',
  '/residenciales-uruguay': '/residenciales-para-adultos-mayores-uruguay',
  // 2026-12-27: el nombre corto de cada rubro de /negocios-uruguay.
  '/dentistas': '/negocios-uruguay/dentistas',
  '/dentistas-uruguay': '/negocios-uruguay/dentistas',
  '/ferreterias-uruguay': '/negocios-uruguay/ferreterias',
  '/farmacias-uruguay': '/negocios-uruguay/farmacias',
  '/veterinarias-uruguay': '/negocios-uruguay/veterinarias',
  '/gomerias-uruguay': '/negocios-uruguay/gomerias',
  '/cerrajerias-uruguay': '/negocios-uruguay/cerrajerias',
  '/opticas-uruguay': '/negocios-uruguay/opticas',
  '/gimnasios-uruguay': '/negocios-uruguay/gimnasios',
  '/peluquerias-uruguay': '/negocios-uruguay/peluquerias',
  '/barberias-uruguay': '/negocios-uruguay/barberias',
  '/carnicerias-uruguay': '/negocios-uruguay/carnicerias',
  '/restaurantes-uruguay': '/negocios-uruguay/restaurantes',
  '/parrilladas-uruguay': '/negocios-uruguay/parrilladas',
  '/pizzerias-uruguay': '/negocios-uruguay/pizzerias',
  '/hamburgueserias-uruguay': '/negocios-uruguay/hamburgueserias',
  '/cafeterias-uruguay': '/negocios-uruguay/cafeterias',
  '/panaderias-uruguay': '/negocios-uruguay/panaderias',
  '/heladerias-uruguay': '/negocios-uruguay/heladerias',
  '/fabricas-de-pastas-uruguay': '/negocios-uruguay/fabricas-de-pastas',
  '/rotiserias-uruguay': '/negocios-uruguay/rotiserias',
  '/sushi-uruguay': '/negocios-uruguay/sushi',
  '/bares-uruguay': '/negocios-uruguay/bares',
  '/talleres-mecanicos': '/negocios-uruguay/talleres-mecanicos',
  '/talleres-mecanicos-uruguay': '/negocios-uruguay/talleres-mecanicos',
  '/services-oficiales': '/services-oficiales-de-autos-uruguay',
  '/services-oficiales-uruguay': '/services-oficiales-de-autos-uruguay',
  '/service-oficial-uruguay': '/services-oficiales-de-autos-uruguay',
  '/precios-dentista': '/precios-dentista-uruguay',
  // 2026-12-28: el nombre corto de cada pieza de PC.
  '/placas-de-video': '/componentes-pc-uruguay/placas-de-video',
  '/placas-de-video-uruguay': '/componentes-pc-uruguay/placas-de-video',
  '/tarjetas-graficas': '/componentes-pc-uruguay/placas-de-video',
  '/tarjetas-graficas-uruguay': '/componentes-pc-uruguay/placas-de-video',
  '/componentes-pc-uruguay/tarjetas-graficas': '/componentes-pc-uruguay/placas-de-video',
  '/componentes-pc-uruguay/gabinetes': '/componentes-pc-uruguay',
  '/procesadores': '/componentes-pc-uruguay/procesadores',
  '/procesadores-uruguay': '/componentes-pc-uruguay/procesadores',
  '/componentes-pc': '/componentes-pc-uruguay',
  // Las marcas se eligen en la portada de modelos; cada una tiene su página en `/marcas/<marca>`.
  '/autos-usados-uruguay/marcas': '/autos-usados-uruguay/precios',
  // 2026-12-25: los otros nombres de páginas nuevas.
  '/laptops-usadas': '/laptops-usadas-uruguay',
  '/notebooks-usadas': '/laptops-usadas-uruguay',
  '/notebooks-usadas-uruguay': '/laptops-usadas-uruguay',
  // 2026-12-26: la zona que falta en `/terrenos-en-venta/<zona>`.
  '/terrenos-en-venta': '/terrenos-en-venta-uruguay',
  '/terrenos': '/terrenos-en-venta-uruguay',
  '/terrenos-uruguay': '/terrenos-en-venta-uruguay',
  '/chacras-en-venta-uruguay': '/chacras-en-venta',
  '/campos-en-venta-uruguay': '/campos-en-venta',
  // 2026-12-25: 7 visitas en 14 días a un indicador que no existe; la inflación (IPC) se mira en
  // la calculadora.
  '/indicadores/inflacion': '/herramientas/calculadora-inflacion',
  '/indicadores/ipc': '/herramientas/calculadora-inflacion',
  // 2026-12-28: 404 desde Uruguay en 14 días (GA4) y, abajo, el nombre de una palabra de páginas
  // que existen (pasada de rotura del mismo día).
  '/cotizacion/prex': '/casa/prex',
  '/couriers-uruguay/soycourier': '/couriers-uruguay/soy-courier',
  '/couriers-uruguay/puntomio': '/couriers-uruguay/punto-mio',
  '/descuentos': '/descuentos-con-tarjeta-uruguay',
  '/feriados': '/feriados-2027-uruguay',
  '/combustible': '/precio-de-la-nafta-uruguay',
  '/nafta': '/precio-de-la-nafta-uruguay',
  '/precio-nafta': '/precio-de-la-nafta-uruguay',
  '/sueldo': '/herramientas/calculadora-sueldo-liquido',
  '/sueldo-liquido': '/herramientas/calculadora-sueldo-liquido',
  '/inflacion': '/herramientas/calculadora-inflacion',
  '/patente': '/calculadora-de-patente-uruguay',
  '/aguinaldo': '/herramientas/calculadora-aguinaldo',
  '/autos-usados': '/autos-usados-uruguay',
  '/motos': '/motos-usadas-uruguay',
  '/celulares': '/celulares-uruguay',
  '/cedula': '/renovar-cedula-de-identidad-uruguay',
  '/ui': '/indicadores/unidad-indexada',
  // 2026-12-31: 404 con visitas desde Uruguay (GA4, 28 días).
  '/alquiler-turistico-uruguay': '/registro-alquiler-turistico-uruguay',
  '/registro-de-alquiler-turistico-uruguay': '/registro-alquiler-turistico-uruguay',
  '/precios-supermercado-uruguay': '/precios-de-supermercado-uruguay',
  '/calculadora-sueldo-liquido-uruguay': '/herramientas/calculadora-sueldo-liquido',
  '/conviene-pagar-en-cuotas-uruguay': '/conviene-comprar-en-cuotas',
  '/cuanto-me-tienen-que-pagar': '/cuanto-me-tienen-que-pagar-uruguay',
  '/descuentos-en-freddo-con-itau': '/descuentos-con-tarjeta-uruguay/marca/freddo',
  '/jubilaciones-uruguay': '/cuando-me-puedo-jubilar-uruguay',
  '/patrimonio-uruguay': '/guias/impuesto-al-patrimonio-uruguay',
})

const DEPARTMENT_BY_SLUG = new Map(RENTAL_DEPARTMENTS.map(name => [slugifyDepartment(name), name]))

const TECHNICAL = /^\/(?:api|_nuxt|_ipx|__)/

/** El español no lleva prefijo: `/es` y `/es/...` no existen como rutas. */
const SPANISH_PREFIX = /^\/es(?=\/|$)/i

function stripTrailingJunk(path: string): string {
  let out = path
  const markdown = out.search(/\]\(|%5D\(|%5D%28/i)
  if (markdown > 0) out = out.slice(0, markdown)
  for (let changed = true; changed;) {
    changed = false
    for (const junk of TRAILING_JUNK) {
      if (out.length > junk.length + 1 && out.toUpperCase().endsWith(junk.toUpperCase())) {
        out = out.slice(0, -junk.length)
        changed = true
      }
    }
  }
  return out
}

const DISCOUNTS = '/descuentos-con-tarjeta-uruguay'

/** Las páginas de ese directorio que no son un banco. */
const DISCOUNT_PAGES: ReadonlySet<string> = new Set(['cerca-de-mi', 'local', 'marca', 'rubro'])

/** Regla 6: el rubro o el banco que la URL casi nombra, o null. */
function discountsPageGuess(key: string, encoded: string): string | null {
  let segment: string
  try {
    segment = decodeURIComponent(encoded)
  } catch {
    return null
  }
  if (key.startsWith(`${DISCOUNTS}/rubro/`)) {
    const slug = nearCategoryPageSlug(segment)
    return slug ? `${DISCOUNTS}/rubro/${slug}` : null
  }
  const compact = segment.replace(/[^a-z0-9]/g, '')
  const bank = bankPageSlugs().find(
    slug => slug !== segment && slug.includes('-') && slug.replace(/-/g, '') === compact
  )
  if (bank) return `${DISCOUNTS}/${bank}`
  if (DISCOUNT_PAGES.has(segment) || bankPageSlugs().includes(segment)) return null
  const category = categoryPageSlugs().includes(segment) ? segment : nearCategoryPageSlug(segment)
  return category ? `${DISCOUNTS}/rubro/${category}` : null
}

/** La ruta sin tildes en su primer tramo, o null si no tenía. */
function withoutAccents(path: string): string | null {
  const first = path.split('/')[1] ?? ''
  if (!/%c3/i.test(first)) return null
  try {
    const plain = decodeURIComponent(first)
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
    return /^[a-z0-9-]+$/i.test(plain)
      ? `/${plain.toLowerCase()}${path.slice(first.length + 1)}`
      : null
  } catch {
    return null
  }
}

/**
 * Destino del 301 para una ruta cruda (codificada, sin query), o `null` si no hay que redirigir.
 * `query` es la query original con su `?`, o '' — se conserva.
 */
export function guessedUrlRedirect(path: string, query = ''): string | null {
  const target = resolveGuess(path, query)
  // «/es//otro-sitio.com» daría «//otro-sitio.com», que el navegador lee como otro dominio.
  return target && /^\/[/\\]/.test(target) ? null : target
}

function resolveGuess(path: string, query: string): string | null {
  if (!path.startsWith('/') || TECHNICAL.test(path)) return null

  if (SPANISH_PREFIX.test(path)) {
    const unprefixed = path.replace(SPANISH_PREFIX, '') || '/'
    if (TECHNICAL.test(unprefixed)) return null
    return resolveGuess(unprefixed, query) ?? `${unprefixed}${query}`
  }

  const prefixMatch = path.match(LOCALE_PREFIX_RE)
  const prefix = prefixMatch ? prefixMatch[0] : ''
  const rest = path.slice(prefix.length) || '/'
  if (TECHNICAL.test(rest)) return null

  const plain = withoutAccents(rest)
  if (plain) return resolveGuess(`${prefix}${plain}`, query) ?? `${prefix}${plain}${query}`

  const cleaned = stripTrailingJunk(rest)
  const key = cleaned.toLowerCase().replace(/\/+$/, '') || '/'

  let target: string | null = GUESSED_URL_ALIASES[key] ?? null
  let targetQuery = query

  const department = key.match(/^\/alquiler\/([a-z0-9-]+)$/)
  if (!target && department) {
    const name = DEPARTMENT_BY_SLUG.get(department[1])
    if (name) {
      // The department's own page when it has one; a locale prefix has none (Spanish only).
      const page = prefix
        ? undefined
        : landingAt(RENTAL_LANDINGS, `/alquileres-uruguay/${department[1]}`)
      if (page) target = page.path
      else {
        target = '/alquileres-uruguay'
        const params = new URLSearchParams({ department: name }).toString()
        targetQuery = query ? `?${params}&${query.slice(1)}` : `?${params}`
      }
    }
  }

  const marca = key.match(/^\/marca\/([a-z0-9][a-z0-9-]*)$/)
  if (!target && marca) target = `/descuentos-con-tarjeta-uruguay/marca/${marca[1]}`

  const carBudget = key.match(
    /^\/autos-usados-uruguay\/hasta-([1-9]\d{2,6})(?:-(?:usd|u\$s|dolares))?$/
  )
  if (!target && carBudget) {
    const budget = parseCarBudget(carBudget[1])
    if (budget) target = carBudgetPath(budget)
    else {
      target = CARS_PATH
      const params = new URLSearchParams({ priceMax: carBudget[1] }).toString()
      targetQuery = query ? `?${params}&${query.slice(1)}` : `?${params}`
    }
  }

  const discounts = key.match(/^\/descuentos-con-tarjeta-uruguay\/(?:rubro\/)?([^/]+)$/)
  if (!target && discounts) target = discountsPageGuess(key, discounts[1]!)

  if (!target && cleaned !== rest) target = cleaned
  if (!target) return null

  const location = `${prefix}${target}${targetQuery}`
  return location === `${path}${query}` ? null : location
}
