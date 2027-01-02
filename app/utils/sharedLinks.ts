/* eslint-disable no-control-regex -- Public URLs and metadata must reject invisible controls. */
import { CLOSED_PAGES, closedPage } from './closedPages'
import { CLOSED_SCOPE_KEYS } from './closedScope'
import { DYNAMIC_ROUTE_KEYS, EXCLUDED_ROUTES, navRoutes, UNLISTED_ROUTES } from './siteNav'
import { MOST_VIEWED_PAGES } from './mostViewed'
import { searchLandingDirectory } from './searchLandings/core'
import { stripTags } from './stripTags'
import { toolSlugs } from './tools'

export const SHARED_LINK_ORIGIN = 'https://cambio-uruguay.com'
export const SHARED_LINK_MAX_PATH = 4096
export const SHARED_LINK_TITLE_LENGTH = 140
export const SHARED_LINK_DESCRIPTION_LENGTH = 240

export interface SharedLinkResponse {
  id: string
  url: string
  path: string
  title: string
  description: string
}

export function isSharedLinkId(input: unknown): input is string {
  return typeof input === 'string' && /^[\w-]{12}$/.test(input)
}

/** Metadata is text, never HTML. Strip control/bidi characters before truncating. */
export function normalizeShareText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  return stripTags(value)
    .replace(/[<>\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

// Public `noindex` pages that exist to be shared. EXCLUDED_ROUTES keeps them out of the menu and
// the sitemap, but it also lists truly private pages (/cuenta), so it cannot mean "do not share".
const SHAREABLE_EXCLUDED: ReadonlySet<string> = new Set([
  '/autos-usados-uruguay/comparar',
  '/motos-usadas-uruguay/comparar',
  '/monopatines-electricos-uruguay/comparar',
  '/bicicletas-electricas-uruguay/comparar',
  // Public and read by link; out of the index because it is mostly quoted text from Reddit.
  '/oportunidades-reddit',
  // Con pocas visitas para un buscador, pero con su botón de compartir.
  ...MOST_VIEWED_PAGES.filter(page => !page.indexed).map(page => page.path),
])
const staticRoutes = new Set([
  '/',
  ...navRoutes(),
  ...UNLISTED_ROUTES.map(route => route.to),
  ...SHAREABLE_EXCLUDED,
  // The calculators live in the tools catalog, not in siteNav: until 20/12/2026 none of the 20
  // `/herramientas/<x>` pages could be shared (no button, and the end-of-page invitation asked
  // for a link over an empty space).
  ...toolSlugs().map(slug => `/herramientas/${slug}`),
])
const dynamicRoutes = Object.keys(DYNAMIC_ROUTE_KEYS).map(route => {
  const parts = route.split('/').filter(part => part !== 'index')
  return new RegExp(
    '^' +
      parts
        .map(part =>
          part.startsWith('[[')
            ? '(?:/[^/]+)?'
            : part.startsWith('[')
              ? '/[^/]+'
              : '/' + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        )
        .join('') +
      '$'
  )
})
const privateRoutes = [
  ...EXCLUDED_ROUTES.filter(route => !SHAREABLE_EXCLUDED.has(route)),
  '/mi-lista',
]
const keys = (value: string) => new Set(value.trim().split(/\s+/))
// A filter missing here is dropped from the short link without a word: whoever opens it sees another
// search. Until 2026-12-27 that happened to cars' size, sale speed, parts, owners' score and costs, and to
// ten of the rentals'. tests/unit/shareFilterLabels.test.ts compares these lists with each directory's own.
const carFilters = keys(
  'estado q brand model yearMin yearMax kmMax l100Max autonomiaMin priceMin priceMax dice entregaMax fuel transmission body size sale rep repcosto puntaje doors color department seller source priceDrop opportunity noRisk dealerBelow sinceDays costKm cover costMax patenteMax sort page tier category measured'
)
const rentalFilters = keys(
  `availability q department departamento neighborhood neighborhoods type types sinBarrios sinTipos
  sinPortales sinPalabras residencias dias bajo plazo sinMuebles sinNoche source bedrooms bedroomsExact
  bathrooms areaMin areaMax currency priceMin priceMax monthlyMax expensesMax multi pets parking
  furnished garantia guarantees comodidades amenities dice gc withExpenses dueno owner agency servicios sedes
  radio radioKm sort page perPage view`
)
const propertyFilters = keys(
  'q department locality neighborhood zone type source bedrooms bathrooms minPrice maxPrice currency minArea maxArea areaBasis parking furnished amenity dice entregaMax seller agency dueno owner photos recent rent minYield rentDeal presale sort page perPage view keys'
)
const retailFilters = keys(
  'categoria variante condicion fuente vendedor marca precioMin precioMax precio q orden page capacidad carga pulgadas resolucion tipo rasgos autonomia velocidad potencia potenciaMin peso rueda rodado ficha'
)
// La marca va en la ruta (carPartsLocation), así que no es una clave de la query.
const partsFilters = keys(
  'q tipo modelo anio sistema pieza estado lado posicion precioMin precioMax vendedor orden pagina'
)
const careHomeFilters = keys('q departamento lugar estado tiene orden vista pagina')
const businessFilters = keys(
  'q departamento lugar marca servicio opinan abre tiene orden vista pagina'
)
const landFilters = keys(
  'q departamento zona tipo preciomin preciomax entregamax supmin supmax m2min m2max tiene mar frente suelo vende inmobiliaria oportunidades motivo firmes debajo bajo libre seco fotos dias fuente claves orden vista pagina'
)
const containerFilters = keys(
  'q op tipo dormitorios tamano uso estado incluye terreno departamento vende precioMinUsd precioMaxUsd m2Min m2Max orden pagina'
)
// The parameters of utils/tecnologia.ts (TECNOLOGIA_PARAMS): this list travels in every page.
const techFilters = keys(
  'q tipo modelo marca estado precioMin precioMax memoria pantalla cilindrada resolucion hzMin panel curvo chip fuente vendedor departamento conFoto descuento envioGratis dias orden pagina'
)
const warehouseFilters = keys(
  'q tipo departamento zona carga comodidades condicion fuente m2Min m2Max precioMin precioMax usdm2Min usdm2Max alturaMin alturaMax gastosMin gastosMax dias orden pagina'
)
const queryKeys: Record<string, Set<string>> = {
  '/': keys('from to amount dir house canal dep'),
  '/autos-usados-uruguay': carFilters,
  '/autos-0km-uruguay': carFilters,
  '/oportunidades-autos-usados-uruguay': carFilters,
  '/autos-chocados-y-con-deuda-uruguay': carFilters,
  '/autos-usados-uruguay/comparar': keys('autos'),
  '/comparar-autos-electricos-uruguay': keys('modelos importa'),
  '/que-revisar-al-comprar-un-auto-electrico-uruguay': keys('auto'),
  '/motos-usadas-uruguay': keys(
    'marca modelo cilindrada tipo combustible departamento vendedor precioMaxUsd anioDesde anioHasta q precioMinUsd kmMax ccMin ccMax color dias bajo sinRiesgo unicoDueno dice entregaMax fuente sort page'
  ),
  '/motos-usadas-uruguay/comparar': keys('motos'),
  '/computadoras-usadas-uruguay': keys(
    'q tipo marca familia procesador placa grupo gpu dedicada ramMin ssd precioMinUsd precioMaxUsd departamento fuente sinFallas debajo dias marcaEquipo linea cpuAnio ramTipo discoMin pantalla vramMin estado vendedor conDatos monitor oportunidad evidencia servidor luzMax juego juegoNivel orden pagina'
  ),
  '/oportunidades-computadoras-usadas-uruguay': keys(
    'tipo evidencia marcaEquipo precioMaxUsd fuente orden pagina'
  ),
  '/componentes-pc-uruguay': keys(
    'q pieza modelo estado vende zocalo ddr precioMinUsd precioMaxUsd buenas orden pagina'
  ),
  '/armar-pc-uruguay': keys('uso presupuesto modo piezas tengo'),
  '/repuestos-de-autos-uruguay': partsFilters,
  '/cortadoras-de-cesped-uruguay': keys(
    'q tipo motor estado marca precioMinUsd precioMaxUsd corte hpMin recolector autopropulsada mulching arranque giroCero motorMarca fuente vendedor departamento conFoto descuento envioGratis dias orden pagina'
  ),
  '/consolas-uruguay': techFilters,
  '/tablets-uruguay': techFilters,
  '/monitores-uruguay': techFilters,
  '/smartwatches-uruguay': techFilters,
  '/lectores-de-libros-uruguay': techFilters,
  '/proyectores-uruguay': techFilters,
  '/cuatriciclos-uruguay': techFilters,
  '/casas-contenedor-uruguay': containerFilters,
  '/contenedores-uruguay': containerFilters,
  '/depositos-y-galpones-en-alquiler-uruguay': warehouseFilters,
  '/depositos-y-galpones-en-venta-uruguay': warehouseFilters,
  '/desarmaderos-de-autos-uruguay': keys('q departamento tipo orden'),
  '/residenciales-para-adultos-mayores-uruguay': careHomeFilters,
  '/alquileres-uruguay': rentalFilters,
  '/venta-viviendas-uruguay': propertyFilters,
  '/oportunidades-compra-para-alquilar-uruguay': propertyFilters,
  '/terrenos-en-venta-uruguay': landFilters,
  '/oportunidades-terrenos-uruguay': landFilters,
  '/oportunidades-inmobiliarias-uruguay': keys(
    'availability operation department neighborhood type bedrooms maxPrice confidence evidence signal sort page perPage mode band basis agency dueno owner'
  ),
  '/analisis-alquileres-uruguay': keys('department neighborhood type bedrooms currency'),
  '/comparar': keys('moneda casas tipo rango'),
  '/avanzado': keys(
    'currency currency_with amount wantTo location date notInterBank notConditional exchangeHouses'
  ),
  '/buscar': keys('q'),
  '/oportunidades-reddit': keys('q sub family state sort fresh'),
  '/sucursales': keys('location search'),
  '/mapa': keys('cash'),
  '/pizarra': keys('c'),
  '/newsletter/archivo': keys('p'),
  '/cuanto-vale-mi-auto-uruguay': keys('marca modelo anio km version precio combustible'),
  '/cuanto-vale-mi-propiedad-uruguay': keys(
    'operation department zone type bedrooms bathrooms area garage furnished new asking currency'
  ),
  '/cuanto-vale-mi-moto-uruguay': keys('marca modelo electrica cc anio km precio'),
  '/que-auto-comprar-uruguay': keys(
    'presupuesto uso km personas caja combustible carroceria prioridad gastoMes'
  ),
  // Los filtros, las tarjetas y la zona del mapa (redondeada, nunca la de «Cerca mío»).
  '/descuentos-con-tarjeta-uruguay': keys('banco categoria tipo q hoy nota orden tarjetas zona'),
  '/monopatines-electricos-uruguay': retailFilters,
  '/bicicletas-electricas-uruguay': retailFilters,
  '/monopatines-electricos-uruguay/comparar': keys('m'),
  '/bicicletas-electricas-uruguay/comparar': keys('m'),
  '/herramientas/calculadora-impuestos-importacion': keys('tipo'),
  '/celulares-uruguay': keys('q estado marca modelo memoria precioMin precioMax orden'),
  '/sillas-escritorio-uruguay/precios': keys('q marca categoria condicion precioMax rating orden'),
  '/apps-hechas-en-uruguay': keys('q tema plataforma precio orden pagina'),
  '/juegos-hechos-en-uruguay': keys('q tema plataforma precio estado orden pagina'),
  '/apps-utiles-uruguay': keys('categoria tipo plataforma depto orden q'),
  '/precios-de-supermercado-uruguay': keys('q rubro orden dir muestra depto'),
  '/paneles-solares-uruguay': keys('q departamento para hace tipo precios financiacion orden'),
  '/paneles-solares-uruguay/equipos': keys(
    'q tipo sistema marca vende precioMinUsd precioMaxUsd orden pagina'
  ),
  '/fletes-mudanzas-uruguay': keys('servicio departamento q precios camion local orden'),
  '/inmobiliarias-uruguay': keys('q department operation page perPage'),
  '/mercado-it-uruguay': keys('q s k t ia ev desde hasta orden p'),
  '/casas-de-cambio': keys('orden tipo dep'),
  '/evolucion-precio-autos-usados-uruguay': keys('moneda zona tipo dormitorios modelo anio'),
  '/evolucion-precio-alquileres-uruguay': keys('moneda zona tipo dormitorios modelo anio'),
  '/evolucion-precio-viviendas-uruguay': keys('moneda zona tipo dormitorios modelo anio'),
  '/conviene-auto-moto-o-omnibus-uruguay': keys('km d v h f n t p ph c dep rob llu'),
}

const rentalSearches = new Set(['/alquileres-uruguay', closedPage('alquileres').path])

function allowedQueryKeys(path: string): Set<string> | undefined {
  // Lo que ya no se ofrece: los filtros de su directorio más los propios (utils/closedScope.ts). En
  // repuestos la marca, que en el directorio va en la ruta, acá viaja en la query.
  const closed = CLOSED_PAGES.find(page => page.path === path)
  if (closed)
    return new Set([...(allowedQueryKeys(closed.live) ?? []), ...CLOSED_SCOPE_KEYS, 'marca'])
  if (
    path === '/equipar-casa-uruguay/productos' ||
    path.startsWith('/equipar-casa-uruguay/productos/')
  )
    return retailFilters
  if (path.startsWith('/repuestos-de-autos-uruguay/')) return partsFilters
  if (path.startsWith('/componentes-pc-uruguay/')) return keys('q marca estado zocalo ddr orden')
  if (path.startsWith('/residenciales-para-adultos-mayores-uruguay/')) return careHomeFilters
  if (path.startsWith('/negocios-uruguay/')) return businessFilters
  if (path.startsWith('/services-oficiales-de-autos-uruguay/')) return keys('departamento')
  if (path === '/historico' || path.startsWith('/historico/'))
    return keys('currency type period origin')
  if (path.startsWith('/precio/')) return keys('depto local viejos ofertas orden dir')
  if (path.startsWith('/casas-de-cambio/')) return keys('orden tipo dep')
  if (path.startsWith('/autos-usados-uruguay/precios/'))
    return keys('moneda zona tipo dormitorios modelo anio')
  return queryKeys[searchLandingDirectory(path)]
}

/**
 * Public routes only, with explicit per-page public filters. Credentials, personal location,
 * unknown parameters and fragments never enter durable links. No URL is fetched here.
 */
export function normalizeSharePath(input: unknown): string | null {
  if (typeof input !== 'string' || !input || input.length > SHARED_LINK_MAX_PATH) return null
  if (/[\\\u0000-\u001F\u007F]/.test(input)) return null
  const rawPath = input.split(/[?#]/)[0]!
  // Reject ambiguous paths before URL() resolves dot segments or encoded separators.
  if (/%(?:2f|5c|25|00)/i.test(rawPath) || /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(rawPath))
    return null
  if (!input.startsWith('/') && !input.startsWith(`${SHARED_LINK_ORIGIN}/`)) return null
  if (input.startsWith('//')) return null
  let url: URL
  try {
    url = new URL(input, SHARED_LINK_ORIGIN)
    if (url.origin !== SHARED_LINK_ORIGIN || url.username || url.password) return null
    decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  const pathname = url.pathname.replace(/\/+$/, '') || '/'
  if (/\/\//.test(pathname)) return null
  const path = pathname.replace(/^\/(?:en|pt|es)(?=\/|$)/, '') || '/'
  if (path === '/s' || path.startsWith('/s/'))
    return isSharedLinkId(path.slice(3)) ? pathname : null
  // Only at the root: `/emprendimientos-de-instagram-uruguay/cuenta/<handle>` is a public page
  // about a business, not an account; anything else unknown is refused by the route lists below.
  if (/^\/(?:api|admin|auth|account|login|logout|cuenta|_nuxt|_ipx)(?:\/|$)/i.test(path))
    return null
  if (privateRoutes.some(route => path === route || path.startsWith(`${route}/`))) return null
  if (!staticRoutes.has(path) && !dynamicRoutes.some(pattern => pattern.test(path))) return null

  const allowed = allowedQueryKeys(path)
  const params = new URLSearchParams()
  if ([...url.searchParams].length > 64) return null
  for (const [key, value] of url.searchParams) {
    if (!allowed?.has(key)) continue
    if (value.length > 1024 || /[\u0000-\u001F\u007F]/.test(value)) return null
    // Repeated values may mean multiple selected filters; keep their order, just sort keys.
    if (value) params.append(key, value)
  }
  // A distance sort without its intentionally private origin would describe a different search.
  if (rentalSearches.has(path) && params.get('sort') === 'distancia') params.delete('sort')
  params.sort()
  const query = params.toString()
  const result = pathname + (query ? `?${query}` : '')
  return result.length <= SHARED_LINK_MAX_PATH ? result : null
}

export function isShareablePath(input: unknown): boolean {
  return normalizeSharePath(input) !== null
}
