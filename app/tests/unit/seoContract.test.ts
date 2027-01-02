// The SEO contract for programmatic page families.
//
// Adding a thousand URLs is only worth anything if each one can actually be
// indexed, so the requirements stop being a checklist somebody remembers and
// become a test: every page in a programmatic family must declare its title and
// description, point at a canonical URL, ship structured data, and be emitted by
// the sitemap route under a path the router can actually resolve.
//
// Two layers:
//
//  1. A HARD contract for the families listed in `PROGRAMMATIC_PAGES`. These are
//     the high-volume ones; a gap here is multiplied by hundreds of URLs.
//  2. A RATCHET for everything else. The site predates this contract and 19
//     pages still have no `useSeoMeta`; failing on those would just mean
//     deleting the test. Instead the counts may only ever go DOWN — a new page
//     that skips its meta turns CI red, and fixing a legacy one tightens the
//     bound for good.

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse as parseSfc } from '@vue/compiler-sfc'
import { baseParse, NodeTypes, type ElementNode, type TemplateChildNode } from '@vue/compiler-dom'

import { DYNAMIC_ROUTE_KEYS } from '../../utils/siteNav'
import { usesPageKit } from './helpers/pageKit'

const PAGES_DIR = join(__dirname, '..', '..', 'pages')
const SITEMAP = readFileSync(
  join(__dirname, '..', '..', 'server', 'api', '__sitemap__', 'urls.get.ts'),
  'utf8'
)

function pageFiles(dir: string = PAGES_DIR): string[] {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return pageFiles(full)
    if (!name.endsWith('.vue')) return []
    return [relative(PAGES_DIR, full).split(sep).join('/')]
  })
}

const files = pageFiles()
const read = (file: string) => readFileSync(join(PAGES_DIR, file), 'utf8')

/**
 * The programmatic families, with the sitemap fragment that must emit them.
 *
 * `sitemapMarker` is deliberately the literal path template rather than the name
 * of a helper: what must be true is that the sitemap builds THIS url shape, and
 * a marker that tracked a function name would still pass if the template drifted.
 */
const PROGRAMMATIC_PAGES: Array<{ file: string; sitemapMarker: string }> = [
  { file: 'sucursal/index.vue', sitemapMarker: '/sucursal' },
  { file: 'sucursal/[slug].vue', sitemapMarker: '`/sucursal/${branch.slug}`' },
  { file: 'casa/[origin]/[intent].vue', sitemapMarker: '`/casa/${origin}/${intent}`' },
  { file: 'comparativas/index.vue', sitemapMarker: '/comparativas' },
  { file: 'comparativas/[familia]/index.vue', sitemapMarker: '`/comparativas/${slug}`' },
  { file: 'comparativas/[familia]/[par].vue', sitemapMarker: 'comparativaPaths()' },
  // One page per catalogue entity, each next to the index that lists them all.
  { file: 'couriers-uruguay/index.vue', sitemapMarker: '/couriers-uruguay' },
  { file: 'couriers-uruguay/[courier].vue', sitemapMarker: '`/couriers-uruguay/${slug}`' },
  { file: 'tarjetas-de-credito-uruguay/index.vue', sitemapMarker: '/tarjetas-de-credito-uruguay' },
  {
    file: 'tarjetas-de-credito-uruguay/[programa].vue',
    sitemapMarker: '`/tarjetas-de-credito-uruguay/${slug}`',
  },
  { file: 'tarjetas-de-debito-uruguay/index.vue', sitemapMarker: '/tarjetas-de-debito-uruguay' },
  {
    file: 'tarjetas-de-debito-uruguay/[tarjeta].vue',
    sitemapMarker: '`/tarjetas-de-debito-uruguay/${slug}`',
  },
  {
    file: 'mejores-garantias-de-alquiler-uruguay/index.vue',
    sitemapMarker: '/mejores-garantias-de-alquiler-uruguay',
  },
  {
    file: 'mejores-garantias-de-alquiler-uruguay/[garantia].vue',
    sitemapMarker: '`/mejores-garantias-de-alquiler-uruguay/${slug}`',
  },
  // «Cómo sacar la tarjeta X»: una guía por ficha de tarjeta, y su índice.
  { file: 'como-sacar-tarjeta/index.vue', sitemapMarker: '/como-sacar-tarjeta' },
  {
    file: 'como-sacar-tarjeta/[tarjeta].vue',
    sitemapMarker: '`/como-sacar-tarjeta/${slug}`',
  },
  // One page per money app, off the map in utils/moneyAppPageSlugs.ts.
  { file: 'apps-economia-uruguay/index.vue', sitemapMarker: '/apps-economia-uruguay' },
  {
    file: 'apps-economia-uruguay/[app].vue',
    sitemapMarker: '`/apps-economia-uruguay/${slug}`',
  },
  // Una página por categoría del hub de equipar una casa: medianas, historia, modelos y FAQ.
  { file: 'equipar-casa-uruguay/index.vue', sitemapMarker: '/equipar-casa-uruguay' },
  {
    file: 'equipar-casa-uruguay/[categoria].vue',
    sitemapMarker: '`/equipar-casa-uruguay/${slug}`',
  },
  // Una página por tienda de /tiendas-online-uruguay: el índice es una URL fija (sin datos), la
  // ficha depende de que el backend haya escrito un perfil (Task 9).
  { file: 'tiendas-online-uruguay/index.vue', sitemapMarker: '/tiendas-online-uruguay' },
  {
    file: 'tiendas-online-uruguay/[tienda].vue',
    sitemapMarker: '`/tiendas-online-uruguay/${slug}`',
  },
  // El directorio de celulares y la ficha por modelo (marca+familia+almacenamiento).
  { file: 'celulares-uruguay/index.vue', sitemapMarker: '/celulares-uruguay' },
  {
    file: 'celulares-uruguay/[modelo].vue',
    sitemapMarker: '`/celulares-uruguay/${slug}`',
  },
  // Una página por institución del tarifario IAMC del MSP. Su hub es /tickets-mutualistas-uruguay,
  // que es trilingüe y por eso no entra a este contrato (su marcador de sitemap no es una ruta
  // literal); la ficha es sólo-español como las de courier, así que sí.
  {
    file: 'mutualista/[institucion].vue',
    sitemapMarker: '`/mutualista/${slug}`',
  },
  // Una ficha por departamento de la contribución inmobiliaria; su hub es la página nacional
  // (`contribucion-inmobiliaria-uruguay/index.vue`). Sólo-español como las de mutualista.
  {
    file: 'contribucion-inmobiliaria-uruguay/[departamento].vue',
    sitemapMarker: '`/contribucion-inmobiliaria-uruguay/${slug}`',
  },
]

describe('the programmatic families exist on disk', () => {
  it('finds every page the contract covers', () => {
    for (const page of PROGRAMMATIC_PAGES) expect(files).toContain(page.file)
  })
})

/** A page framed by the kit writes none of this: `contentPages.test.ts` checks its real values. */
const HAND_WRITTEN_SEO = PROGRAMMATIC_PAGES.map(page => page.file).filter(
  file => !usesPageKit(read(file)) || /useSeoMeta\s*\(/.test(read(file))
)

describe('every programmatic page declares its own SEO', () => {
  it.each(HAND_WRITTEN_SEO)('%s sets title and description', file => {
    const source = read(file)
    expect(source).toMatch(/useSeoMeta\s*\(/)
    // Both are required: a page with a title and no description hands Google a
    // snippet scraped from whatever markup came first. `[,:]` because a page
    // with `const description = ...` passes it as an object shorthand.
    expect(source).toMatch(/\btitle[,:]/)
    expect(source).toMatch(/\bdescription[,:]/)
    expect(source).toMatch(/ogTitle:/)
    expect(source).toMatch(/ogDescription:/)
  })

  it.each(HAND_WRITTEN_SEO)('%s declares a canonical URL', file => {
    const source = read(file)
    expect(source).toMatch(/rel:\s*'canonical'/)
    // Absolute, on our own host — a relative canonical is ignored by Google.
    expect(source).toMatch(/https:\/\/cambio-uruguay\.com/)
  })

  it.each(HAND_WRITTEN_SEO)('%s ships structured data', file => {
    const source = read(file)
    expect(source).toContain('application/ld+json')
    expect(source).toContain('https://schema.org')
    // Every one of these pages sits at least two levels deep, so the crawler
    // needs the trail to know where it belongs.
    expect(source).toContain('BreadcrumbList')
  })

  it.each(PROGRAMMATIC_PAGES.map(page => page.file))('%s renders a single H1', file => {
    const template = read(file).split('<script setup')[0] ?? ''
    // A component that always renders the page's one h1 counts as one (H1_COMPONENTS, below).
    const h1s =
      template.match(new RegExp(`<(?:h1|${Object.keys(H1_COMPONENTS).join('|')})[\\s>]`, 'g')) ?? []
    expect(h1s).toHaveLength(1)
  })

  it.each(PROGRAMMATIC_PAGES.map(page => page.file))('%s is never noindexed', file => {
    const source = read(file)
    expect(source).not.toMatch(/noindex/i)
    expect(source).not.toMatch(/robots:\s*['"]none/i)
  })

  it.each(PROGRAMMATIC_PAGES)('$file is emitted by the sitemap route', ({ sitemapMarker }) => {
    expect(SITEMAP).toContain(sitemapMarker)
  })
})

describe('the dynamic families the sitemap submits are routable', () => {
  // The failure this prevents: submitting `/casa/x/euro` while the page file
  // that resolves it was renamed or deleted, so every URL in the sitemap 404s.
  it('has a page file behind every declared dynamic route key', () => {
    const keys = new Set(files.filter(file => file.includes('[')).map(f => f.replace(/\.vue$/, '')))
    for (const key of Object.keys(DYNAMIC_ROUTE_KEYS)) expect(keys.has(key)).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// The ratchet
// ---------------------------------------------------------------------------

/**
 * Opting out of indexing is always a deliberate act, and every one of these has
 * a reason: the PWA fallback and the embeddable widget are not content, the
 * account area is private, the ops dashboard is not for readers, a search result
 * page with a query is infinite and thin, and page 2+ of the newsletter archive
 * would compete with page 1. Anything ELSE carrying `noindex` has silently
 * removed itself from search — which is the accident the last test catches.
 */
const NOINDEXED = [
  // Páginas por barrio: se indexan sólo con muestra suficiente; el resto se sale.
  'alquiler/[departamento]/[barrio].vue',
  // Public property dossiers: only the reviewed, currently valid pilot is indexable.
  'alquileres/[key].vue',
  // Index the market analysis itself; user-selected filter combinations opt out.
  'analisis-alquileres-uruguay.vue',
  // El análisis de computadoras: noindex sólo mientras el job no publicó el primero.
  'analisis-computadoras-uruguay.vue',
  // Apps hechas en Uruguay (1/12/2026, datos en la base): el índice se sale cuando la base no
  // contesta en frío (lista vacía) y en sus vistas filtradas o paginadas; una ficha, cuando la web del proyecto no responde hace más de
  // 14 días (aviso + fuera del sitemap). En condiciones normales las dos se indexan.
  'apps-hechas-en-uruguay/[slug].vue',
  'apps-hechas-en-uruguay/index.vue',
  // El armador de PC: el armado de entrada se indexa; cada presupuesto o pieza cambiada, no.
  'armar-pc-uruguay.vue',
  // Los 0 km: la URL limpia se indexa; cada combinación de filtros, y la espera de la primera lectura, no.
  'autos-0km-uruguay.vue',
  // Se indexa la lista de autos con riesgo declarado; las combinaciones de filtros se salen.
  'autos-chocados-y-con-deuda-uruguay.vue',
  // Autos usados: the directory and the model pages index at their own URL; filter combinations,
  // thin models and single adverts (they expire within weeks) opt out.
  'autos-usados-uruguay/[key].vue',
  // El comparador de AVISOS: hasta tres que elige el lector, siempre noindex. El hub indexable de
  // "comparar autos usados" es el de modelos (comparar-autos-usados-uruguay.vue).
  'autos-usados-uruguay/comparar.vue',
  // Por presupuesto: se indexa con modelos suficientes en el tramo; si no, noindex.
  'autos-usados-uruguay/hasta-[monto]-dolares.vue',
  'autos-usados-uruguay/index.vue',
  // Una marca con un solo modelo o un puñado de avisos no se indexa.
  'autos-usados-uruguay/marcas/[marca].vue',
  'autos-usados-uruguay/precios/[slug].vue',
  // La portada de modelos: noindex sólo si la lista no se pudo leer.
  'autos-usados-uruguay/precios/index.vue',
  // Las preguntas de compra: se indexan con avisos suficientes; la portada, cuando ya hay alguna.
  'autos-usados-uruguay/preguntas/[slug].vue',
  'autos-usados-uruguay/preguntas/index.vue',
  // Los avisos vendidos y retirados: la URL limpia se indexa; filtros y páginas, no.
  'avisos-vendidos-uruguay.vue',
  // Las dos páginas de movilidad eléctrica llevan su directorio de avisos ADENTRO (2026-09-22):
  // la URL limpia se indexa y cada combinación de filtros se sale, igual que equipar y autos. Desde
  // el 4/11/2026 bicicletas tiene, como monopatines, una página por modelo (se indexa con dos
  // vendedores y ficha) y un comparador, que es una combinación elegida por el lector: noindex.
  'bicicletas-electricas-uruguay/[modelo].vue',
  'bicicletas-electricas-uruguay/comparar.vue',
  'bicicletas-electricas-uruguay/index.vue',
  // El formulario del «Botón de arrepentimiento»: es sólo para compras hechas en este sitio.
  'boton-de-arrepentimiento.vue',
  'buscar.vue',
  // Casas contenedor y contenedores: la URL limpia se indexa y cada combinación de filtros se sale.
  'casas-contenedor-uruguay.vue',
  // El comparador de modelos se indexa en su URL; cada combinación de modelos se sale, como el asesor.
  'comparar-autos-usados-uruguay.vue',
  // Componentes de PC: la URL limpia se indexa; filtros y páginas, no.
  // Sus piezas (sin filtros) y cada modelo con avisos suficientes.
  'componentes-pc-uruguay/[pieza]/[modelo].vue',
  'componentes-pc-uruguay/[pieza]/index.vue',
  'componentes-pc-uruguay/index.vue',
  // La ficha de cada computadora usada es siempre noindex: vence en días.
  'computadoras-usadas-uruguay/aviso/[slug].vue',
  // Panel privado de contactos comerciales (requireAdmin).
  'contactos-comerciales.vue',
  'contenedores-uruguay.vue',
  // Cortadoras de césped y tractores: la URL limpia se indexa y cada combinación de filtros se
  // sale, como computadoras (4/12/2026).
  'cortadoras-de-cesped-uruguay/index.vue',
  // El tasador se indexa en su URL; cada combinación de marca, modelo y año se sale.
  'cuanto-vale-mi-auto-uruguay.vue',
  // Lo mismo el de motos: la URL limpia se indexa y cada moto tasada se sale.
  'cuanto-vale-mi-moto-uruguay.vue',
  'cuanto-vale-mi-propiedad-uruguay.vue',
  // El permiso para una aplicación: cada pedido trae los datos en la dirección (docs/api/OAUTH.md).
  'cuenta/autorizar.vue',
  'cuenta/index.vue',
  // El aporte sin anuncios: plumbing de la cuenta, como el panel (docs/app/SIN_PUBLICIDAD.md).
  'cuenta/sin-publicidad.vue',
  'depositos-y-galpones-en-alquiler-uruguay.vue',
  'depositos-y-galpones-en-venta-uruguay.vue',
  // La herramienta "¿tengo descuento acá?": la respuesta depende de la ubicación de quien la abre.
  'descuentos-con-tarjeta-uruguay/cerca-de-mi.vue',
  // La página de cada LOCAL del catálogo de descuentos (~4.900): casi igual a la de su marca, así
  // que `noindex, follow` salvo que tenga contenido propio (marca con ficha aceptada y dirección,
  // `locationPageIndexable` en utils/bankosSeo.ts, la misma regla que usa el sitemap).
  'descuentos-con-tarjeta-uruguay/local/[local].vue',
  // La lista del lector vive en su navegador: nada que indexar. Los dos directorios de avisos de
  // equipar se indexan en su URL limpia; cada combinación de filtros se sale, como autos.
  // Dónde falta cada rubro se indexa en su URL; con un rubro o una zona elegidos se sale.
  'donde-abrir-un-negocio-uruguay.vue',
  // Lo mismo los locales para poner comida: cada búsqueda y cada filtro se salen.
  'donde-abrir-un-restaurante-uruguay.vue',
  // El asesor de vivienda se indexa en su URL; cada combinación de respuestas se sale.
  'donde-vivir-uruguay.vue',
  // Emprendimientos de Instagram: la portada y cada rubro con 5 cuentas o más se indexan en su URL
  // limpia; una búsqueda, un filtro o la página 2 se salen. La ficha de cada cuenta es siempre
  // `noindex, follow`: la búsqueda por el nombre la gana el propio Instagram.
  'emprendimientos-de-instagram-uruguay/[rubro].vue',
  'emprendimientos-de-instagram-uruguay/cuenta/[handle].vue',
  'emprendimientos-de-instagram-uruguay/index.vue',
  'equipar-casa-uruguay/mi-lista.vue',
  // Un producto y su marca: se indexa con avisos suficientes; filtros y páginas retiradas, no.
  'equipar-casa-uruguay/productos/[categoria]/[marca].vue',
  'equipar-casa-uruguay/productos/[categoria]/index.vue',
  'equipar-casa-uruguay/productos/index.vue',
  // The Search Console dashboard: private, gated server-side, and noindexed so a stray link can
  // never put the site's own keyword list into the index.
  'estadisticas-de-busqueda.vue',
  // El tablero privado de uso (currency-usage-insights): tráfico por página, requireAdmin.
  'estadisticas-de-uso.vue',
  // El ranking privado de páginas por visita: mismo trato que el tablero de Search Console.
  'estadisticas-por-pagina.vue',
  'estado.vue',
  // Las guías se indexan en su URL; una guía CONSOLIDADA se sale (`Guide.consolidatedInto`), porque
  // su canónica es la página raíz que se quedó con la misma intención — el par que
  // `slugCollision.test.ts` documenta. Que esta página siga declarando canónica, robots y
  // estructurados desde el campo y no a mano lo mide `guideConsolidation.test.ts`, que es lo que
  // cubre el hueco de sacarla de `OWES_OWN_SEO`.
  'guias/[slug].vue',
  'guias/index.vue',
  // Agency pages exclude empty/error states, thin profiles and filtered directory copies.
  'inmobiliarias-uruguay/[key].vue',
  'inmobiliarias-uruguay/index.vue',
  // Los juegos de la misma colección que apps-hechas: se indexa la lista entera, no sus filtros.
  'juegos-hechos-en-uruguay.vue',
  // Lo más visto: noindex sólo mientras el job no dejó su primer ranking.
  'lo-mas-visto-uruguay.vue',
  // Monopatines por modelo (4/11/2026): se indexa con dos vendedores y ficha; un modelo flaco
  // se sale. El comparador es una combinación de modelos elegida por el lector: siempre noindex.
  'monopatines-electricos-uruguay/[modelo].vue',
  'monopatines-electricos-uruguay/comparar.vue',
  'monopatines-electricos-uruguay/index.vue',
  // Motos usadas: el directorio y la ficha por modelo se indexan en su URL limpia; una
  // combinación de filtros y un modelo sin grupo se salen, igual que autos usados.
  'motos-usadas-uruguay/[key].vue',
  // La ficha de cada aviso de moto (vence en semanas) y el comparador de avisos: siempre noindex,
  // como sus pares de autos (23/11/2026).
  'motos-usadas-uruguay/aviso/[key].vue',
  'motos-usadas-uruguay/comparar.vue',
  'motos-usadas-uruguay/index.vue',
  // Negocios (27/12/2026): se indexan el rubro y la zona con varios negocios, no una búsqueda con filtros;
  // la ficha, sólo si dice algo que Google Maps no diga ya.
  'negocios-uruguay/[rubro]/[zona].vue',
  'negocios-uruguay/[rubro]/index.vue',
  'negocios-uruguay/[rubro]/local/[slug].vue',
  'newsletter/archivo.vue',
  'offline.vue',
  // La encuesta de alquileres (se llega desde los correos) y su panel privado de respuestas.
  'opinion-alquileres.vue',
  // La opinión detallada del sitio: se llega por un enlace compartido, noindex.
  'opinion-detallada.vue',
  'opiniones-alquileres.vue',
  // Index the used-car opportunity list itself; filter combinations opt out.
  'oportunidades-autos-usados-uruguay.vue',
  // Las oportunidades de computadoras usadas: la lista entera se indexa; cada filtro y la página
  // 2 se salen, como las de autos (24/11/2026).
  'oportunidades-computadoras-usadas-uruguay.vue',
  // Index the opportunity directory itself; query combinations opt out like rental filters.
  'oportunidades-inmobiliarias-uruguay.vue',
  // Los hilos de Reddit para contestar: pública por enlace y noindex (casi todo es texto de Reddit).
  'oportunidades-reddit.vue',
  // Las páginas de cada tema por atención (9/12/2026): se indexan en su URL limpia; una búsqueda,
  // un filtro o el orden A–Z se salen, como /guias.
  'paginas/[tema].vue',
  'paginas/index.vue',
  // El panel se indexa en su URL limpia; con filtros es la vista de una cuenta, y un informe es de un solo aviso.
  'panel-inmobiliario/index.vue',
  'panel-inmobiliario/informe/[id].vue',
  // Equipos solares: la URL limpia se indexa; filtros, páginas y la espera del primer relevamiento no.
  'paneles-solares-uruguay/equipos.vue',
  // La ficha por articulo del SIPC es INDEXABLE cuando la muestra alcanza; opta
  // por salir solo cuando menos de 30 locales del pais declaran ese articulo,
  // porque ahi la pagina no puede prometer la comparacion que promete su titulo.
  'precio/[slug].vue',
  // El asesor de compra se indexa en su URL; cada combinación de respuestas se sale, como el tasador.
  'que-auto-comprar-uruguay.vue',
  // El ranking de autores de r/CharruaDevs nombra personas: se llega desde el termometro y no entra
  // al indice. La pagina que SI se indexa es /mercado-it-uruguay, con los mismos datos sin nombres.
  'ranking-usuarios-charruadevs.vue',
  // Repuestos (21/12/2026): el directorio y cada marca se indexan; una búsqueda con filtros, no.
  'repuestos-de-autos-uruguay/[marca].vue',
  'repuestos-de-autos-uruguay/index.vue',
  // Residenciales (26/12/2026): el país y cada zona se indexan; una búsqueda con filtros, no.
  'residenciales-para-adultos-mayores-uruguay/[zona].vue',
  'residenciales-para-adultos-mayores-uruguay/index.vue',
  'residenciales-para-adultos-mayores-uruguay/residencial/[slug].vue',
  // Los enlaces guardados de Compartir: selecciones del lector, nunca contenido propio.
  's/[id].vue',
  // Services oficiales (1/1/2027): cada marca con talleres se indexa; una marca sin página contesta 404.
  'services-oficiales-de-autos-uruguay/[marca].vue',
  // La página de un local del SIPC: indexable con 30 precios vigentes o más, como su entrada del
  // sitemap; con menos existe (la abre la tabla del hub) pero no promete una comparación.
  'supermercado/[slug].vue',
  // La ficha de cada terreno: noindex por ahora y fuera del sitemap.
  'terrenos-en-venta-uruguay/[key].vue',
  // Sale dossiers use the same reviewed, fresh pilot gate as their sitemap entries.
  'venta-viviendas-uruguay/[key].vue',
  // Los TikTok de Uruguay: la lista limpia se indexa; filtros y páginas, no.
  'videos-de-tiktok-uruguay.vue',
  // Las semanas de videos: fuera del índice sólo mientras no haya ninguna.
  'videos/semana/index.vue',
  // Las formas de vivir con el salario mínimo se indexan en su URL; cada combinación de decisiones
  // y departamento se sale, como el asesor de vivienda.
  'vivir-con-el-salario-minimo-uruguay.vue',
  'widget.vue',
]

/**
 * The two shells that declare the whole SEO set on their children's behalf:
 * `ToolShell` (every `herramientas/calculadora-*`, driven by `utils/tools.ts`)
 * and `CasasComparativa` (both `casas-de-cambio/*`). A page that mounts one of
 * them has its title, canonical and JSON-LD emitted by the shell, so grepping
 * the page file finds nothing — and that nothing means nothing.
 */
const SEO_SHELL_COMPONENTS = {
  ToolShell: 'ToolShell.vue',
  CasasComparativa: 'CasasComparativa.vue',
  // The routing wrapper mounts either this directory or the independently checked dossier.
  PropertySalesDirectory: 'property-sales/Directory.vue',
  LandDirectory: 'land/Directory.vue',
  RentalsDirectory: 'rentals/Directory.vue',
  ComputadorasDirectory: 'computadoras/Directory.vue',
  // Consolas, tablets, monitores, relojes, lectores y proyectores, y sus páginas de búsqueda.
  TecnologiaPage: 'tecnologia/Page.vue',
  // Lo que ya no se ofrece de cada directorio: el marco escribe el SEO de las diez páginas.
  ClosedPage: 'closed/Page.vue',
  // Lo más visto de cada directorio: una línea por página (utils/mostViewed.ts).
  MostViewedPage: 'mostViewed/Page.vue',
  // Una nota de /actualidad: el marco es `ContentPage`, con el objeto que arma `notaPage`.
  ActualidadNotaArticle: 'actualidad/NotaArticle.vue',
}
/**
 * Los constructores de JSON-LD: una página puede armar su `@graph` en un helper de `utils/`.
 *
 * Es el MISMO agujero que `SEO_SHELL_COMPONENTS` tapa para el title y el canonical, un nivel más
 * abajo. El contador de migas es un grep del archivo de la página, así que
 * `buildVideoPageSchema(...)` —que emite el `BreadcrumbList` como primer nodo del grafo desde la
 * primera versión— le resulta invisible, y las dos páginas de videos figuraban como deuda teniendo
 * el rastro puesto. Eso no es un falso positivo inofensivo: es exactamente la holgura que el
 * comentario de `LEGACY_BUDGET` describe para el canonical en 23 sobre una deuda real de 0, un
 * presupuesto de 10 parado sobre una deuda de 8 que se come dos páginas nuevas sin migas y sigue
 * en verde.
 */
const SCHEMA_BUILDERS: Record<string, string> = {
  buildVideoPageSchema: 'videoSchema.ts',
  // Las páginas de marca y de local de /descuentos-con-tarjeta-uruguay: migas como primer nodo.
  brandPageJsonLd: 'bankosSeo.ts',
  locationPageJsonLd: 'bankosSeo.ts',
  // La familia de alquileres: el mismo rastro visible y en JSON-LD (auditoría del 2026-12-04).
  rentalCrumbsSchema: 'rentalFamily.ts',
}
const BUILDER_FILES = Object.values(SCHEMA_BUILDERS).map(file =>
  join(__dirname, '..', '..', 'utils', file)
)
/** True when the page hands its structured data to one of those builders. */
const buildsSchema = (source: string) =>
  Object.keys(SCHEMA_BUILDERS).some(name => new RegExp(`\\b${name}\\s*\\(`).test(source))

const SEO_SHELLS = Object.keys(SEO_SHELL_COMPONENTS)
const SHELL_FILES = Object.values(SEO_SHELL_COMPONENTS).map(file =>
  join(__dirname, '..', '..', 'components', file)
)
const delegates = (source: string) =>
  SEO_SHELLS.some(name => new RegExp(`<${name}[\\s/>]`).test(source))

/**
 * The pages that owe their own SEO: not deliberately noindexed, not delegating.
 * The budget is how many of those are still missing each signal, and it may only
 * ever go DOWN.
 *
 * It is at ZERO on all three, which is the point — this stopped being a ratchet
 * counting down legacy debt and became a hard contract. Until now the counts were
 * grep over EVERY page file, so the nineteen shell children and the seven
 * deliberate `noindex` pages were counted as offenders and `canonical` sat at 23
 * with nothing underneath it left to fix. Slack in a ratchet is not harmless
 * headroom: a bound of 23 standing over a real debt of 0 would absorb three new
 * pages shipping with no canonical at all and stay green, which is the single
 * accident the whole file exists to catch.
 *
 * If you are here because CI failed, you added a page without its SEO
 * declarations. Fix the page; there is no number left to raise.
 */
const OWES_OWN_SEO = files.filter(file => !NOINDEXED.includes(file) && !delegates(read(file)))

const LEGACY_BUDGET = { seoMeta: 0, canonical: 0, structuredData: 0 }

/**
 * Las páginas que emiten JSON-LD pero NO un `BreadcrumbList`.
 *
 * Es la deuda que quedaba debajo de `structuredData`, y por eso no la veía: ese contador se
 * conforma con que exista un `application/ld+json`, así que una página con su `FAQPage` o su
 * `Article` lo dejaba en cero teniendo el rastro vacío. El `BreadcrumbList` es lo único que
 * cambia lo que el visitante LEE en el resultado de Google: sin él el renglón verde es la URL
 * cruda (`cambio-uruguay.com/me-cobran-algo-que-no-autorice`), con él es el rastro con nombres
 * («Cambio Uruguay › Cobros no autorizados»), que es la misma regla de oro de las descripciones
 * aplicada al otro renglón del snippet.
 *
 * Medido el 2026-09-29 sobre las páginas que se deben su propio SEO: 33 sin migas. Bajó a 17 en
 * la misma corrida — las dos del dólar (`/dolar-hoy` y `/por-que-sube-el-dolar`, que llevan su
 * `@graph` y ahí el `BreadcrumbList` va como primer nodo), las ocho de aduana, consumo y
 * tarjetas, y los seis hubs (`/glosario`, `/guias`, `/temas`, `/blog`, `/herramientas`,
 * `/importar`). SÓLO PUEDE BAJAR: una página nueva que emite estructurados sin migas pone CI en
 * rojo antes de publicarse.
 *
 * 17 → 10 el 2026-09-29, segunda tanda: las SIETE que no están dentro de una ventana de medición
 * abierta (`/acerca`, `/barrios-alquileres-uruguay`, `/comparar-plataformas-dolar-uruguay`,
 * `/contacto`, `/fletes-mudanzas-uruguay` y las dos de sillas). El criterio NO es el tramo, y vale
 * decir por qué: las migas cambian el MISMO renglón del snippet que seis filas abiertas de
 * `docs/seo/experiments.json` están midiendo sobre las otras diez páginas —todas descripciones
 * reescritas entre el 24 y el 28 de septiembre—, así que tocar `/plan-de-vida-uruguay` o
 * `/reclamo-sodimac-compra-cancelada` hoy le cambia el sujeto al experimento que las está midiendo.
 * Es la misma reserva que `seoDescriptionBudget.test.ts` ya aplica a `/fecha-de-cobro-bps-uruguay`.
 * Las diez entran cuando su ventana cierre (la última, `/por-que-el-bcu-quiere-mas-pesos`, el
 * 2026-10-26).
 *
 * Y el eslabón del medio NO se inventa: se usa el padre que la página YA le muestra al lector —el
 * `back-link` a `/alquilar-en-uruguay`, el directorio al que vuelve el botón de cancelar, el rastro
 * visible que las dos de sillas ya calculaban para la pantalla y nunca serializaban— y donde no hay
 * ninguno el rastro se queda en dos eslabones. Un rastro con un padre inventado es peor que uno
 * corto: le promete al visitante una sección que no existe.
 */
/**
 * Las páginas de esa deuda, por nombre. **SÓLO PUEDE BAJAR.**
 *
 * El presupuesto de arriba dice CUÁNTAS son y nunca dijo cuáles, y el comentario que lo acompaña
 * resuelve esa falta en prosa, a mano y con fecha de vencimiento escrita («las diez entran cuando
 * su ventana cierre, la última el 2026-10-26»). Esa frase es el único lugar donde vivía la
 * respuesta a la pregunta que abre cada corrida de SEO: de la deuda que queda, cuál se puede tocar
 * HOY sin pisar una ventana de medición abierta del libro de cambios.
 *
 * `npm run seo_debt` contesta eso cruzando rutas contra `docs/seo/experiments.json`, y hasta hoy
 * no podía incluir este pozo porque acá no había rutas que leer. El encabezado de
 * `scripts/oneoff/seo_debt_report.ts` lo decía: «cubrirlas pide que esos dos trinquetes declaren
 * sus miembros como los otros tres». Esto es eso (2026-10-20).
 *
 * Son rutas y no nombres de archivo a propósito: la ruta es la unidad del libro de cambios, y
 * convertir archivo → ruta en el informe sería una segunda cuenta que puede separarse de ésta en
 * silencio.
 */
const DEUDA_SIN_MIGAS = [
  // POZO PAGADO el 2026-10-27: ninguna página del sitio emite estructurados con el rastro vacío.
  //
  // Esa marca literal es la que `classes/revenueplan/debtFree.ts::parseStringList` busca para
  // distinguir «este pozo se terminó» de su propio modo de fallar, que es devolver `[]` cuando no
  // entiende la forma de la lista: sin la marca, una lista vacía sigue tirando excepción, porque
  // un `const` renombrado tiene que romper el informe y no vaciarlo en silencio.
  //
  // Y el comentario está DENTRO de la lista por el motivo de siempre, que ahora es el único que la
  // mantiene abierta en varias líneas: el lector exige que el `]` abra su propia línea y prettier
  // colapsa cualquier array que entre en 100 columnas, salvo los que llevan un comentario. Sin
  // esto, `npm run lintfix` la aplasta y `tests/revenueplan/debt_free.test.ts` se pone rojo en el
  // otro paquete.
]

/**
 * 8 → 6 el 2026-10-23: `/cotizaciones-de-la-region` y `/meal-prep-uruguay`, que son las DOS únicas
 * de las ocho que hoy están libres en el libro de cambios (`npm run seo_debt`). Las otras seis
 * siguen reservadas por una ventana de medición abierta sobre su propia descripción, y la primera
 * se libera el 25/10.
 *
 * Las dos emitían UN nodo suelto —`Dataset` una, `WebApplication` la otra— así que el contador de
 * `structuredData` las daba por buenas con el rastro vacío. Ahora el nodo viaja dentro de un
 * `@graph` con el `BreadcrumbList` primero, que es la forma que ya usan `/dolar-hoy` y
 * `/por-que-sube-el-dolar`.
 *
 * El rastro se queda en DOS eslabones en las dos, y eso es deliberado: ninguna de las dos le
 * muestra al lector una página padre —la del tablero regional enlaza a `/dolar-blue-hoy` y a su
 * propia API, que son hermanas, y la de meal prep no enlaza a ninguna—, y un eslabón intermedio
 * inventado le promete al visitante una sección que no existe.
 *
 * 6 → 3 el 2026-10-25, y es exactamente el día que el comentario de arriba tenía anotado: las
 * cuatro filas que reservaban `/api-cotizacion-intradia`, `/hecho-a-pedido`,
 * `/reclamo-sodimac-compra-cancelada` y `/plan-de-vida-uruguay` se publicaron el 2026-09-26, así
 * que hoy cumplen 29 días y salen de la ventana que `experiments_overlap.test.ts` protege (el
 * solape es `|Δfecha| ≤ 28`). Se tocan TRES y la cuarta queda para la próxima corrida: bajar el
 * trinquete de a poco mantiene una página libre en la cola, y una corrida que se queda sin deuda
 * tocable es la que termina eligiendo una página reservada.
 *
 * Las tres tenían el `@graph` o el nodo suelto y el rastro vacío. El eslabón del medio sale, otra
 * vez, de lo que la página YA le muestra al lector: el botón «Toda la API» de la del endpoint
 * intradía y el `back-link` al final del caso de Sodimac, que vuelve a la guía general de derechos
 * del consumidor. `/hecho-a-pedido` se queda en DOS eslabones porque sus tres botones
 * (`/contacto`, GitHub, `/desarrolladores`) son hermanas, no su sección.
 *
 * Las tres que siguen: `/api-cotizaciones-regionales` se libera el 26/10 y
 * `/por-que-el-bcu-quiere-mas-pesos` el 27/10; `/plan-de-vida-uruguay` ya está libre.
 *
 * 3 → 1 el 2026-10-26: las DOS que el cruce declara libres hoy (`npm run seo_debt`).
 * `/api-cotizaciones-regionales` es el día exacto que el párrafo de arriba tenía anotado —su fila
 * `descripciones-del-tramo-dato-vivo` del 27/9 cumple hoy 29 días— y
 * `/plan-de-vida-uruguay` es la cuarta que la corrida del 25/10 dejó a propósito en la cola.
 *
 * Las dos emitían UN nodo suelto o un `@graph` con el rastro vacío, así que el contador de
 * `structuredData` las daba por buenas. El eslabón del medio de la primera es el que ya le muestra
 * al lector («Toda la API» → /desarrolladores, igual que /api-cotizacion-intradia); la segunda se
 * queda en DOS porque todo lo que enlaza es hermano suyo.
 *
 * 1 → 0 el 2026-10-27: entra `/por-que-el-bcu-quiere-mas-pesos`, la última, el día exacto que el
 * párrafo de arriba tenía anotado (su fila `descripciones-respuesta-primero-10` del 28/9 cumple
 * hoy 29 días). Emitía un `Article` suelto, así que el contador de `structuredData` la daba por
 * buena con el rastro vacío; ahora el `Article` va dentro de un `@graph` con el `BreadcrumbList`
 * como primer nodo, que es la forma que ya usaban las dos del dólar. Lleva TRES eslabones y
 * ninguno inventado: el botón de volver de la página dice «Economía» y va a /economia-uruguay,
 * que es además el hub que la enlaza.
 *
 * **Este es el primer pozo de deuda que llega a cero**, y por eso dejó a la vista que el lector
 * del informe (`classes/revenueplan/debtFree.ts`) no sabía decir «pagado»: tiraba excepción ante
 * cualquier lista vacía, porque su modo de fallar es devolver `[]` y hacer pasar un `const`
 * renombrado por «no hay deuda». La lista de abajo lo declara ahora en voz alta y el lector
 * reconoce esa marca; todo lo demás sigue rompiendo el informe, que es lo que tiene que hacer.
 */
const BREADCRUMB_BUDGET = 0

/**
 * De archivo de página a ruta: `plan-de-vida-uruguay.vue` → `/plan-de-vida-uruguay`,
 * `importar/index.vue` → `/importar`. Mismo criterio que `enlacesDeContexto.test.ts` usa para
 * armar sus rutas raíz.
 */
const routeOf = (file: string) => `/${file.replace(/\.vue$/, '').replace(/\/index$/, '')}`

function missing(predicate: (source: string) => boolean): string[] {
  return OWES_OWN_SEO.filter(file => {
    const source = read(file)
    return !usesPageKit(source) && predicate(source)
  }).sort()
}

/**
 * Components whose template always renders the page's one `<h1>`, so a page that uses them owns
 * its heading the same way `heading-tag="h1"` does. `components/rentals/FamilyHeader.vue` is the
 * head of every page of the rental family (site audit 2026-12-04); `components/PageHead.vue` the
 * head of the index and legal pages (2026-12-17).
 */
const H1_COMPONENTS: Record<string, string> = {
  RentalsFamilyHeader: 'rentals/FamilyHeader.vue',
  PageHead: 'PageHead.vue',
  ContentPage: 'ContentPage.vue',
  JsonPage: 'JsonPage.vue',
  JsonPageFrame: 'JsonPageFrame.vue',
  DataPage: 'DataPage.vue',
  TecnologiaPage: 'tecnologia/Page.vue',
}

/** Count headings that can coexist, including templates placed after script setup. */
function maximumHeadings(nodes: TemplateChildNode[]): number {
  const elements = nodes.filter((node): node is ElementNode => node.type === NodeTypes.ELEMENT)
  const has = (node: ElementNode, name: string) =>
    node.props.some(prop => prop.type === NodeTypes.DIRECTIVE && prop.name === name)
  const count = (node: ElementNode): number =>
    (node.tag === 'h1' ||
    node.tag in H1_COMPONENTS ||
    node.props.some(
      prop =>
        prop.type === NodeTypes.ATTRIBUTE &&
        prop.name === 'heading-tag' &&
        prop.value?.content === 'h1'
    )
      ? 1
      : 0) + maximumHeadings(node.children)
  let total = 0
  for (let i = 0; i < elements.length; i++) {
    let value = count(elements[i]!)
    if (has(elements[i]!, 'if')) {
      while (
        elements[i + 1] &&
        (has(elements[i + 1]!, 'else-if') || has(elements[i + 1]!, 'else'))
      ) {
        value = Math.max(value, count(elements[++i]!))
      }
    }
    total += value
  }
  return total
}

describe('the legacy SEO debt only shrinks', () => {
  it(`has at most ${LEGACY_BUDGET.seoMeta} pages with no useSeoMeta`, () => {
    const offenders = missing(source => !/useSeoMeta\s*\(/.test(source))
    expect(offenders).toHaveLength(LEGACY_BUDGET.seoMeta)
  })

  it(`has at most ${LEGACY_BUDGET.canonical} pages with no canonical link`, () => {
    const offenders = missing(source => !/rel:\s*'canonical'/.test(source))
    expect(offenders).toHaveLength(LEGACY_BUDGET.canonical)
  })

  it(`has at most ${LEGACY_BUDGET.structuredData} pages with no JSON-LD`, () => {
    const offenders = missing(source => !source.includes('application/ld+json'))
    expect(offenders).toHaveLength(LEGACY_BUDGET.structuredData)
  })

  const sinMigas = missing(
    source =>
      source.includes('application/ld+json') &&
      !source.includes('BreadcrumbList') &&
      !buildsSchema(source)
  )

  it(`has at most ${BREADCRUMB_BUDGET} pages whose JSON-LD carries no BreadcrumbList`, () => {
    expect(sinMigas.length, sinMigas.join('\n')).toBeLessThanOrEqual(BREADCRUMB_BUDGET)
  })

  // Y cuáles son, no sólo cuántas: es lo que `npm run seo_debt` lee para decir qué deuda de migas
  // se puede tocar hoy. Exacta, además, porque un número solo deja que se arregle una página y se
  // rompa otra sin que nada avise.
  it('las páginas sin migas son exactamente las declaradas', () => {
    expect(sinMigas.map(routeOf).sort()).toEqual([...DEUDA_SIN_MIGAS].sort())
  })

  // Una ruta renombrada dejaría su entrada vieja acá y el informe mandaría a arreglar una página
  // que ya no existe, igual que en `temaHuerfanas.test.ts` y `enlacesDeContexto.test.ts`.
  it('la lista no nombra una página que no existe', () => {
    const existen = new Set(files.map(routeOf))
    for (const route of DEUDA_SIN_MIGAS) expect(existen.has(route), route).toBe(true)
  })

  // The loophole guard, and the reason excusing the shell children is safe.
  // Without it, deleting the `useHead` block from `ToolShell` would silently
  // un-SEO fifteen pages AND keep the three counts above sitting at zero.
  it.each(SHELL_FILES)('%s carries the SEO its children delegate to it', shell => {
    const source = readFileSync(shell, 'utf8')
    // Un marco armado con el kit no tiene nada para buscar acá: lo escribe `usePageSeo`, y lo que
    // escribe se verifica con valores en `pageSeo.test.ts`.
    // Los directorios usan el kit con un filtro puesto y escriben el suyo en su dirección propia.
    if (usesPageKit(source) && !/useSeoMeta\s*\(/.test(source)) return
    expect(source).toMatch(/useSeoMeta\s*\(/)
    expect(source).toMatch(/rel:\s*'canonical'/)
    expect(source).toMatch(/application\/ld\+json|useSchemaOrg\s*\(/)
    expect(source).toMatch(/BreadcrumbList|defineBreadcrumb\s*\(/)
    expect(source).toContain('https://cambio-uruguay.com')
  })

  // La otra mitad de esa excusa: si `buildVideoPageSchema` dejara de emitir el rastro, las dos
  // páginas que lo delegan se quedarían sin migas y el contador de arriba seguiría en 8.
  it.each(BUILDER_FILES)('%s emits the BreadcrumbList its callers delegate to it', builder => {
    const source = readFileSync(builder, 'utf8')
    expect(source).toContain('BreadcrumbList')
    expect(source).toContain('ListItem')
  })

  // El H1 es la única señal de la página que Google lee sin depender de nadie: el title lo puede
  // reescribir, la description la puede ignorar, el H1 es el encabezado que la página se pone a sí
  // misma. `/historico` — indexable, en el sitemap, con `useSeoMeta` completo y canonical — no tenía
  // NINGUNO: su encabezado visible era un `<span class="text-h5">` dentro del `v-card-title`, que se
  // ve igual y para el crawler no existe. Justamente por verse igual nadie lo iba a notar mirando la
  // página, y por eso el chequeo va acá y no en una revisión a ojo.
  //
  // `heading-tag="h1"` cuenta: varias páginas delegan el encabezado en un componente de catálogo
  // (`ChairsChairMarketDirectory`) al que le pasan la etiqueta, y el `<h1>` sale igual en el HTML.
  it('cada página que se declara su propio SEO renderiza exactamente un H1', () => {
    const offenders = OWES_OWN_SEO.filter(file => {
      const source = read(file)
      const template = parseSfc(source).descriptor.template?.content ?? ''
      const count = maximumHeadings(baseParse(template).children)
      return count !== 1
    }).sort()
    expect(offenders).toEqual([])
  })

  // The other half of that excuse: if the component lost its heading, every page counting on it
  // would ship none and the contract above would stay green.
  it.each(Object.values(H1_COMPONENTS))('components/%s renders exactly one H1', file => {
    const source = readFileSync(join(__dirname, '..', '..', 'components', file), 'utf8')
    const template = parseSfc(source).descriptor.template?.content ?? ''
    expect(maximumHeadings(baseParse(template).children)).toBe(1)
  })

  it('noindexes only the pages meant to be invisible', () => {
    const noindexed = files.filter(file => /noindex/i.test(read(file)))
    expect(noindexed.sort()).toEqual(NOINDEXED)
  })
  it('counts mutually exclusive success/error headings once and rejects simultaneous duplicates', () => {
    expect(
      maximumHeadings(
        baseParse(
          '<section v-if="error"><h1>Error</h1></section><article v-else><header><h1>Property</h1></header></article>'
        ).children
      )
    ).toBe(1)
    expect(
      maximumHeadings(
        baseParse('<h1>Property</h1><section><h1>Second heading</h1></section>').children
      )
    ).toBe(2)
    expect(
      maximumHeadings(baseParse('<PageHeader heading-tag="h1" /><p>Details</p>').children)
    ).toBe(1)
    expect(
      maximumHeadings(baseParse('<RentalsFamilyHeader :trail="t" title="Barrio" />').children)
    ).toBe(1)
  })
})

// Dos páginas del sitio que reclaman la misma intención se la quitan entre sí. No es teoría:
// medido sobre 28 días al 2026-09-02, "cotizacion brou" (6.574 impresiones, 0 clics), "brou
// cotizaciones" (3.865, 2) y "dolar brou" (3.017, 0) los repartía Google entre tres URLs propias,
// y la familia /historico competía consigo misma en 9 consultas: 18.911 impresiones, 6 clics.
// Parte de eso eran títulos casi iguales: el hub de la casa se llamaba "BROU: cotización del dólar
// hoy e histórico" y la página de la moneda "BROU Dólar hoy: cotización y evolución".
describe('ninguna familia le disputa a otra la misma intención de marca', () => {
  const LOCALES = ['es', 'en', 'pt'] as const
  const seoStrings = (locale: string): Record<string, string> => {
    const raw = readFileSync(
      join(__dirname, '..', '..', 'i18n', 'locales', 'json', `${locale}.json`),
      'utf8'
    )
    return (JSON.parse(raw).seo ?? {}) as Record<string, string>
  }

  // "dólar/dollar" + "hoy/today" es la intención de la página de la MONEDA. El hub de la casa
  // lista todas, así que no puede reclamarla.
  const CURRENCY_WORDS = /d[óo]lar|dollar/i
  const TODAY_WORDS = /\bhoy\b|\bhoje\b|\btoday\b/i

  it.each(LOCALES)('en %s el hub de la casa no reclama "dólar hoy"', locale => {
    const seo = seoStrings(locale)
    const hub = seo.historicalOriginTitle ?? ''
    expect(hub, `falta seo.historicalOriginTitle en ${locale}.json`).not.toBe('')
    expect(CURRENCY_WORDS.test(hub) && TODAY_WORDS.test(hub)).toBe(false)
  })

  it.each(LOCALES)('en %s la página de la moneda sí la reclama', locale => {
    // El contrapeso del test de arriba: si la intención no la reclama NADIE, el arreglo dejó al
    // sitio sin página para la consulta de marca, que es peor que la cannibalización.
    const detail = seoStrings(locale).historicalDetailTitle ?? ''
    expect(detail).not.toBe('')
    expect(TODAY_WORDS.test(detail)).toBe(true)
  })
})

// El mismo reparto, para el cluster UR/UI/BPC. Tres URLs propias reclamaban "unidad reajustable":
// /indicadores/unidad-reajustable ("Valor de la UR hoy"), /glosario/unidad-reajustable ("qué es y
// definición", con su propio DefinedTerm) y /guias/ui-ur-bpc-diferencias ("qué son y en qué se
// diferencian"). El registro de crecimiento (octava iteración, 16/9/2026) lo nombra como la mayor
// demanda ganable fuera del pozo de cero clic, y el sitio la repartía entre tres páginas.
//
// El reparto: el INDICADOR es dueño del valor ("valor" + "hoy") y del DefinedTerm; el GLOSARIO
// define a secas, sin "valor" ni "hoy", enlaza al valor y NO emite DefinedTerm cuando hay un
// indicador con su slug; la GUÍA compara y no reclama "qué es la UR" sola. Dos lados, como arriba:
// que nadie más lo reclame Y que alguien sí lo reclame.
describe('el cluster UR no se lo disputan tres páginas propias', () => {
  const glossaryPage = read('glosario/[termino].vue')
  const indicatorPage = read('indicadores/[indicador].vue')
  const VALUE_WORD = /\bvalor\b/i
  const TODAY_WORDS = /\bhoy\b|\bhoje\b|\btoday\b/i

  /** El bloque `useSeoMeta({...})` de una página, anclado al `})` en columna 0. */
  const seoMetaBlock = (source: string) => source.match(/useSeoMeta\(\{[\s\S]*?\n\}\)/)?.[0] ?? ''

  it('el indicador reclama "valor ... hoy" y es dueño del DefinedTerm', () => {
    const block = seoMetaBlock(indicatorPage)
    expect(block).not.toBe('')
    expect(block).toMatch(/Valor de la/)
    expect(TODAY_WORDS.test(block)).toBe(true)
    expect(indicatorPage).toContain("'@type': 'DefinedTerm'")
  })

  it('el glosario define sin "valor" ni "hoy", y para un indicador cede el DefinedTerm', async () => {
    const block = seoMetaBlock(glossaryPage)
    expect(block).not.toBe('')
    // El título del glosario se arma con `pageTitle`; ni la plantilla ni el término pueden meter
    // "valor"/"hoy" en el <title>.
    const titleSource = glossaryPage.match(/const pageTitle = computed\([\s\S]*?\n\)/)?.[0] ?? ''
    expect(titleSource).not.toBe('')
    expect(VALUE_WORD.test(titleSource)).toBe(false)
    expect(TODAY_WORDS.test(titleSource)).toBe(false)

    const { getTerm } = await import('../../utils/glossary')
    const { listIndicatorSlugs } = await import('../../utils/indicators')
    const shared = listIndicatorSlugs().filter(slug => getTerm(slug))
    expect(shared).toContain('unidad-reajustable')
    for (const slug of shared) {
      const term = getTerm(slug)!.term
      expect(VALUE_WORD.test(term), `${slug}: "${term}"`).toBe(false)
      expect(TODAY_WORDS.test(term), `${slug}: "${term}"`).toBe(false)
    }

    // El DefinedTerm sólo cuando NO hay indicador con ese slug; si lo hay, un WebPage que apunta
    // al indicador. Y el enlace grande al valor, con su data-cta.
    expect(glossaryPage).toContain('indicatorFromSlug(')
    expect(glossaryPage).toMatch(
      /indicator\.value\s*\?\s*\{\s*'@type':\s*'WebPage'[\s\S]*?significantLink[\s\S]*?:\s*\{\s*'@type':\s*'DefinedTerm'/
    )
    expect(glossaryPage).toContain('Ver el valor de hoy')
    expect(glossaryPage).toContain('/indicadores/${indicator.slug}')
  })

  it('la guía compara, no reclama "qué es la UR" sola ni el valor de hoy', async () => {
    const { getGuide } = await import('../../utils/guides')
    const title = getGuide('ui-ur-bpc-diferencias')?.title ?? ''
    expect(title).not.toBe('')
    expect(title).toMatch(/diferencia/i)
    expect(title).not.toMatch(/qu[ée] es la unidad reajustable/i)
    expect(VALUE_WORD.test(title) && TODAY_WORDS.test(title)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// El canonical apunta a su propia ruta
// ---------------------------------------------------------------------------

/**
 * El contrato de arriba exige que el canonical EXISTA y que sea absoluto sobre nuestro host. No
 * mira a dónde apunta, y ése es el agujero: un canonical copiado de la página de al lado cumple
 * las dos condiciones y le dice a Google que esta página es un duplicado de la otra. El efecto no
 * es un error, es una desaparición — la página sale del índice y el tráfico se le acredita a la
 * URL que el canonical nombra, que es el resultado que tiene el mismo síntoma que "todavía no
 * posiciona". Y es el error más fácil de cometer, porque toda página nueva de este sitio empieza
 * copiando el bloque `useSeoMeta` + `useHead` de una existente: `const canonicalUrl` es la línea
 * que hay que acordarse de cambiar, y nada avisaba si no se cambiaba.
 *
 * ALCANCE. Sólo las páginas ESTÁTICAS con un canonical literal. Una ruta dinámica arma su
 * canonical con el parámetro (`https://cambio-uruguay.com${localePath(propertySalePath(...))}`) y
 * no se puede resolver leyendo el archivo; comprobar eso es trabajo de los tests de cada familia.
 * `canonicalLiterals()` deja fuera cualquier cadena con interpolación por la misma razón.
 *
 * Medido el 2026-10-04: 0 páginas mal apuntadas sobre las 180 que se pueden leer del archivo. El
 * test no llega para arreglar una deuda, llega para que siga en cero.
 */
function pageRoute(file: string): string {
  const route = file.replace(/\.vue$/, '').replace(/(^|\/)index$/, '')
  return route ? `/${route}` : '/'
}

/**
 * Los canonicals absolutos de un archivo, resolviendo el `const` cuando lo hay.
 *
 * Casi ninguna página escribe la URL dentro del `link`: el idiom del sitio es
 * `const canonicalUrl = 'https://cambio-uruguay.com/x'` arriba y `href: canonicalUrl` abajo,
 * porque la misma constante alimenta `ogUrl` y el JSON-LD. Un patrón que sólo mirara el literal
 * inline encontraría dos páginas en todo el repo — y es precisamente ESA constante la que se
 * olvida de cambiar quien copia la página de al lado, así que resolverla es el test.
 */
function canonicalLiterals(source: string): string[] {
  const found = new Set<string>()
  const patterns = [
    /rel:\s*'canonical'[\s\S]{0,200}?href:\s*([^\s,}][^,}\n]*)/g,
    /href:\s*([^\s,}][^,}\n]*),[\s\S]{0,120}?rel:\s*'canonical'/g,
  ]
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const expression = match[1]!.trim()
      const literal = /^(['"`])([^'"`]*)\1$/.exec(expression)
      let href = literal?.[2]
      if (href === undefined) {
        // Un identificador: se resuelve con su `const` del mismo archivo, si es una cadena cerrada.
        if (!/^[a-z_$][\w$]*$/i.test(expression)) continue
        const declared = new RegExp(`\\bconst\\s+${expression}\\s*=\\s*(['"\`])([^'"\`]*)\\1`).exec(
          source
        )
        href = declared?.[2]
      }
      // Interpolado, computado o importado: el valor real no está en el archivo.
      if (href === undefined || href.includes('${')) continue
      if (!href.startsWith('https://cambio-uruguay.com')) continue
      found.add(href)
    }
  }
  return [...found]
}

const STATIC_WITH_CANONICAL = files
  .filter(file => !file.includes('['))
  .map(file => ({ file, hrefs: canonicalLiterals(read(file)) }))
  .filter(entry => entry.hrefs.length > 0)

describe('el canonical de cada página estática apunta a su propia ruta', () => {
  it('encuentra canonicals que revisar', () => {
    // Guarda de la guarda: si los patrones dejaran de enganchar, el test de abajo pasaría sobre
    // cero páginas y seguiría verde.
    expect(STATIC_WITH_CANONICAL.length).toBeGreaterThan(150)
  })

  it('no declara el canonical de otra página', () => {
    const wrong: string[] = []
    for (const { file, hrefs } of STATIC_WITH_CANONICAL) {
      const route = pageRoute(file)
      for (const href of hrefs) {
        const path = href.replace('https://cambio-uruguay.com', '') || '/'
        if (path !== route) wrong.push(`${file}: canonical ${path}, ruta ${route}`)
      }
    }
    expect(wrong.sort()).toEqual([])
  })

  it('declara un solo canonical por página', () => {
    // Dos `rel: 'canonical'` literales distintos en un archivo son dos respuestas a la misma
    // pregunta, y Google elige una. Pasa al duplicar el bloque `useHead` en vez de editarlo.
    const doubled = STATIC_WITH_CANONICAL.filter(entry => entry.hrefs.length > 1).map(
      entry => `${entry.file}: ${entry.hrefs.join(' , ')}`
    )
    expect(doubled.sort()).toEqual([])
  })

  it('reconoce una ruta mal apuntada y una interpolada', () => {
    // El test de arriba sólo prueba que hoy no hay ninguna: estos dos casos prueban que sabría verlo.
    expect(
      canonicalLiterals("link: [{ rel: 'canonical', href: 'https://cambio-uruguay.com/otra' }]")
    ).toEqual(['https://cambio-uruguay.com/otra'])
    // El idiom real del sitio: la constante de arriba y el `href` de abajo.
    expect(
      canonicalLiterals(
        "const canonicalUrl = 'https://cambio-uruguay.com/otra'\nlink: [{ rel: 'canonical', href: canonicalUrl }]"
      )
    ).toEqual(['https://cambio-uruguay.com/otra'])
    expect(
      canonicalLiterals("link: [{ rel: 'canonical', href: `https://cambio-uruguay.com/${slug}` }]")
    ).toEqual([])
    // Un identificador que no se puede resolver leyendo el archivo no se adivina.
    expect(canonicalLiterals("link: [{ rel: 'canonical', href: computedUrl }]")).toEqual([])
    expect(pageRoute('precio-del-boleto-montevideo.vue')).toBe('/precio-del-boleto-montevideo')
    expect(pageRoute('couriers-uruguay/index.vue')).toBe('/couriers-uruguay')
    expect(pageRoute('index.vue')).toBe('/')
  })
})
