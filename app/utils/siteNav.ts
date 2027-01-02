// The single source of truth for site navigation, plus the pure search scorer.
//
// PURE module (no Vue/Nuxt runtime, relative imports only) so it can be
// unit-tested in plain Node via vitest and imported by the layout, the footer,
// the sitemap route, the search palette, `/buscar` and `/mapa-del-sitio`.
//
// Every public route belongs to exactly one section. The desktop header, the
// mobile drawer, the footer, the HTML sitemap and the XML sitemap are all
// projections of {@link NAV_SECTIONS}: adding a page here makes it reachable
// everywhere at once, and `tests/unit/siteNav-coverage.test.ts` fails the build
// if a page file exists that no projection can reach.
//
// This module deliberately does NOT import the content catalogues (tools,
// glossary, ...). It is loaded on every page by the layout, so it stays cheap;
// the catalogue-backed long tail lives in `searchIndex.ts`, which is only
// imported by the search surfaces.

import { CLOSED_PAGES } from './closedPages'
import { GENERATED_NAV } from './generatedPages'
import { MOST_VIEWED_PAGES } from './mostViewed'

/** What kind of thing a search result points at. Drives ranking and the type chip. */
export type SearchType =
  | 'page'
  | 'tool'
  | 'currency'
  | 'convert'
  | 'glossary'
  | 'guide'
  | 'indicator'
  | 'casa'
  | 'action'
  /** A page of adverts or places: a directory with a filter set, a model, a brand, a shop. */
  | 'listing'

/** A quick action a search result can perform instead of navigating. */
export interface SearchAction {
  kind: 'theme' | 'lang'
  /** Target locale for `kind: 'lang'`. */
  arg?: string
}

/** One entry in the site navigation model. Either internal (`to`) or external (`href`). */
export interface NavEntry {
  /** App-relative path, pre-`localePath()` (e.g. `/prestamos-uruguay`). */
  to?: string
  /** Absolute URL for external links (ko-fi, Twitter, LinkedIn). */
  href?: string
  /** i18n key resolved through `t()`. Never a raw literal. */
  labelKey: string
  /** MDI icon name. */
  icon: string
  /** Shown inline in the desktop app bar rather than under the "Más" menu. */
  primary?: boolean
  /** Match the route exactly rather than by prefix (only `/`). */
  exact?: boolean
  /** Spanish synonyms and aliases folded into the search haystack. */
  keywords?: readonly string[]
  /** Omit from the XML sitemap (still reachable through in-site links). */
  sitemapExclude?: boolean
  /** XML sitemap priority. Defaults to 0.6. */
  priority?: number
  /** XML sitemap change frequency. Defaults to `weekly`. */
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  /** Backed by live data: emit today's `lastmod` as a re-crawl hint. */
  fresh?: boolean
  /**
   * The page is translated and its /en and /pt URLs are canonical of themselves. Without it the
   * page is Spanish-only: /en/<to> and /pt/<to> still render, but their canonical is the Spanish
   * URL, so the sitemap lists only the Spanish one. See `utils/localizedRoutes.ts`.
   */
  localized?: boolean
}

/** The three groups the sections are shown in (the «Más» panel, the phone drawer). */
export type NavClusterId = 'money' | 'life' | 'more'

/** Groups of sections, in display order. A section names its group in `NavSection.cluster`. */
export const NAV_CLUSTERS: ReadonlyArray<{ id: NavClusterId; titleKey: string }> = Object.freeze([
  { id: 'money', titleKey: 'nav.cluster.money' },
  { id: 'life', titleKey: 'nav.cluster.life' },
  { id: 'more', titleKey: 'nav.cluster.more' },
])

/** A titled group of navigation entries. `id` doubles as the search-result group key. */
export interface NavSection {
  id: string
  /** i18n key for the section heading (shared with `search.section.*`). */
  titleKey: string
  /** i18n key for the one-line description the «Más» panel shows under the heading. */
  blurbKey: string
  /** MDI icon of the topic in the «Más» panel and the phone drawer. */
  icon: string
  cluster: NavClusterId
  entries: readonly NavEntry[]
}

/**
 * The information architecture: seventeen topics in three groups, covering every public route.
 * Until 2026-12-08 there were twelve, and two of them held 96 and 55 pages ("Vivienda, consumo y
 * protección" mixed rentals, used cars, phones and the UTE bill): the «Más» panel printed all 283
 * links at once. Each topic is now one thing a reader looks for, and the menus show only its key
 * pages (`utils/sectionPicks.ts`).
 *
 * Only hubs live here — catalogue leaves (individual tools, glossary terms,
 * currencies, casas, ...) are enumerated by `searchIndex.ts` and
 * `/mapa-del-sitio`, never by a menu.
 */
export const NAV_SECTIONS: readonly NavSection[] = Object.freeze([
  {
    id: 'market',
    titleKey: 'search.section.market',
    blurbKey: 'nav.sectionBlurb.market',
    icon: 'mdi-chart-line',
    cluster: 'money',
    entries: [
      {
        to: '/',
        labelKey: 'inicio',
        icon: 'mdi-home',
        localized: true,
        priority: 1,
        changefreq: 'hourly',
        fresh: true,
        primary: true,
        exact: true,
        keywords: ['inicio', 'home', 'cotizaciones', 'dolar', 'comparador'],
      },
      {
        to: '/dolar-hoy',
        labelKey: 'dolarHoy.nav',
        icon: 'mdi-trending-up',
        priority: 0.9,
        changefreq: 'hourly',
        fresh: true,
        primary: true,
        keywords: ['dolar hoy', 'subio', 'bajo', 'variacion', 'usd', 'precio dolar'],
      },
      {
        to: '/pizarra',
        localized: true,
        labelKey: 'nav.pizarra',
        icon: 'mdi-view-headline',
        priority: 0.9,
        changefreq: 'hourly',
        fresh: true,
        keywords: [
          'pizarra',
          'pizarra dolar',
          'tablero',
          'cotizacion en vivo',
          'sin registro',
          'rapido',
          'simple',
        ],
      },
      {
        to: '/historico',
        localized: true,
        labelKey: 'historico',
        icon: 'mdi-chart-line',
        priority: 0.9,
        changefreq: 'daily',
        fresh: true,
        primary: true,
        keywords: ['historico', 'historia', 'evolucion', 'grafico', 'tendencia', 'serie'],
      },
      {
        to: '/comparar',
        localized: true,
        labelKey: 'compare.nav',
        icon: 'mdi-chart-multiple',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        primary: true,
        keywords: ['comparar', 'comparacion', 'versus', 'superponer'],
      },
      {
        to: '/cobrar-en-dolares-gastar-en-pesos',
        labelKey: 'nav.cobrarEnDolares',
        icon: 'mdi-swap-horizontal-bold',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cobro en dolares gasto en pesos',
          'tipo de cambio del banco tarjeta',
          'spread del banco',
          'conviene vender dolares o pagar con tarjeta',
          'rebaja de iva debito',
          'ley 19210 debito',
          'freelance cobra en dolares',
          'sueldo en dolares uruguay',
        ],
      },
      {
        to: '/comisiones-de-transferencia-uruguay',
        labelKey: 'nav.comisionesTransferencia',
        icon: 'mdi-bank-transfer',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'comision por transferencia entre bancos',
          'cuanto cobra el banco por transferir',
          'transferencia interbancaria uruguay costo',
          'mandar dolares de itau a prex',
          'prex a itau transferencia gratis',
          'transferencia spi comision',
          'oca blue transferencia sin costo',
          'transferencias gratis ley 19210',
          'cambiar dolares en prex conviene',
        ],
      },
      {
        // El truco Itaú → Prex → cambiar → volver, con la cifra del día en el título: vivía en el
        // segundo bloque de la página de comisiones, cuyo título habla de comisiones.
        to: '/cambiar-dolares-itau-prex-uruguay',
        labelKey: 'nav.cambiarDolaresItauPrex',
        icon: 'mdi-swap-horizontal',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'pasar dolares de itau a prex',
          'cambiar dolares en prex',
          'prex itau transferencia gratis',
          'donde cambiar dolares si tengo itau',
        ],
      },
      {
        // Trends UY 2026-09-15: «cuánto es la comisión de mercado pago» y «point smart» breakout,
        // «mercado pago pos» +1.150 %. Tabla oficial por medio y plazo, con el neto de cada venta.
        to: '/comisiones-mercado-pago-uruguay',
        labelKey: 'nav.comisionesMercadoPago',
        icon: 'mdi-qrcode-scan',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'comision mercado pago',
          'cuanto cobra mercado pago',
          'mercado pago point precio',
          'point smart',
          'mercado pago pos',
          'comisiones mercado pago uruguay',
          'cobrar con mercado pago',
          'link de pago mercado pago',
        ],
      },
      {
        to: '/comparar-plataformas-dolar-uruguay',
        localized: true,
        labelKey: 'platformComparison.nav',
        icon: 'mdi-scale-balance',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'Cambio Uruguay vs DolarAhora',
          'comparar plataformas dolar',
          'Dolar Uruguay comparacion',
          'mejor app cotizacion',
          'competidores',
        ],
      },
      {
        to: '/analiticas',
        labelKey: 'rateAnalytics.nav',
        icon: 'mdi-chart-timeline-variant-shimmer',
        priority: 0.9,
        changefreq: 'hourly',
        fresh: true,
        primary: true,
        keywords: [
          'analiticas',
          'cotizaciones por hora',
          'periodo',
          'poder de compra',
          'sucursales',
          'departamento',
        ],
      },
      {
        to: '/avanzado',
        labelKey: 'avanzado',
        icon: 'mdi-cog',
        priority: 0.9,
        changefreq: 'hourly',
        fresh: true,
        keywords: ['avanzado', 'tabla', 'filtros', 'todas las casas'],
      },
      {
        to: '/ultimos-cambios',
        labelKey: 'rateChanges.nav',
        icon: 'mdi-swap-horizontal-bold',
        priority: 0.8,
        changefreq: 'hourly',
        fresh: true,
        keywords: ['ultimos cambios', 'en vivo', 'movimientos', 'cotizaciones', 'alertas'],
      },
      {
        to: '/por-que-sube-el-dolar',
        labelKey: 'nav.porQueSube',
        icon: 'mdi-help-rhombus-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: ['por que sube', 'por que baja', 'causas', 'correlacion', 'real', 'tasas'],
      },
      {
        to: '/dolar-blue-hoy',
        labelKey: 'nav.dolarBlue',
        icon: 'mdi-swap-horizontal-bold',
        // Daily: both Argentine rates are re-ingested every morning and the
        // Uruguayan ARS board moves with the market, so the page re-prices
        // itself without anyone editing it.
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'dolar blue',
          'dolar blue hoy',
          'blue argentina',
          'dolar paralelo',
          'brecha cambiaria',
          'peso argentino',
          'cambiar pesos argentinos',
          'cruzar a argentina',
        ],
      },
      {
        to: '/cotizaciones-de-la-region',
        labelKey: 'nav.cotizacionesRegion',
        icon: 'mdi-earth',
        // Every 20 minutes: thirteen sources across six countries, and the
        // Argentine and Brazilian legs move through the whole trading day.
        priority: 0.8,
        changefreq: 'hourly',
        fresh: true,
        keywords: [
          'cotizaciones de la region',
          'dolar en argentina',
          'dolar en brasil',
          'dolar en paraguay',
          'dolar en chile',
          'dolar en bolivia',
          'dolar blue',
          'ptax',
          'dolar turismo',
          'guarani',
          'peso chileno',
          'boliviano',
          'cruces',
          'mercosur',
        ],
      },
      {
        to: '/llevar-dolares-o-reales-a-brasil',
        labelKey: 'nav.brasilRuta',
        icon: 'mdi-beach',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'llevar dolares a brasil',
          'comprar reales',
          'reales o dolares',
          'dolar turismo brasil',
          'cambiar plata en brasil',
          'viajar a brasil',
          'ptax',
          'real brasileño',
        ],
      },
      {
        to: '/cotizacion-del-bcu',
        labelKey: 'nav.cotizacionBcu',
        icon: 'mdi-bank-outline',
        // Explica una norma y una metodología, no un precio: no cambia de un día para otro.
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cotizacion bcu',
          'bcu cotizaciones',
          'cotizaciones bcu',
          'cotizacion interbancaria',
          'dolar interbancario',
          'dolar fondo',
          'arbitrajes bcu',
          'banco central cotizacion',
          'cotizacion dgi',
          'tipo de cambio dgi',
        ],
      },
      {
        to: '/dolar/records',
        labelKey: 'nav.records',
        icon: 'mdi-trophy-outline',
        priority: 0.6,
        changefreq: 'weekly',
        keywords: ['records', 'maximo', 'minimo', 'historico', 'pico', 'techo'],
      },
    ],
  },
  {
    id: 'houses',
    titleKey: 'search.section.houses',
    blurbKey: 'nav.sectionBlurb.houses',
    icon: 'mdi-storefront-outline',
    cluster: 'money',
    entries: [
      {
        to: '/sucursales',
        localized: true,
        labelKey: 'sucursalesMenu',
        icon: 'mdi-bank-outline',
        priority: 0.9,
        changefreq: 'daily',
        primary: true,
        keywords: ['sucursales', 'locales', 'direcciones', 'horarios'],
      },
      {
        to: '/sucursal',
        labelKey: 'nav.branchDirectory',
        icon: 'mdi-store-marker-outline',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: [
          'sucursal',
          'sucursales',
          'direccion',
          'telefono',
          'horario',
          'donde queda',
          'local',
          'mostrador',
        ],
      },
      {
        to: '/mapa',
        localized: true,
        labelKey: 'map.nav',
        icon: 'mdi-map-marker-radius',
        priority: 0.8,
        changefreq: 'weekly',
        primary: true,
        keywords: ['mapa', 'ubicacion', 'cerca', 'donde', 'sucursal', 'geolocalizacion'],
      },
      {
        to: '/casas-de-cambio',
        localized: true,
        labelKey: 'nav.casasDirectory',
        icon: 'mdi-store-outline',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: ['casas de cambio', 'directorio', 'comparativa', 'resenas', 'ranking'],
      },
      {
        to: '/mejor-casa-de-cambio',
        labelKey: 'nav.mejorCasa',
        icon: 'mdi-trophy-outline',
        priority: 0.9,
        changefreq: 'daily',
        // Not `primary`: its label is the widest of the set (~198px) and a 7th
        // top-level button pushed the whole action cluster off the right edge
        // below 1920px. It lives in the "Más" menu instead.
        keywords: [
          'mejor casa de cambio',
          'donde cambiar',
          'dolar mas barato',
          'mas conveniente',
          'cual conviene',
          'ranking',
        ],
      },
      {
        to: '/banco-o-casa-de-cambio-uruguay',
        labelKey: 'nav.bankOrCasa',
        icon: 'mdi-bank-transfer',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'banco o casa de cambio',
          'conviene cambiar en el banco',
          'cambiar dolares en el banco',
          'banco vs casa de cambio',
          'donde cambiar dolares',
          'brou o casa de cambio',
          'el banco cambia mas caro',
        ],
      },
      {
        to: '/casa-de-cambio-cerca-de-mi',
        localized: true,
        labelKey: 'nav.nearby',
        icon: 'mdi-map-marker-account',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: ['cerca de mi', 'cercana', 'proxima', 'mas cerca', 'ubicacion'],
      },
      {
        to: '/cobrar-giro-del-exterior-uruguay',
        labelKey: 'nav.remittancePickup',
        icon: 'mdi-cash-fast',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cobrar giro del exterior',
          'western union uruguay',
          'moneygram uruguay',
          'donde cobro un giro',
          'recibir dinero del exterior',
          'remesas uruguay',
          'giros internacionales',
          'me mandan plata de afuera',
        ],
      },
      {
        to: '/casas-de-cambio-abiertas-fin-de-semana',
        localized: true,
        labelKey: 'nav.weekendOpen',
        icon: 'mdi-calendar-weekend',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: [
          'abiertas sabado',
          'abierto domingo',
          'fin de semana',
          'horario',
          'horarios',
          'sabado',
          'domingo',
          'que abre hoy',
        ],
      },
      {
        to: '/casas-de-cambio-en-el-interior-uruguay',
        localized: true,
        labelKey: 'nav.casasInterior',
        icon: 'mdi-map-marker-multiple',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: [
          'casas de cambio en el interior',
          'casas de cambio por departamento',
          'cambio fuera de montevideo',
          'casas de cambio en todo el pais',
          'hay casa de cambio en mi departamento',
          'cuantas sucursales tiene',
          'cobertura sucursales',
        ],
      },
      {
        // El registro del BCU entero (casas de cambio y empresas de servicios financieros), con las
        // que el sitio cotiza y las que no, sus sucursales y el libro de altas, bajas y mudanzas que
        // lleva el job `currency-bcu-registry`. Sólo en español: el registro y sus fichas lo están.
        to: '/casas-de-cambio-habilitadas-bcu',
        labelKey: 'nav.casasHabilitadasBcu',
        icon: 'mdi-bank-check',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'casas de cambio habilitadas',
          'casas de cambio habilitadas bcu',
          'lista de casas de cambio bcu',
          'esta habilitada la casa de cambio',
          'empresas de servicios financieros',
          'registro bcu casas de cambio',
        ],
      },
      {
        to: '/feriados-que-se-corren-uruguay',
        labelKey: 'nav.feriadosCorrimiento',
        icon: 'mdi-calendar-star',
        priority: 0.7,
        changefreq: 'yearly',
        keywords: [
          'feriados que se corren',
          'feriado se corre al lunes',
          '19 de abril feriado',
          '18 de mayo feriado inamovible',
          '12 de octubre feriado',
          'ley 16805 feriados',
          'corrimiento de feriados',
          'feriados pagos uruguay',
          'feriados laborables',
          'que feriados no se corren',
        ],
      },
      {
        to: '/feriados-2027-uruguay',
        labelKey: 'nav.feriadosDelAnio',
        icon: 'mdi-calendar-month',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'feriados 2027',
          'feriados 2027 uruguay',
          'calendario de feriados 2027',
          'fines de semana largos 2027',
          'carnaval 2027',
          'semana de turismo 2027',
          'cuando es carnaval 2027',
          'cuantos feriados hay en 2027',
          'hay omnibus el 1 de enero',
        ],
      },
      {
        to: '/estado',
        labelKey: 'estado.nav',
        icon: 'mdi-heart-pulse',
        sitemapExclude: true,
        keywords: ['estado', 'salud', 'scraper', 'operativo', 'caido', 'health', 'status'],
      },
    ],
  },
  {
    id: 'banking',
    titleKey: 'search.section.banking',
    blurbKey: 'nav.sectionBlurb.banking',
    icon: 'mdi-bank-outline',
    cluster: 'money',
    entries: [
      {
        to: '/mejores-bancos-uruguay',
        labelKey: 'nav.mejoresBancos',
        icon: 'mdi-bank-outline',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'mejores bancos uruguay',
          'peores bancos uruguay',
          'mejor banco uruguay',
          'tier list bancos',
          'ranking bancos uruguay',
          'brou itau santander scotiabank bbva',
          'mercado pago prex astropay takenos',
          'comparar bancos uruguay',
          'que banco elegir uruguay',
          'reseñas bancos uruguay',
        ],
      },
      {
        to: '/descuentos-con-tarjeta-uruguay',
        labelKey: 'nav.descuentosTarjeta',
        icon: 'mdi-sale',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'descuentos con tarjeta uruguay',
          'descuentos bancos uruguay',
          'beneficios tarjetas uruguay',
          'mapa de descuentos',
          'descuentos itau brou santander bbva scotiabank oca prex mercado pago',
          'promociones tarjeta credito debito',
          'donde tengo descuento con mi tarjeta',
          'bankos uruguay',
          'reintegros beneficios comercios',
        ],
      },
      {
        to: '/descuento-de-iva-con-tarjeta-uruguay',
        labelKey: 'nav.descuentoIvaTarjeta',
        icon: 'mdi-receipt-text-check-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'descuento de iva con tarjeta',
          'descuento iva restaurante tarjeta',
          '9 puntos de iva',
          'dos puntos de iva debito',
          'rebaja de iva ley 19210',
          'iva gastronomia uruguay',
          'ley 17934 iva tarjeta',
          'iva minimo 7.38',
          'iva turistas uruguay',
          'iva cero hoteles no residentes',
        ],
      },
      {
        // Lo que consigue acá una tarjeta emitida FUERA de Uruguay: el IVA cero de temporada a no
        // residentes (por decreto) y los descuentos que un banco les da a sus clientes de otros
        // países. Aparte del mapa, que pregunta por tarjetas uruguayas. La lista de comercios sale
        // del snapshot diario de Tengui, por eso `fresh`.
        to: '/descuentos-tarjetas-extranjeras-uruguay',
        labelKey: 'nav.descuentosTarjetaExtranjera',
        icon: 'mdi-earth',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'descuentos tarjeta extranjera uruguay',
          'iva cero tarjeta extranjera',
          'iva cero no residentes uruguay',
          'descuento restaurantes uruguay turistas',
          'tarjeta de credito argentina en uruguay',
          'scotiabank beneficios internacionales uruguay',
          'beneficios scotiabank chile peru mexico en uruguay',
          'decreto 271/026 iva',
        ],
      },
      {
        to: '/que-banco-tiene-mas-descuentos-uruguay',
        labelKey: 'nav.bancoMasDescuentos',
        icon: 'mdi-chart-bar',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'que banco tiene mas descuentos uruguay',
          'que tarjeta tiene mas descuentos',
          'comparar descuentos bancos uruguay',
          'mejor banco para descuentos',
          'analisis descuentos bancos',
          'descuentos por rubro supermercado gastronomia',
          'credito o debito descuentos',
          'que banco elegir descuentos',
        ],
      },
      {
        to: '/apps-de-beneficios-uruguay',
        labelKey: 'nav.appsBeneficios',
        icon: 'mdi-ticket-percent-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'apps de beneficios uruguay',
          'programas de fidelidad uruguay',
          'club de beneficios uruguay',
          'tarjeta de puntos uruguay',
          'puntos supermercado uruguay',
          'ta-ta plus puntos',
          'programa puntos tienda inglesa',
          'tarjeta mas disco devoto geant',
          'farmacard farmashop farmapuntos',
          'ancapuntos ducsa',
          'pedidosya plus precio',
          'socio espectacular',
          'abono cultural bps jubilados',
          'club movistar movis',
          'beneficios antel 2x1 cine',
          'club el pais',
          'apps de descuentos uruguay',
        ],
      },
      {
        to: '/alternativa-a-bankos-uruguay',
        labelKey: 'nav.alternativaBankos',
        icon: 'mdi-scale-balance',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'bankos',
          'bankos uruguay',
          'bankos app',
          'alternativa a bankos',
          'bankos web',
          'app de descuentos uruguay',
          'descuentos con tarjeta sin instalar app',
          'bankos vs',
        ],
      },
      {
        to: '/tarjetas-de-socio-uruguay',
        labelKey: 'nav.tarjetasSocio',
        icon: 'mdi-card-account-details-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'tarjetas de socio uruguay',
          'club el pais beneficios',
          'tarjeta de beneficios uruguay',
          'club de shopping uruguay',
          'socio espectacular',
          'ancapuntos',
          'tarjeta de descuentos sin banco',
          'programas de fidelidad uruguay',
          'como sacar la tarjeta del club',
          'descuentos sin tarjeta de credito',
        ],
      },
      {
        to: '/tarjetas-de-credito-uruguay',
        labelKey: 'nav.tarjetas',
        icon: 'mdi-credit-card-multiple-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'tarjetas de credito uruguay',
          'puntos tarjeta',
          'beneficios tarjeta',
          'itau volar',
          'scotia puntos',
          'brou recompensa',
          'oca metraje',
          'mejor tarjeta',
          'ranking tarjetas',
          'millas',
        ],
      },
      {
        to: '/tarjetas-de-debito-uruguay',
        labelKey: 'nav.tarjetasDebito',
        icon: 'mdi-credit-card-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'tarjetas de debito uruguay',
          'mejor tarjeta de debito',
          'mejor tarjeta para comprar en dolares',
          'tier list tarjetas',
          'tarjeta prepaga',
          'prex',
          'oca blue',
          'midinero',
        ],
      },
      {
        to: '/comprar-en-dolares-con-tarjeta-uruguay',
        labelKey: 'nav.usdPurchase',
        icon: 'mdi-calculator-variant-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'comprar en dolares uruguay',
          'prex comision',
          'prex compra exterior',
          'oca comision dolares',
          'pagar juegos online uruguay',
          'comprar en steam uruguay',
          'comision compra internacional',
          'pagar en dolares con tarjeta',
          'tarjeta prepaga dolares',
        ],
      },
      {
        // El que no cobra sueldo en un banco (independiente, freelancer del exterior, estudiante,
        // informal) llega preguntando si hay tarjeta "sin recibo". Va pegado al ranking de débito
        // porque la mitad de la respuesta es ese ranking: qué débito sacás sin sueldo y cuántos
        // descuentos valen con él. La otra mitad, el crédito con certificado, RUT o garantía.
        to: '/tarjetas-sin-recibo-de-sueldo-uruguay',
        labelKey: 'nav.tarjetasSinRecibo',
        icon: 'mdi-card-account-details-star-outline',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'tarjeta sin recibo de sueldo',
          'tarjeta de credito sin recibo de sueldo uruguay',
          'tarjeta con beneficios sin sueldo',
          'tarjeta para monotributista',
          'tarjeta de credito independiente uruguay',
          'tarjeta para freelancer uruguay',
          'tarjeta para estudiantes uruguay',
          'oca blue metros',
          'cuenta bancaria sin sueldo',
          'descuentos con debito',
          'certificado de ingresos tarjeta',
          'tarjeta solo con cedula',
        ],
      },
      {
        to: '/limite-de-efectivo-uruguay',
        labelKey: 'nav.limiteEfectivo',
        icon: 'mdi-cash-lock',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'limite de efectivo uruguay',
          'hasta cuanto puedo pagar en efectivo uruguay',
          'ley de inclusion financiera efectivo',
          'ley 19210 articulo 35',
          'pagar un auto en efectivo uruguay',
          'comprar una casa en efectivo uruguay',
          'tope efectivo 200000 UI',
          'ley 20469 efectivo',
          'multa pagar en efectivo uruguay',
          'dolares en efectivo limite uruguay',
        ],
      },
      {
        // El único instrumento de pago uruguayo del que el sitio no decía nada: aparecía nombrado
        // de paso en `/prestamos-p2p-uruguay` (el descuento de cheques) y en ningún lado se
        // contestaba la pregunta de plazo, que es la que llega primero. Va en esta sección porque
        // el cheque vive atado a la cuenta corriente: rebota uno y el banco te suspende TODAS las
        // cuentas seis meses, y a la segunda las cierra el BCU.
        to: '/cheques-uruguay',
        labelKey: 'nav.cheques',
        icon: 'mdi-checkbook',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cheques uruguay',
          'cuanto tiempo tengo para cobrar un cheque',
          'plazo de presentacion de un cheque',
          'cheque de pago diferido uruguay',
          'cheque sin fondos uruguay',
          'me reboto un cheque',
          'cheque cruzado y certificado',
          'cheque en garantia es delito',
          'ley de cheques uruguay',
          'decreto ley 14412',
        ],
      },
      {
        to: '/cuenta-remunerada-uruguay',
        labelKey: 'nav.cuentaRemunerada',
        icon: 'mdi-chart-line',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cuenta remunerada uruguay',
          'rendimientos mercado pago uruguay',
          'inversion violeta prex',
          'rendimiento del saldo',
          'interes por tener plata en la cuenta',
          'que rinde la plata quieta',
          'billetera que paga interes uruguay',
          'fondo de liquidez inmediata',
          'bind ahorro pesos',
          'plazo fijo vs rendimiento diario',
        ],
      },
      {
        to: '/conviene-pasar-dolares-a-pesos-uruguay',
        labelKey: 'nav.dolaresAPesosRinden',
        icon: 'mdi-swap-horizontal-circle-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'conviene pasar dolares a pesos',
          'pasar dolares a pesos para que rindan',
          'inversion violeta dolares',
          'rendimientos mercado pago dolares',
          'spread ida y vuelta dolar',
          'dolar de equilibrio',
          'calculadora rendimiento prex',
          'carry trade uruguay',
        ],
      },
      {
        to: '/conviene-pagar-todo-con-credito-uruguay',
        labelKey: 'nav.pagarTodoConCredito',
        icon: 'mdi-credit-card-clock-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'pagar todo con tarjeta de credito uruguay',
          'dejar la plata rindiendo y pagar la tarjeta',
          'float tarjeta de credito',
          'descuento iva debito o credito',
          'transferencia prex itau gratis',
          'inversion violeta pagar tarjeta',
          'rendimientos mercado pago pagar tarjeta',
          'conviene pagar con credito o debito uruguay',
        ],
      },
      {
        to: '/cuanto-vale-una-milla-itau-uruguay',
        labelKey: 'nav.millaItau',
        icon: 'mdi-airplane-search',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cuanto vale una milla itau',
          'millas volar itau uruguay',
          'itau volar debito millas',
          'canjear millas itau pasajes',
          'acumular millas con debito uruguay',
          'anualidad itau volar',
          'prex itau millas',
        ],
      },
      {
        to: '/comparativas',
        labelKey: 'nav.comparativas',
        icon: 'mdi-compare-horizontal',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'comparativas',
          'vs',
          'cual conviene',
          'brou vs itau',
          'prex vs mercado pago',
          'comparar bancos',
          'comparar tarjetas',
          'comparar couriers',
          'uno contra uno',
        ],
      },
      {
        to: '/retirar-efectivo-uruguay',
        localized: true,
        labelKey: 'nav.retirar',
        icon: 'mdi-cash-multiple',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: ['retirar', 'efectivo', 'cajero', 'atm', 'turista', 'sacar plata', 'redbrou'],
      },
      {
        to: '/donde-conseguir-monedas-uruguay',
        localized: true,
        labelKey: 'nav.monedas',
        icon: 'mdi-hand-coin-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'monedas',
          'conseguir monedas',
          'cambiar billetes por monedas',
          'sencillo',
          'cambio chico',
          'moneda fraccionaria',
          'canje de monedas',
          'monedas brou',
          'monedas bcu',
          'monedas para comercio',
        ],
      },
    ],
  },
  {
    id: 'credit',
    titleKey: 'search.section.credit',
    blurbKey: 'nav.sectionBlurb.credit',
    icon: 'mdi-credit-card-clock-outline',
    cluster: 'money',
    entries: [
      {
        to: '/mejores-prestamos-uruguay',
        labelKey: 'nav.mejoresPrestamos',
        icon: 'mdi-trophy-outline',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'mejores prestamos uruguay',
          'donde pedir un prestamo',
          'prestamos sin clearing',
          'prestamos estando en el clearing',
          'prestamos con clearing uruguay',
          'prestamos rapidos uruguay',
          'prestamos urgentes',
          'prestamos online uruguay',
          'prestamos para jubilados',
          'que financiera es mejor',
          'tier list prestamos',
          'ranking prestamos uruguay',
          'prestamos anda creditel pronto',
        ],
      },
      {
        to: '/prestamos-uruguay',
        labelKey: 'nav.prestamos',
        icon: 'mdi-hand-coin-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'prestamo',
          'prestamos',
          'credito',
          'creditos',
          'financiamiento',
          'cuota',
          'loan',
          'plata prestada',
        ],
      },
      {
        // La pidió la cola de demanda: «cuando empiezan los préstamos para jubilados en el brou»
        // traía foros arriba en el SERP, y el préstamo social del BPS —el que más jubilados toman—
        // no aparecía en ninguna página del sitio. El ángulo propio: las tablas de cuotas del BPS y
        // del BROU no miden lo mismo (la del banco trae IVA y un mes de diferimiento), y el tope de
        // cuota del BPS es uno en la ficha (45 %) y otro en su reglamento (40 %).
        to: '/prestamos-para-jubilados-uruguay',
        labelKey: 'nav.prestamosJubilados',
        icon: 'mdi-human-cane',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'prestamos para jubilados',
          'prestamos para jubilados brou',
          'cuando empiezan los prestamos para jubilados en el brou',
          'prestamos para pasivos brou',
          'prestamo social bps',
          'prestamos bps jubilados y pensionistas',
          'prestamos para pensionistas',
          'cuanto me pueden descontar de la jubilacion',
          'renovacion anticipada prestamo bps',
          'prestamo bps protesis lentes audifonos',
        ],
      },
      {
        to: '/prestamos-p2p-uruguay',
        labelKey: 'nav.prestamosP2p',
        icon: 'mdi-account-switch-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'prestamos peer to peer',
          'p2p lending uruguay',
          'prestamos entre personas',
          'prestapagos',
          'crowdlending',
          'circular 2307',
          'prestar plata con interes',
          'invertir prestando dinero',
          'eappp',
          'financiamiento colectivo',
        ],
      },
      {
        to: '/adelanto-de-efectivo-tarjeta-de-credito',
        labelKey: 'nav.adelantoEfectivo',
        icon: 'mdi-cash-fast',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'adelanto de efectivo',
          'adelanto de efectivo uruguay',
          'avance de efectivo',
          'retiro de efectivo tarjeta de credito',
          'sacar plata con la tarjeta de credito',
          'tasa adelanto de efectivo',
          'intereses retiro efectivo tarjeta',
          'tasa maxima permitida',
          'tope de tasas bcu',
          'ley 18212 usura',
          'comprar cripto con tarjeta uruguay',
          'binance p2p uruguay',
          'quasi cash mcc 6051',
        ],
      },
      {
        to: '/sala-vip-aeropuerto-uruguay',
        labelKey: 'nav.salaVipAeropuerto',
        icon: 'mdi-sofa-single-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'sala vip aeropuerto',
          'sala vip carrasco',
          'sala vip uruguay',
          'como entrar a la sala vip',
          'priority pass uruguay',
          'loungekey uruguay',
          'visa airport companion',
          'mastercard airport experiences',
          'dragonpass',
          'aeropuertos vip club',
          'sala vip punta del este',
          'sala vip arribos',
          'tarjeta con sala vip',
          'lounge aeropuerto montevideo',
        ],
      },
      {
        to: '/conviene-comprar-en-cuotas',
        labelKey: 'nav.cuotasOContado',
        icon: 'mdi-calendar-multiple-check',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'conviene comprar en cuotas',
          'cuotas o contado',
          'pagar contado o en cuotas',
          '24 cuotas sin recargo',
          'cuotas sin interes conviene',
          'financiar celular uruguay',
          'invertir en vez de pagar contado',
          'precio contado vs financiado',
          'tasa implicita cuotas',
          'antel pce ptf',
        ],
      },
      {
        to: '/pagar-cuentas-con-tarjeta',
        labelKey: 'nav.pagarCuentas',
        icon: 'mdi-credit-card-check-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'pagar cuentas con tarjeta',
          'totalnet',
          'pagos totalnet',
          'pagar ute con tarjeta',
          'pagar patente con tarjeta',
          'juntar puntos',
          'millas',
          'debito automatico',
        ],
      },
      {
        to: '/ley-de-usura-uruguay',
        labelKey: 'nav.leyUsura',
        icon: 'mdi-percent-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'ley usura uruguay',
          'ley 18212',
          'tasa maxima legal uruguay',
          'topes de interes bcu',
          'intereses usurarios',
          'usura civil',
          'usura penal uruguay',
          'credito de nomina tope',
          'me cobraron intereses de mas',
          'caducidad intereses moratorios',
        ],
      },
      {
        to: '/salir-del-clearing',
        labelKey: 'nav.salirClearing',
        icon: 'mdi-account-alert-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'salir del clearing',
          'clearing de informes',
          'central de riesgos bcu',
          'consultar deuda bcu',
          'cuanto tiempo quedo en el clearing',
          'habeas data',
          'usura',
          'salir de deudas',
          'plan de deudas',
          'estoy en el clearing',
        ],
      },
      {
        to: '/saldar-deudas-uruguay',
        labelKey: 'nav.saldarDeudas',
        icon: 'mdi-handshake-outline',
        keywords: [
          'saldar deudas',
          'chaudeudas',
          'mideuda',
          'negociar deuda',
          'quita',
          'recuperadora',
          'prescripción',
          'refinanciar deuda',
          'historial crediticio',
        ],
        priority: 0.7,
        changefreq: 'monthly',
      },
      {
        // La familia de deuda contestaba qué hacer DESPUÉS de deber (clearing, quita, prescripción)
        // y nunca la pregunta que llega primero cuando intiman a alguien: si le pueden tocar el
        // sueldo. La respuesta —inembargable salvo dos excepciones— vive acá, con el artículo.
        to: '/embargo-de-sueldo-uruguay',
        labelKey: 'nav.embargoSueldo',
        icon: 'mdi-cash-lock',
        keywords: [
          'embargo de sueldo',
          'me pueden embargar el sueldo',
          'retencion de haberes',
          'cuanto me pueden descontar del sueldo',
          'bienes inembargables',
          'articulo 381 cgp',
          'ley 17829',
          'embargo por pension alimenticia',
          'embargo jubilacion',
          'descuento en el recibo de sueldo',
        ],
        priority: 0.7,
        changefreq: 'monthly',
      },
      {
        // El otro lado del mostrador de `/embargo-de-sueldo-uruguay`: esa página contesta cuánto te
        // pueden descontar, y ninguna contestaba cuánto ES la cuota. Va en esta sección y no en una
        // de familia porque la palanca que casi nadie conoce es financiera: inscripto en el
        // registro de deudores alimentarios morosos, ningún banco puede darte crédito, abrirte
        // cuenta ni emitirte tarjeta (Ley 18.244 art. 2).
        to: '/pension-alimenticia-uruguay',
        labelKey: 'nav.pensionAlimenticia',
        icon: 'mdi-account-child-outline',
        keywords: [
          'pension alimenticia',
          'cuanto es la pension alimenticia',
          'que porcentaje del sueldo es la pension alimenticia',
          'pension alimenticia hasta que edad',
          'no me pasa la pension',
          'deudor alimentario moroso',
          'registro de deudores alimentarios',
          'alimentos codigo de la ninez',
          'ley 17957',
          'ley 18244',
        ],
        priority: 0.7,
        changefreq: 'monthly',
      },
      {
        to: '/prestamo-sin-recibo-de-sueldo-uruguay',
        labelKey: 'nav.prestamoSinRecibo',
        icon: 'mdi-cash-fast',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'prestamos sin recibo de sueldo',
          'prestamo sin recibo de sueldo uruguay',
          'prestamo para independientes',
          'prestamo monotributista',
          'prestamo solo con cedula',
          'certificado de ingresos contador prestamo',
          'prestamo unipersonal',
          'prestamo sin comprobante de ingresos',
        ],
      },
      {
        to: '/historial-tasas-prestamos-uruguay',
        labelKey: 'nav.rateHistory',
        icon: 'mdi-chart-timeline-variant',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'historial tasas prestamos',
          'historico tasas de interes uruguay',
          'cuanto subio la tasa de prestamos',
          'evolucion tasas prestamos',
          'topes de usura historico',
          'tasas medias bcu historico',
        ],
      },
    ],
  },
  {
    id: 'invest',
    titleKey: 'search.section.invest',
    blurbKey: 'nav.sectionBlurb.invest',
    icon: 'mdi-finance',
    cluster: 'money',
    entries: [
      {
        to: '/inversiones-uruguay',
        labelKey: 'nav.inversiones',
        icon: 'mdi-chart-areaspline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'inversion',
          'inversiones',
          'invertir',
          'ahorro',
          'fci',
          'bonos',
          'cripto',
          'plazo fijo',
          'afap',
          'broker',
          'gletir',
          'gletir global',
        ],
      },
      {
        // Va con las inversiones y no con la vivienda: contesta «dónde pongo la plata», y el tema de
        // vivienda ya está en su tope de páginas (sectionPicks.test.ts). Desde el directorio de ventas
        // se llega igual.
        to: '/oportunidades-compra-para-alquilar-uruguay',
        labelKey: 'nav.rentDeals',
        icon: 'mdi-key-chain-variant',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'comprar para alquilar uruguay',
          'invertir en propiedades para alquilar',
          'rentabilidad alquiler uruguay',
          'apartamentos para inversion montevideo',
          'comprar apartamento para renta',
          'roi alquiler',
          'cuanto rinde alquilar un apartamento',
        ],
      },
      {
        to: '/apartamentos-en-pozo-uruguay',
        labelKey: 'nav.presaleHomes',
        icon: 'mdi-crane',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'apartamentos en pozo',
          'comprar en pozo uruguay',
          'apartamentos en construccion montevideo',
          'invertir en pozo',
          'proyectos inmobiliarios uruguay',
          'gastos de ocupacion',
          'vivienda promovida',
        ],
      },
      {
        to: '/panel-inmobiliario',
        labelKey: 'nav.propertyPanelPage',
        icon: 'mdi-home-analytics',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'panel inmobiliario',
          'panel para inmobiliarias',
          'seguir mis propiedades',
          'mi propiedad no se alquila',
          'mi casa no se vende',
          'competencia inmobiliaria',
          'software para inmobiliarias',
        ],
      },
      {
        // La deuda del BCU en pesos: el sitio la nombraba en prosa en cinco páginas y ninguna
        // decía a qué tasa cortó la última licitación ni cuándo es la próxima. La tasa la lee
        // `currency-lrm` de la planilla oficial del BCU dos veces por día.
        to: '/letras-de-regulacion-monetaria-uruguay',
        labelKey: 'nav.letrasRegulacionMonetaria',
        icon: 'mdi-bank-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'letras de regulacion monetaria',
          'tasas lrm uruguay',
          'lrm bcu',
          'licitacion lrm',
          'como comprar letras de regulacion monetaria',
          'letras del bcu',
          'proxima licitacion bcu',
          'lrm o plazo fijo',
          'lrm pagan irpf',
          'notas del tesoro en ui',
        ],
      },
      {
        to: '/declaracion-de-irpf-uruguay',
        labelKey: 'nav.declaracionIrpf',
        icon: 'mdi-file-document-edit-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'declaracion jurada irpf',
          'tengo que declarar irpf',
          'quienes estan obligados irpf',
          'formulario 1102',
          'formulario 1103',
          'formulario 3100',
          'devolucion de irpf cuando cobro',
          'irpf dos empleadores',
          'multa por mora dgi',
          'campaña irpf',
        ],
      },
      {
        to: '/prescripcion-de-deudas-con-el-estado-uruguay',
        labelKey: 'nav.prescripcionDeudas',
        icon: 'mdi-calendar-remove-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'prescripcion de deudas dgi',
          'prescriben las deudas con el estado',
          'articulo 38 codigo tributario',
          'prescribe la patente',
          'deuda de patente vieja',
          'contribucion inmobiliaria prescripcion',
          'deuda vieja con dgi',
          'prescripcion a peticion de parte',
        ],
      },
      {
        // La página de al lado separa los tres regímenes de prescripción y al llegar al privado
        // —el que más se pregunta— sólo podía decir «plazos distintos según el título», porque el
        // plazo no estaba en ninguna parte del sitio. Esta lo contesta: los dos relojes del Código
        // Civil (ejecutar y acción personal) más el del vale, que es el documento que se firma en
        // una financiera y prescribe antes que los dos.
        to: '/prescripcion-de-deudas-privadas-uruguay',
        labelKey: 'nav.prescripcionDeudasPrivadas',
        icon: 'mdi-file-clock-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cuando prescribe una deuda',
          'prescripcion de deudas privadas uruguay',
          'prescripcion deuda tarjeta de credito',
          'prescripcion de un vale o pagare',
          'articulo 1216 codigo civil',
          'articulo 1217 codigo civil',
          'deuda vieja estudio de cobranza',
          'prescribe una deuda con el banco',
        ],
      },
      {
        to: '/impuestos-inversiones-uruguay',
        labelKey: 'nav.impuestosInversiones',
        icon: 'mdi-file-percent-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'impuesto a las ganancias',
          'impuesto a las ganancias uruguay',
          'irpf inversiones',
          'irpf categoria 1',
          'rentas de capital',
          'impuestos cripto uruguay',
          'impuestos broker exterior',
          'residencia fiscal uruguay',
          'tax holiday uruguay',
          // `impuesto al patrimonio` se fue de acá el 2026-11-01: ahora lo contesta
          // `/guias/impuesto-al-patrimonio-uruguay`, que lo tiene en el título. Dejarlo como
          // keyword de esta página —que habla del impuesto a las RENTAS— la hacía ganar la consulta
          // por el bono de 30 puntos de `scoreDocs` contra la que la contesta de verdad, que es la
          // canibalización que `seoTitleBudget.test.ts` mide para el directorio de páginas.
          'irnr',
          'declaracion jurada irpf',
        ],
      },
      {
        to: '/invertir-en-proyectos-uruguayos',
        labelKey: 'nav.proyectos',
        icon: 'mdi-sprout-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'proyectos uruguayos',
          'crowdfunding uruguay',
          'crowder',
          'obligaciones negociables',
          'fideicomiso',
          'agro',
          'forestacion',
          'startups uruguay',
          'economia real',
          'invertir local',
        ],
      },
      {
        // La otra mitad de la cuenta de la calculadora de sueldo líquido: lo que paga el que paga.
        // «aporte patronal» aparecía suelto en tres páginas y el número no estaba en ninguna; hay
        // que sumar cuatro páginas del BPS para armarlo (utils/employerCost.ts).
        to: '/cuanto-cuesta-un-empleado-uruguay',
        labelKey: 'nav.cuantoCuestaUnEmpleado',
        icon: 'mdi-account-hard-hat',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cuanto cuesta un empleado uruguay',
          'costo de contratar un empleado uruguay',
          'aportes patronales uruguay',
          'aporte patronal bps',
          'cuanto le cuesta al empleador un sueldo',
          'costo laboral uruguay',
          'fonasa patronal',
          'fondo de reconversion laboral',
          'fondo de garantia de creditos laborales',
          'tomar un empleado en planilla',
        ],
      },
      {
        to: '/que-empresa-abrir-uruguay',
        labelKey: 'nav.queEmpresaAbrir',
        icon: 'mdi-store-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'que empresa abrir uruguay',
          'monotributo o unipersonal',
          'abrir sas uruguay',
          'literal e',
          'formalizar emprendimiento',
          'unipersonal',
          'srl',
          'sociedad de hecho',
          'monotributo social mides',
          'irpf servicios personales',
        ],
      },
      {
        // Lo que sale registrar la marca del emprendimiento, que no estaba escrito en ninguna
        // página: ni «marca registrada» ni «propiedad industrial» ni «DNPI» aparecían en el repo.
        // El ángulo propio es que NO HAY un precio del trámite —la tasa se cobra por clase de Niza y
        // la marca con logo sale exactamente 40 % más— y que dos de las tasas que todos los
        // resúmenes listan ya no se cobran: la búsqueda de antecedentes la suprimió el art. 138 de
        // la Ley 19.670 y la publicación en el Boletín no se cobra por la circular 3/2018.
        to: '/registrar-una-marca-uruguay',
        labelKey: 'nav.registrarMarca',
        icon: 'mdi-trademark',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'registrar una marca uruguay',
          'cuanto sale registrar una marca',
          'tasas dnpi marcas',
          'marca registrada uruguay',
          'clasificacion de niza',
          'renovar una marca uruguay',
          'oposicion de marca uruguay',
          'ley 17011 marcas',
          'propiedad industrial uruguay',
        ],
      },
      {
        to: '/facturar-en-monotributo-uruguay',
        labelKey: 'nav.facturarMonotributo',
        icon: 'mdi-receipt-text-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'facturar monotributo',
          'talonario monotributo',
          'talonario de facturas dgi',
          'factura monotributo social mides',
          'factura electronica monotributo obligatoria',
          'imprenta autorizada dgi',
          'constancia impresion documentacion',
          'cai talonario uruguay',
          'como facturar emprendimiento uruguay',
          'boleta consumo final monotributo',
          'categorias monotributo 2026',
          'monotributo montos 2026',
          'cuanto se paga de monotributo',
          'monotributo mides cuota',
        ],
      },
      {
        // «Fardos de ropa americana» se vende en redes con cifras de Chile y Argentina, donde ese
        // mercado existe. En Uruguay casi no entra ropa usada importada y lo que se llama «fardo»
        // es un lote cerrado de prendas. La página cuenta de dónde sacan la ropa los feriantes,
        // cuánto deja un lote según lo que se vende, qué es legal (importar ropa usada no está
        // prohibido; revender contrabando sí) y por qué un fardo por courier no cierra.
        to: '/ropa-por-kilo-uruguay',
        labelKey: 'nav.ropaPorKilo',
        icon: 'mdi-tshirt-crew-outline',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'ropa por kilo',
          'ropa por kilo uruguay',
          'fardos de ropa',
          'fardos de ropa uruguay',
          'fardos de ropa americana',
          'importar ropa usada uruguay',
          'ropa usada por kilo montevideo',
          'mayorista de ropa montevideo',
          'donde compran ropa los feriantes',
          'lote de ropa usada',
          'revender ropa',
          'negocio de ropa usada',
          'barrio de los judios mayoristas',
        ],
      },
      {
        to: '/salud-financiera',
        labelKey: 'nav.saludFinanciera',
        icon: 'mdi-heart-pulse',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'salud financiera',
          'finanzas personales',
          'ingresos extra',
          'ganar dinero extra',
          'presupuesto',
          'fondo de emergencia',
          'monotributo',
          'emprender',
          'ahorro personal',
        ],
      },
      {
        to: '/incubadoras-de-empresas-uruguay',
        labelKey: 'nav.startupIncubators',
        icon: 'mdi-sprout-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'incubadora de empresas uruguay',
          'incubadoras uruguay',
          'como entrar a una incubadora',
          'capital semilla uruguay',
          'semilla ande',
          'validacion de ideas de negocio vin',
          'anii emprendimientos innovadores',
          'cie ort',
          'ingenio latu',
          'ithaka ucu',
          'thaleslab',
          'gepian salto',
        ],
      },
      {
        to: '/ideas-de-negocio-para-retomar-uruguay',
        labelKey: 'nav.incubatedIdeas',
        icon: 'mdi-lightbulb-on-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'ideas de negocio uruguay',
          'ideas para emprender uruguay',
          'emprendimientos suspendidos',
          'ideas de negocio con inteligencia artificial',
          'ideas de negocio con poca plata',
          'startups uruguayas que cerraron',
          'que negocio poner en uruguay',
        ],
      },
      {
        to: '/donde-abrir-un-negocio-uruguay',
        labelKey: 'nav.negocioNichosContent',
        icon: 'mdi-store-search-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'donde abrir un negocio',
          'que negocio poner',
          'que negocio falta en mi barrio',
          'nichos de negocio uruguay',
          'negocios rentables uruguay',
          'ideas de negocio por barrio',
          'donde poner una peluqueria',
          'donde abrir una ferreteria',
          'que negocio abrir en el interior',
          'local para negocio',
        ],
      },
      {
        to: '/emprendimiento-de-ropa-uruguay',
        labelKey: 'nav.clothingStart',
        icon: 'mdi-hanger',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'emprendimiento de ropa',
          'vender ropa',
          'ropa por mayor',
          'mayoristas de ropa',
          'ropa argentina para revender',
          'revender ropa',
          'consignación de ropa',
        ],
      },
      {
        to: '/donde-abrir-un-restaurante-uruguay',
        labelKey: 'nav.negocioLocalesContent',
        icon: 'mdi-silverware-variant',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'donde abrir un restaurante',
          'local para restaurante',
          'local para cafeteria',
          'local gastronomico en alquiler',
          'cuanto cuesta abrir un restaurante',
          'poner una pizzeria',
          'abrir un bar',
          'poner una heladeria',
          'local de comida',
          'rotiseria',
        ],
      },
    ],
  },
  {
    id: 'housing',
    titleKey: 'search.section.housing',
    blurbKey: 'nav.sectionBlurb.housing',
    icon: 'mdi-home-city-outline',
    cluster: 'life',
    entries: [
      {
        to: '/alquilar-en-uruguay',
        labelKey: 'nav.alquilar',
        icon: 'mdi-home-search-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'alquilar en uruguay',
          'garantia de alquiler',
          'anda garantia',
          'seguro de fianza porto',
          'cuanto sale alquilar',
          'alquiler por zona',
          'alquiler sin garantia',
          'costo de arranque',
          'estafas alquiler',
        ],
      },
      {
        to: '/primer-alquiler-uruguay',
        localized: true,
        labelKey: 'nav.primerAlquiler',
        icon: 'mdi-home-account',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'primer alquiler uruguay',
          'gastos y tramites para alquilar',
          'garantia cgn',
          'luz agua ute ose',
          'cambio de titularidad',
          'tributo domiciliario',
          'saneamiento',
          'mudanza',
          'casa sin gastos comunes',
        ],
      },
      {
        to: '/analisis-alquileres-uruguay',
        localized: true,
        labelKey: 'nav.rentalAnalysis',
        icon: 'mdi-chart-box-outline',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'alquiler',
          'alquileres',
          'rent',
          'aluguel',
          'analisis alquileres uruguay',
          'precio alquiler por barrio montevideo',
          'mercado de alquileres',
          'estimar precio alquiler',
          'cuanto cobrar alquiler',
          'comparar alquileres por zona',
          'alquiler por metro cuadrado',
          'competencia alquiler vivienda',
          'rental prices montevideo',
          'estimate rent uruguay',
          'preco aluguel por bairro',
          'estimar aluguel uruguai',
        ],
      },
      {
        to: '/evolucion-precio-alquileres-uruguay',
        labelKey: 'nav.rentPriceTrend',
        icon: 'mdi-chart-line',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'evolucion precio alquiler uruguay',
          'cuanto subieron los alquileres',
          'bajan los alquileres montevideo',
          'indice de alquileres uruguay',
          'precio alquiler por barrio evolucion',
          'rent price trend uruguay',
          'evolucao preco aluguel uruguai',
        ],
      },
      {
        to: '/alquileres-uruguay',
        localized: true,
        labelKey: 'nav.alquileres',
        icon: 'mdi-home-city-outline',
        // Updated by a cron and re-indexed often: it is the only page here whose CONTENT changes
        // every hour, which is what `changefreq` is for.
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'alquileres uruguay',
          'alquileres montevideo',
          'buscar alquiler',
          'apartamentos en alquiler',
          'casas en alquiler uruguay',
          'alquiler pocitos',
          'alquiler cordon',
          'monoambiente en alquiler',
          'alquiler barato montevideo',
          'buscador de alquileres',
        ],
      },
      {
        to: '/comparar-portales-de-alquiler-uruguay',
        labelKey: 'nav.portalesAlquiler',
        icon: 'mdi-scale-balance',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'portales de alquiler uruguay',
          'paginas para alquilar en uruguay',
          'donde buscar alquiler uruguay',
          'infocasas o mercado libre',
          'mejor portal de alquiler uruguay',
          'buscar alquiler en todos los portales',
          'alternativa a infocasas',
          'paginas de alquileres montevideo',
        ],
      },
      {
        // El asesor de vivienda: barrios para alquilar o comprar según la plata del hogar, con
        // cuota, gastos de entrada y cómo es cada barrio. Ver docs/app/DONDE_VIVIR.md.
        to: '/donde-vivir-uruguay',
        labelKey: 'nav.housingAdvisor',
        icon: 'mdi-home-search',
        priority: 0.8,
        // Sin respuestas la URL muestra el formulario y las guías: no cambia todos los días.
        changefreq: 'monthly',
        keywords: [
          'donde vivir en montevideo',
          'mejores barrios para vivir en montevideo',
          'que barrio me conviene',
          'alquilar o comprar',
          'cuanto necesito para comprar un apartamento',
          'cuanto tengo que ganar para alquilar',
          'barrios mas seguros montevideo',
        ],
      },
      {
        to: '/alquiler-ideal-uruguay',
        localized: true,
        labelKey: 'nav.rentalFit',
        icon: 'mdi-home-account',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'alquiler ideal uruguay',
          'planificar alquiler',
          'alquiler para mi hogar',
          'presupuesto familiar alquiler',
          'alquiler cerca del trabajo',
          'alquiler cerca del estudio',
          'pareja familia compartir alquiler',
          'teletrabajo vivienda',
        ],
      },
      {
        to: '/barrios-alquileres-uruguay',
        localized: true,
        labelKey: 'nav.rentalZones',
        icon: 'mdi-map-search-outline',
        priority: 0.7,
        changefreq: 'daily',
        keywords: [
          'precio alquiler por barrio',
          'comparar barrios montevideo',
          'mapa alquileres barrios',
          'servicios por barrio',
          'alquiler promedio montevideo',
        ],
      },
      {
        to: '/venta-viviendas-uruguay',
        localized: true,
        labelKey: 'nav.propertySales',
        icon: 'mdi-home-search-outline',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'comprar vivienda uruguay',
          'casas en venta uruguay',
          'apartamentos en venta montevideo',
          'buscar casa para comprar',
          'venta viviendas mapa',
          'inmuebles en venta',
          'comprar apartamento',
        ],
      },
      {
        // currency-contenedores, 26/12/2026. Las cajas, con los mismos datos, están en «Precios y
        // productos» (/contenedores-uruguay).
        to: '/casas-contenedor-uruguay',
        labelKey: 'nav.casasContenedor',
        icon: 'mdi-home-variant-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'casas contenedor',
          'casa contenedor uruguay',
          'casas contenedor precio',
          'casa contenedor 1 dormitorio precio',
          'casa contenedor 2 dormitorios precio',
          'contenedor vivienda',
          'alquiler casa contenedor',
        ],
      },
      {
        to: '/evolucion-precio-viviendas-uruguay',
        labelKey: 'nav.salePriceTrend',
        icon: 'mdi-chart-line',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'evolucion precio vivienda uruguay',
          'precio metro cuadrado montevideo evolucion',
          'bajan los precios de las casas uruguay',
          'precio apartamentos en venta tendencia',
          'home prices uruguay trend',
          'evolucao preco imoveis uruguai',
        ],
      },
      {
        to: '/terrenos-en-venta-uruguay',
        labelKey: 'nav.landForSale',
        icon: 'mdi-terrain',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'terrenos en venta uruguay',
          'terreno en venta',
          'comprar terreno uruguay',
          'chacras en venta',
          'campos en venta uruguay',
          'precio por metro cuadrado terreno',
          'precio por hectarea campo',
          'terrenos baratos cerca del mar',
          'land for sale uruguay',
          'terrenos a venda uruguai',
        ],
      },
      {
        to: '/oportunidades-terrenos-uruguay',
        labelKey: 'nav.landOpportunities',
        icon: 'mdi-map-marker-star-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'oportunidades terrenos uruguay',
          'terrenos baratos uruguay',
          'terrenos por debajo de los parecidos',
          'terreno para construir y alquilar',
          'invertir en terrenos uruguay',
          'zonas que crecen uruguay terrenos',
        ],
      },
      {
        to: '/inmobiliarias-uruguay',
        localized: true,
        labelKey: 'nav.realEstateAgencies',
        icon: 'mdi-office-building-outline',
        priority: 0.7,
        changefreq: 'daily',
        keywords: [
          'inmobiliarias uruguay',
          'directorio inmobiliarias',
          'contacto inmobiliaria',
          'agencias inmobiliarias montevideo',
          'avisos de inmobiliarias',
          'telefono inmobiliaria',
        ],
      },
      {
        to: '/oportunidades-inmobiliarias-uruguay',
        localized: true,
        labelKey: 'nav.propertyOpportunities',
        icon: 'mdi-home-search-outline',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'oportunidades inmobiliarias uruguay',
          'alquiler bajo precio comparable',
          'casas en venta oportunidades',
          'apartamentos por debajo de la mediana',
          'comparar precios viviendas',
          'alquiler gastos comunes oportunidad',
        ],
      },
      {
        to: '/por-que-no-baja-el-alquiler-uruguay',
        labelKey: 'nav.porQueNoBajaAlquiler',
        icon: 'mdi-city-variant-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'por que no baja el alquiler',
          'viviendas vacias uruguay',
          'viviendas desocupadas censo 2023',
          'vivienda promovida ley 18795',
          'quien vive en los edificios nuevos',
          'se construye y no baja el alquiler',
          'vacancia montevideo maldonado',
          'exoneracion irpf alquiler 10 años',
          'comprar para alquilar uruguay',
          'burbuja inmobiliaria uruguay',
        ],
      },
      {
        // El otro régimen de alquiler, el que no es el de vivienda permanente. Todo el racimo de
        // alquiler de este archivo habla del contrato común; el de temporada tiene plazo máximo,
        // desalojo propio y hasta una excepción para pactar en moneda extranjera, y la norma que lo
        // define hoy —la Ley 20.352, de setiembre de 2024— no aparecía en ninguna página: su único
        // rastro era un párrafo al pie de la calculadora de costo de vida.
        to: '/alquiler-de-temporada-uruguay',
        labelKey: 'nav.alquilerDeTemporada',
        icon: 'mdi-beach',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'alquiler de temporada uruguay',
          'contrato de alquiler por temporada',
          'alquiler temporada punta del este',
          'alquilar por temporada requisitos',
          'ley 20352 alojamiento turistico',
          'registro de operadores turisticos mintur',
          'desalojo alquiler de temporada',
          'alquiler por temporada en dolares',
          'airbnb uruguay hay que registrarse',
          'cuantos dias dura un alquiler de temporada',
        ],
      },
      {
        // El número que decide cuánto sube el alquiler en el aniversario del contrato, y que no
        // estaba en ninguna página: el art. 15 del Decreto-Ley 14.219 manda multiplicar por la
        // MENOR de dos variaciones de doce meses, el Poder Ejecutivo lo publica en un decreto por
        // mes y la serie no existe junta en ningún lado — hay que ir decreto por decreto. El art. 3
        // además habilita al inquilino a optar por este coeficiente cuando el aumento pactado lo
        // supera, y eso no aparecía escrito en el sitio.
        to: '/coeficiente-de-reajuste-de-alquileres-uruguay',
        labelKey: 'nav.coeficienteReajusteAlquileres',
        icon: 'mdi-home-percent-outline',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'coeficiente de reajuste de alquileres',
          'cra alquileres uruguay',
          'reajuste de alquiler uruguay',
          'aumento de alquiler uruguay',
          'cuanto me pueden aumentar el alquiler',
          'unidad reajustable de alquileres',
          'ura uruguay',
          'decreto ley 14219 articulo 15',
          'coeficiente alquileres octubre 2026',
          'ajuste anual del alquiler uruguay',
        ],
      },
      {
        to: '/comprar-o-alquilar-uruguay',
        labelKey: 'nav.comprarOAlquilar',
        icon: 'mdi-home-search-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'comprar o alquilar uruguay',
          'conviene comprar con credito hipotecario',
          'cuota vs alquiler',
          'calculadora credito hipotecario uruguay',
          'costo de oportunidad anticipo',
          'gastos de escrituracion cuanto tardo en cubrirlos',
          'primera cuota casi todo interes',
          'me conviene comprar o seguir alquilando',
          'bhu conviene o no',
        ],
      },
      {
        to: '/alquilar-sin-recibo-de-sueldo',
        labelKey: 'nav.alquilarSinRecibo',
        icon: 'mdi-file-document-alert-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'alquilar sin recibo de sueldo',
          'garantia de alquiler independiente',
          'garantia alquiler monotributista',
          'certificado de ingresos contador alquiler',
          'alquilar siendo freelance uruguay',
          'fga fondo de garantia de alquileres',
          'alquilar sin sueldo montevideo',
        ],
      },
      {
        // El costo de la garantía en sí, que las tres páginas de alquiler de al lado daban por
        // sabido. Va acá porque la pregunta llega junto con "sin recibo" y "en clearing", y porque
        // el ángulo propio es el mismo de /elecciones-bps-2026: los topes del Estado están en UR y
        // ninguna fuente oficial los publica en pesos; el sitio tiene la UR del día.
        to: '/garantia-de-alquiler-uruguay',
        labelKey: 'nav.garantiaAlquiler',
        icon: 'mdi-shield-home-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'garantia de alquiler uruguay',
          'cuanto cuesta la garantia de alquiler',
          'garantia de alquiler anda',
          'fondo de garantia de alquiler',
          'garantia de alquiler contaduria general de la nacion',
          'garantia de alquiler para jovenes',
          'alquilar sin garantia uruguay',
          'ley 19889 arrendamiento sin garantia',
          'requisitos garantia de alquiler anv',
          'tope de alquiler fga ur',
        ],
      },
      {
        // La pregunta que sigue a las tres de al lado: quien no llega al alquiler con su ingreso no
        // pregunta por otra garantía, pregunta si el Estado pone algo. La palabra «subsidio de
        // alquiler» no aparecía en NINGÚN archivo del sitio.
        //
        // Va al lado de la garantía porque es la confusión que hay que deshacer: la garantía
        // respalda un contrato privado y este programa es una vivienda pública con subsidio
        // adentro, a la que se entra por llamado y sorteo. El ángulo propio es el mismo lever de
        // `/cooperativas-de-vivienda-uruguay` y `/garantia-de-alquiler-uruguay` —los topes del MVOT
        // están sólo en UR y el sitio tiene la UR del día; la propia ficha manda a buscar la UR a
        // la DGI— más uno nuevo: la tabla general NO es la que rige, y el único llamado publicado
        // pidió 13 UR de alquiler donde la ficha topea en 10.
        to: '/subsidio-de-alquiler-uruguay',
        labelKey: 'nav.subsidioAlquiler',
        icon: 'mdi-home-heart',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'subsidio de alquiler uruguay',
          'abriendo puertas alquiler mvot',
          'subsidio de alquiler mvot requisitos',
          'como pedir subsidio de alquiler',
          'llamado alquiler mvot',
          'alquiler social uruguay',
          'vivienda publica en alquiler uruguay',
          'tope de alquiler en ur mvot',
          'ingresos para subsidio de alquiler',
          'subsidio de alquiler para jovenes uruguay',
        ],
      },
      {
        // El otro lado del contrato: `/garantia-de-alquiler-uruguay` contesta qué se firma al
        // entrar, y nada contestaba qué pasa al dejar de pagar. La respuesta vivía en dos renglones
        // de un acordeón de `/alquilar-en-uruguay`, donde quien busca "desalojo por falta de pago"
        // no entra. El ángulo propio son los DOS regímenes: cuál te rige lo decide tu contrato (las
        // cinco condiciones del art. 421 de la Ley 19.889), no la deuda, y los plazos no se parecen.
        to: '/desalojo-de-alquiler-uruguay',
        labelKey: 'nav.desalojoAlquiler',
        icon: 'mdi-home-alert-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'desalojo uruguay',
          'desalojo por falta de pago uruguay',
          'cuanto tarda un desalojo uruguay',
          'plazo de desalojo uruguay',
          'me quieren desalojar uruguay',
          'lanzamiento desalojo uruguay',
          'intimacion de pago alquiler uruguay',
          'mal pagador alquiler uruguay',
          'ley 14219 desalojo',
          'desalojo arrendamiento sin garantia luc',
        ],
      },
      {
        // La regla PROPIA del alquiler, que no es la del tope general de efectivo: otro artículo,
        // otra unidad (BPC al año, no UI por operación) y otra consecuencia. El ángulo es la cadena
        // de derogación que nadie publica: la obligación de cobrar por banco la creó el art. 39 de
        // la Ley 19.210, la borró el art. 224 de la LUC en 2020, y el Decreto 264/015 que la
        // reglamentaba sigue publicado sin nota de derogación mientras el reglamento del IRPF
        // (Decreto 148/007 art. 14) todavía lo nombra. Ni "es obligatorio" ni "el decreto no
        // existe" son ciertos, y las dos respuestas circulan.
        to: '/pagar-el-alquiler-en-efectivo-uruguay',
        labelKey: 'nav.pagoDelAlquiler',
        icon: 'mdi-cash-sync',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'pagar el alquiler en efectivo uruguay',
          'es obligatorio pagar el alquiler por transferencia',
          'alquiler en efectivo uruguay',
          'ley 19210 articulo 39 derogado',
          'decreto 264/015 alquileres',
          'multa por cobrar el alquiler en efectivo',
          'como probar el pago del alquiler',
          'recibo de alquiler uruguay',
          'acreditacion en cuenta alquiler',
          '40 bpc alquiler',
        ],
      },
      {
        to: '/deuda-de-gastos-comunes-uruguay',
        labelKey: 'nav.gastosComunes',
        icon: 'mdi-home-percent-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'ley gastos comunes uruguay',
          'prescripcion gastos comunes uruguay',
          'deuda de gastos comunes',
          'gastos comunes titulo ejecutivo',
          'interes gastos comunes',
          'quien paga el ascensor planta baja',
          'comprar apartamento con deuda de gastos comunes',
          'propiedad horizontal uruguay',
          'decreto ley 14560',
          'no pago gastos comunes que pasa',
        ],
      },
      {
        // El OTRO impuesto del mismo padrón, y el que explica por qué no existe "la tasa del país":
        // la contribución urbana y suburbana la fija cada intendencia (Constitución, art. 297, num.
        // 1.º), así que hay diecinueve escalas. Va pegada a Primaria porque la pregunta que llega es
        // la misma —qué le corresponde pagar a quién por una vivienda— y porque las dos salen del
        // mismo valor de Catastro.
        to: '/contribucion-inmobiliaria-uruguay',
        labelKey: 'nav.contribucionInmobiliaria',
        icon: 'mdi-home-city',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'contribucion inmobiliaria uruguay',
          'contribucion inmobiliaria montevideo',
          'contribucion inmobiliaria 2026',
          'como se calcula la contribucion inmobiliaria',
          'alicuota contribucion inmobiliaria montevideo',
          'pagar contribucion inmobiliaria montevideo',
          'contribucion inmobiliaria en 12 cuotas',
          'quien paga la contribucion inmobiliaria',
          'tasa general montevideo quien la paga',
          'valor imponible contribucion inmobiliaria',
        ],
      },
      {
        // El dato del que cuelgan las dos páginas de al lado y que ninguna contestaba: las dos
        // dicen que el impuesto se calcula sobre el valor que fija Catastro, y en ninguna de las
        // 208 páginas se decía cómo mirarlo. Va entre las dos, porque es su insumo.
        //
        // El ángulo propio es el de `/elecciones-bps-2026` y `/garantia-de-alquiler-uruguay`: la
        // tasa catastral está fijada en UR y ninguna fuente oficial la publica en pesos; el sitio
        // tiene la UR del día. Y el titular es que la cédula catastral común NO se cobra y no pide
        // usuario, que es justo lo contrario de lo que supone quien va a pagar un gestor.
        to: '/valor-catastral-uruguay',
        labelKey: 'nav.valorCatastral',
        icon: 'mdi-home-search-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'valor catastral uruguay',
          'cedula catastral uruguay',
          'consultar valor real catastro',
          'valor imponible catastro',
          'numero de padron uruguay',
          'sede electronica catastro',
          'revision de valor catastral',
          'direccion nacional de catastro',
          'cuanto sale la cedula catastral',
          'tasa catastral uruguay',
        ],
      },
      {
        // El impuesto que se paga UNA vez, en la escritura, y que no estaba en ninguna de las 210
        // páginas: la expresión «trasmisiones patrimoniales» sólo aparecía en una fila de
        // exoneraciones de vivienda promovida. Va entre el valor catastral y la contribución
        // porque los tres cuelgan del mismo número de Catastro, y éste es el único de los tres que
        // se paga al comprar o al vender.
        //
        // El ángulo propio es el que la caja de respuestas de Google no da: la tasa es fácil (2 % y
        // 2 %) pero la base NO es el precio. El artículo 5.º del Título 19 la fija en el valor real
        // actualizado por IPC y usa el precio sólo como techo, así que en una venta normal se paga
        // sobre el valor catastral. Y la pregunta que más llega —exoneración por primera vivienda—
        // se contesta con un no: el artículo 8.º no la tiene.
        to: '/impuesto-a-las-trasmisiones-patrimoniales-uruguay',
        labelKey: 'nav.itpUruguay',
        icon: 'mdi-home-city-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'impuesto a las trasmisiones patrimoniales',
          'itp uruguay',
          'impuesto transmisiones patrimoniales uruguay',
          'cuanto se paga de itp',
          'impuestos al comprar una casa uruguay',
          'impuestos al vender una casa uruguay',
          'irpf venta de inmueble uruguay',
          'exoneracion itp primera vivienda',
          'quien paga el itp comprador o vendedor',
          'formulario 1700 dgi',
        ],
      },
      {
        // El impuesto de la vivienda que el sitio sólo nombraba de costado: como línea deducible
        // en el IRPF del alquiler y como advertencia en la guía del primer alquiler ("no lo pagás
        // vos"). Va acá, al lado de gastos comunes, porque la pregunta que llega es la misma —qué
        // le corresponde pagar a quién por una vivienda— y no la de los impuestos de la renta.
        to: '/impuesto-de-primaria-uruguay',
        labelKey: 'nav.impuestoPrimaria',
        icon: 'mdi-school-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'impuesto de primaria uruguay',
          'impuesto de primaria 2026',
          'quien paga el impuesto de primaria',
          'monto exonerado impuesto de primaria',
          'escala impuesto de primaria',
          'consultar deuda impuesto de primaria',
          'impuesto de primaria alquiler quien lo paga',
          'exoneracion impuesto de primaria campo',
          'impuesto de ensenanza primaria dgi',
          'valor imponible catastro uruguay',
        ],
      },
      {
        to: '/alquilar-estando-en-clearing',
        labelKey: 'nav.alquilarClearing',
        icon: 'mdi-home-lock-open',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'alquilar estando en clearing',
          'se puede alquilar en el clearing',
          'garantia de alquiler con clearing',
          'seguro de alquiler chequea clearing',
          'alquilar sin garantia clearing',
          'deposito bhu alquiler',
          'fondo de garantia de alquileres clearing',
          'ley 20212 clearing',
          'alquilar dueño directo clearing',
        ],
      },
      {
        to: '/pensiones-estudiantiles-uruguay',
        labelKey: 'nav.pensionesEstudiantiles',
        icon: 'mdi-bed-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'pension estudiantil montevideo',
          'residencia estudiantil montevideo precio',
          'cuanto sale una pension en montevideo',
          'pension para mujeres montevideo',
          'habitacion individual pension montevideo',
          'hogar estudiantil intendencia',
          'ciudad universitaria inju',
          'beca de alojamiento udelar',
          'alojamiento para estudiantes del interior',
          'donde vivir estudiando en montevideo',
        ],
      },
      {
        // El crédito más grande que toma una familia uruguaya y el sitio no tenía página propia:
        // `/comprar-o-alquilar-uruguay` compara la cuota contra el alquiler y la da por sabida. Va
        // en `credit` y no en `houses` porque la consulta es de crédito ("cuánto me prestan", "BHU",
        // "ANV"), y el ángulo propio es el de `/garantia-de-alquiler-uruguay`: la ANV publica el
        // techo de ingreso del FGCH sólo en UR y este sitio tiene la UR del día. NO publica tasas.
        to: '/prestamo-hipotecario-uruguay',
        labelKey: 'nav.prestamoHipotecario',
        icon: 'mdi-home-city-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'prestamo hipotecario uruguay',
          'prestamo hipotecario bhu',
          'prestamo hipotecario anv',
          'fondo de garantia de creditos hipotecarios',
          'credito hipotecario en unidades indexadas',
          'cuanto me prestan para comprar casa uruguay',
          'cuota en ui o ur',
          'deduccion irpf prestamo hipotecario',
          'plan ur anv',
          'ahorro previo para comprar vivienda uruguay',
        ],
      },
      {
        // La otra puerta a la vivienda propia, y la única que no toma un préstamo a nombre de una
        // persona: lo toma la cooperativa. La palabra «cooperativa» no aparecía en NINGUNA entrada
        // de este archivo ni de `searchIndex.ts`. Va en `credit` y no en el racimo de alquiler por
        // el mismo motivo que `/prestamo-hipotecario-uruguay`: la propia ficha del MVOT titula su
        // bloque de condiciones «Requisitos para acceder al préstamo hipotecario».
        //
        // El ángulo propio es el mismo lever que ya usa el hipotecario y la garantía de alquiler:
        // el Estado publica el techo de ingreso SÓLO en UR y este sitio tiene la UR del día. Y uno
        // nuevo: las DOS fichas del MVOT no coinciden para hogares de una y dos personas (60/66
        // contra 40/60 UR), así que se publican las dos en vez de arbitrar.
        to: '/cooperativas-de-vivienda-uruguay',
        labelKey: 'nav.cooperativasVivienda',
        icon: 'mdi-home-group',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cooperativas de vivienda uruguay',
          'como entrar a una cooperativa de vivienda',
          'requisitos cooperativa de vivienda',
          'tope de ingresos cooperativa de vivienda',
          'sorteo de prestamos mvot cooperativas',
          'instituto de asistencia tecnica iat',
          'certificado de regularidad cooperativa',
          'anteproyecto anv cooperativa',
          'ayuda mutua y ahorro previo',
          'cuantos socios necesita una cooperativa de vivienda',
        ],
      },
      {
        // El crédito por alquiler es el único dato que vive en las DOS familias del sitio —la del
        // alquiler y la del impuesto— y no tenía página en ninguna: estaba como UNA respuesta de
        // FAQ en `utils/rentFaq.ts` y como palabra en los `keywords` de la declaración. El ángulo
        // propio son las tres cosas que se dan por sentadas al revés: no es una devolución del
        // alquiler (el excedente no se arrastra ni se cobra, Decreto 148/007 art. 77 bis), el
        // plazo de un año que descalifica a tanta gente NO está en la ley sino en la Res. DGI
        // 702/012, y el contrato vencido o sin inscribir sí sirve.
        to: '/credito-fiscal-por-alquiler-uruguay',
        labelKey: 'nav.creditoFiscalAlquiler',
        icon: 'mdi-home-percent-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'credito fiscal alquiler uruguay',
          'irpf alquiler',
          'deducir alquiler irpf',
          'descontar alquiler del irpf',
          'credito fiscal arrendamiento',
          'requisitos credito fiscal alquiler',
          'cuanto me descuento por alquiler irpf',
          'credito alquiler iass',
          'contrato vencido credito irpf',
          'padron del propietario para el irpf',
        ],
      },
      {
        to: '/fletes-mudanzas-uruguay',
        localized: true,
        labelKey: 'nav.mudanzas',
        icon: 'mdi-truck-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'fletes mudanzas uruguay montevideo interior',
          'precio camion mudanza ayudantes peones',
          'armado desarmado muebles',
          'guardamuebles deposito limpieza retiro muebles',
          'alquiler casa mudarse servicios',
        ],
      },
      {
        to: '/registro-alquiler-turistico-uruguay',
        labelKey: 'nav.touristRentalRegistry',
        icon: 'mdi-home-city-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'ley airbnb uruguay',
          'registro alquiler turistico uruguay',
          'ley de vivienda turistica uruguay',
          'decreto 338/026',
          'alquilar por airbnb en uruguay requisitos',
          'numero de registro airbnb uruguay',
          'inmueble de uso turistico',
          'registro de prestadores de servicios turisticos',
          'booking uruguay registro obligatorio',
          'alquiler temporario ley uruguay',
        ],
      },
      {
        to: '/contrato-de-alquiler-uruguay',
        labelKey: 'nav.rentalContract',
        icon: 'mdi-file-sign',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'contrato de alquiler',
          'contrato de arrendamiento uruguay',
          'que revisar antes de alquilar',
          'inventario de alquiler',
          'clausulas contrato de alquiler',
          'antes de firmar el alquiler',
          'checklist alquiler',
        ],
      },
      {
        to: '/mejores-garantias-de-alquiler-uruguay',
        labelKey: 'nav.rentGuaranteeRanking',
        icon: 'mdi-shield-home-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'mejor garantia de alquiler',
          'aseguradoras de alquiler',
          'seguro de alquiler',
          'porto seguro o anda',
          'garantia sura',
          'garantia mapfre',
          'tier list garantias de alquiler',
        ],
      },
      {
        to: '/cuanto-vale-mi-propiedad-uruguay',
        labelKey: 'nav.propertyEstimatePage',
        icon: 'mdi-home-search-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cuanto vale mi casa',
          'tasar casa online uruguay',
          'tasador de propiedades',
          'cuanto cobrar de alquiler',
          'estimar precio alquiler',
          'valor de mi apartamento',
          'cuanto pedir por mi casa en temporada',
          'tiempo para alquilar',
        ],
      },
    ],
  },
  {
    id: 'cars',
    titleKey: 'search.section.cars',
    blurbKey: 'nav.sectionBlurb.cars',
    icon: 'mdi-car-outline',
    cluster: 'life',
    entries: [
      {
        to: '/multas-de-transito-y-patente-uruguay',
        labelKey: 'nav.multasTransito',
        icon: 'mdi-car-brake-alert',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'multas de transito uruguay',
          'descargo multa',
          'apelar multa transito',
          'prescripcion multas de transito',
          'sucive multas',
          'deuda de patente',
          'devolucion multa pagada',
          'me llego una multa que no me corresponde',
        ],
      },
      {
        to: '/comprar-auto-con-deuda-uruguay',
        labelKey: 'nav.comprarAutoConDeuda',
        icon: 'mdi-car-off',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'comprar auto con deuda',
          'auto con deuda de patente',
          'transferir auto con deuda',
          'certificado sucive',
          'consulta deuda sucive',
          'auto endeudado marketplace',
          'que pasa si no pago la patente',
          'multa por circular con patente vencida',
          'camaras deuda de patente',
          'retiro de placas deuda patente',
          'comprar auto usado uruguay',
          'me sacan el auto por deuda',
        ],
      },
      {
        // La guía `/guias/transferir-un-auto-uruguay` contesta el CÓMO. Esta página contesta el
        // CUÁNTO (la libreta: el importe nacional del Texto Ordenado del SUCIVE) y compara lo que
        // piden las nueve fuentes oficiales leídas, con su fecha. Son dos consultas distintas y
        // por eso son dos URLs.
        to: '/cuanto-sale-transferir-un-auto-uruguay',
        labelKey: 'nav.transferirAutoCosto',
        icon: 'mdi-car-key',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cuanto sale transferir un auto uruguay',
          'transferencia de auto uruguay',
          'cambio de titularidad vehiculo uruguay',
          'costo transferencia auto uruguay',
          'libreta de propiedad precio uruguay',
          'documento de identificacion vehicular',
          'requisitos transferencia auto intendencia',
          'transferencia vehiculo canelones',
          'transferencia vehiculo maldonado',
          'transferir una moto uruguay',
        ],
      },
      {
        // El SOA aparecía en el sitio SÓLO como un ítem de costo (`utils/carAdvisor.ts`,
        // `/que-auto-comprar-uruguay`, `/conviene-auto-moto-o-omnibus-uruguay` lo suman al gasto
        // mensual) y en ninguna parte se decía qué cubre. El ángulo propio son las dos cosas que la
        // gente da por sentadas al revés: el art. 6 de la Ley 18.412 saca de la condición de
        // tercero al propietario, al conductor y a su familia, y el art. 2 define el accidente por
        // el daño a la PERSONA, así que la chapa no entra. El tope del art. 8 está en UI, que el
        // sitio ya publica en vivo.
        to: '/seguro-obligatorio-de-auto-uruguay',
        labelKey: 'nav.seguroObligatorioAuto',
        icon: 'mdi-car-emergency',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'seguro obligatorio de auto uruguay',
          'soa uruguay',
          'que cubre el soa',
          'ley 18412',
          'seguro obligatorio automotores uruguay',
          'multa por circular sin seguro uruguay',
          'me choco un auto sin seguro uruguay',
          'me chocaron y solo tiene soa',
          'quien paga el arreglo si me chocan',
          'tope del seguro obligatorio uruguay',
          'soa ciclomotor uruguay',
          'prescripcion reclamo soa',
        ],
      },
      {
        to: '/autos-usados-uruguay',
        labelKey: 'nav.usedCars',
        icon: 'mdi-car-search-outline',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'autos usados uruguay',
          'autos usados en venta',
          'precio auto usado',
          'comprar auto usado',
          'autos usados montevideo',
          'cuanto vale mi auto',
        ],
      },
      {
        // Los avisos 0 km de Mercado Libre (currency-autos-0km, 23/12/2026): el mismo buscador de los
        // usados sobre su propio catálogo, y la comparación modelo por modelo contra el usado.
        to: '/autos-0km-uruguay',
        labelKey: 'nav.newCars',
        icon: 'mdi-car-key',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'autos 0km uruguay',
          'autos 0 km precios',
          'autos nuevos uruguay',
          'auto 0km mas barato uruguay',
          'conviene auto 0km o usado',
        ],
      },
      {
        // Piezas usadas y nuevas y autos por partes (currency-repuestos, 21/12/2026), identificados
        // con el diccionario del directorio de autos. Cada marca es una página (DYNAMIC_ROUTE_KEYS).
        to: '/repuestos-de-autos-uruguay',
        labelKey: 'nav.repuestosAutos',
        icon: 'mdi-car-wrench',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'repuestos de autos uruguay',
          'autopartes uruguay',
          'repuestos usados uruguay',
          'autos para repuestos',
          'autos por partes',
        ],
      },
      {
        // Negocios con ficha en Google Maps (currency-desarmaderos, 22/12/2026). El directorio de
        // arriba junta avisos de piezas; éste, a quién llamar cuando la pieza no está publicada.
        to: '/desarmaderos-de-autos-uruguay',
        labelKey: 'nav.desarmaderos',
        icon: 'mdi-car-off',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'desarmaderos en uruguay',
          'desarmadero de autos montevideo',
          'desarmadero canelones',
          'casas de autopartes',
          'donde vender un auto chocado para repuestos',
        ],
      },
      {
        // Los talleres que cada marca nombra como suyos (docs/app/SERVICES_OFICIALES.md, 1/1/2027).
        to: '/services-oficiales-de-autos-uruguay',
        labelKey: 'nav.servicesOficiales',
        icon: 'mdi-shield-car',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'service oficial',
          'services oficiales de autos',
          'taller oficial',
          'concesionario oficial',
          'taller mecanico',
          'talleres mecanicos montevideo',
          'donde hacer el service del auto',
          'garantia del auto',
        ],
      },
      {
        to: '/oportunidades-autos-usados-uruguay',
        labelKey: 'nav.usedCarOpportunities',
        icon: 'mdi-tag-arrow-down-outline',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'oportunidades autos usados',
          'autos usados baratos uruguay',
          'auto usado precio bajo',
          'ganga auto usado',
          'comparar precio auto usado',
        ],
      },
      {
        to: '/cuanto-vale-mi-auto-uruguay',
        labelKey: 'nav.usedCarValuation',
        icon: 'mdi-calculator-variant-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cuanto vale mi auto',
          'cuanto vale mi auto uruguay',
          'tasar auto usado',
          'tasacion auto uruguay',
          'precio de mi auto usado',
          'valor de mi auto',
          'tasador de autos',
          'esta caro este auto',
          'cuanto cuesta mantener un auto',
        ],
      },
      {
        // La patente del año con la fórmula del Texto Ordenado del SUCIVE: importe, cuotas y
        // ahorro por pago contado, con el aforo que la persona sabe o el precio de mercado del
        // modelo. Ver docs/app/TASADOR.md.
        to: '/calculadora-de-patente-uruguay',
        labelKey: 'nav.patenteCalculator',
        icon: 'mdi-card-account-details-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'calculadora de patente',
          'calcular patente uruguay',
          'patente 2027',
          'cuanto pago de patente',
          'patente de rodados',
          'calculadora sucive',
          'patente de mi auto',
          'patente moto',
          'descuento patente contado',
        ],
      },
      {
        // Los mismos autos y motos pasados por dos tasadores gratuitos (el del sitio y Usado
        // Justo), con cada número fechado y de dónde sale cada diferencia. Foto del 2026-11-30,
        // sin job. Ver docs/app/TASADOR_COMPARATIVA.md.
        to: '/comparativa-tasadores-de-autos-uruguay',
        labelKey: 'nav.valuationComparison',
        icon: 'mdi-scale-balance',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'comparativa tasadores de autos',
          'usado justo',
          'usado justo uruguay',
          'tasador de autos cual es mejor',
          'por que dan distinto los tasadores',
          'patente con iva o sin iva',
          'aforo sucive valor de mercado',
        ],
      },
      {
        // El asesor de compra: presupuesto, uso y prioridades → modelo y año, con patente, repuestos
        // y costo mensual. Ver docs/app/AUTOS.md, "El asesor de compra y los repuestos".
        to: '/que-auto-comprar-uruguay',
        labelKey: 'nav.usedCarAdvisor',
        icon: 'mdi-car-info',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'que auto comprar',
          'que auto usado comprar',
          'que auto me conviene',
          'auto ideal',
          'mejor auto usado uruguay',
          'repuestos baratos auto',
          'patente auto usado',
        ],
      },
      {
        // El comparador de modelos: la misma tabla del asesor, dos o tres modelos lado a lado con un
        // veredicto calculado. Ver docs/app/AUTOS.md, "El comparador de modelos".
        to: '/comparar-autos-usados-uruguay',
        labelKey: 'nav.usedCarCompare',
        icon: 'mdi-compare-horizontal',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'comparar autos usados',
          'comparar autos',
          'comparador de autos',
          'cual auto es mejor',
          'onix o 208',
          'hilux o amarok',
          'que auto conviene mas',
          'comparar modelos de auto uruguay',
        ],
      },
      {
        // La puerta a la página de cada marca y de cada modelo (DYNAMIC_ROUTE_KEYS): cuántos hay y desde cuánto.
        to: '/autos-usados-uruguay/precios',
        labelKey: 'nav.usedCarModels',
        icon: 'mdi-car-search-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'autos usados por marca',
          'autos usados por modelo',
          'precio de autos usados por modelo',
          'ford focus usado',
          'gol usado',
          'suzuki swift usado',
          'fiat usados uruguay',
          'byd usados',
          'chevrolet usados',
          'toyota usados uruguay',
        ],
      },
      {
        // Las preguntas de compra que se repiten, contestadas con los avisos del día. Cada una es
        // una página (DYNAMIC_ROUTE_KEYS). Ver docs/app/PREGUNTAS_AUTOS.md.
        to: '/autos-usados-uruguay/preguntas',
        labelKey: 'nav.usedCarQuestions',
        icon: 'mdi-comment-question-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'auto automatico barato',
          'autos automaticos usados',
          'autos hibridos usados uruguay',
          'autos electricos usados uruguay',
          'que auto usado comprar',
          'preguntas autos usados',
        ],
      },
      {
        // Los ensayos de Latin NCAP ya estaban en el repo (`utils/latinNcap.ts`, verificados el
        // 24/9/2026) pero sólo se veían DENTRO de la ficha de un modelo del asesor, o sea después
        // de declarar presupuesto y prioridades. Quien busca «cuántas estrellas tiene el Onix» ya
        // eligió el auto. Demanda de MARCA, el mismo reparto que /historico ↔ /historico/<casa>.
        to: '/latin-ncap-uruguay',
        labelKey: 'nav.latinNcap',
        icon: 'mdi-shield-car',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'latin ncap uruguay',
          'latin ncap',
          'cuantas estrellas tiene mi auto',
          'estrellas de seguridad auto',
          'autos mas seguros uruguay',
          'latin ncap onix',
          'latin ncap tucson',
          'ensayo de choque auto uruguay',
          'airbags auto usado uruguay',
        ],
      },
      {
        to: '/vender-mi-auto-uruguay',
        labelKey: 'nav.sellUsedCar',
        icon: 'mdi-car-arrow-right',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'vender mi auto',
          'vender auto usado uruguay',
          'cuanto pedir por mi auto',
          'como vender un auto usado',
          'vender auto por mi cuenta o automotora',
        ],
      },
      {
        to: '/mercado-de-autos-usados-uruguay',
        labelKey: 'nav.usedCarMarketReport',
        icon: 'mdi-chart-box-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'mercado de autos usados uruguay',
          'precios autos usados uruguay',
          'que auto comprar uruguay',
          'depreciacion autos uruguay',
          'autos que mas se venden uruguay',
          'informe mercado automotor',
        ],
      },
      {
        to: '/evolucion-precio-autos-usados-uruguay',
        labelKey: 'nav.usedCarPriceTrend',
        icon: 'mdi-chart-line',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'evolucion precio autos usados uruguay',
          'bajan los autos usados uruguay',
          'precio auto usado tendencia',
          'cuanto vale mi auto este mes',
          'used car prices uruguay trend',
          'evolucao preco carros usados uruguai',
        ],
      },
      {
        to: '/autos-chocados-y-con-deuda-uruguay',
        labelKey: 'nav.usedCarRisks',
        icon: 'mdi-car-wrench',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'autos chocados uruguay',
          'autos con deuda',
          'auto con prenda',
          'autos para repuestos uruguay',
          'recuperado de seguro auto',
          'auto sin libreta',
        ],
      },
      {
        // Trends UY 2026-09-15: «nafta» es el 23 % del volumen de «dólar», con picos cada fin de
        // mes («cuánto sube la nafta», «cuándo sube»). Era el único tema de costos sin página.
        to: '/precio-de-la-nafta-uruguay',
        labelKey: 'nav.precioNafta',
        icon: 'mdi-gas-station',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'nafta',
          'precio nafta',
          'precio de la nafta hoy',
          'nafta super precio',
          'nafta premium precio',
          'precio gasoil',
          'precio supergas',
          'cuanto sube la nafta',
          'cuando sube la nafta',
          'precio combustibles uruguay',
          'ancap precios',
        ],
      },
      {
        // El peaje era el único costo de andar en auto sin página propia: el sitio ya tenía la
        // nafta, la patente, las multas y el costo por mes de cada modo. Y las dos cosas que más
        // plata mueven no las sabe casi nadie — que el mismo paso tiene tres precios según cómo se
        // pague, y que las motos no pagan.
        to: '/peajes-uruguay',
        labelKey: 'nav.peajes',
        icon: 'mdi-boom-gate-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'peajes uruguay',
          'precio peaje uruguay',
          'cuanto sale el peaje',
          'tarifa peaje 2026',
          'telepeaje uruguay',
          'tag telepeaje',
          'peaje sucive',
          'peajes ruta interbalnearia',
          'las motos pagan peaje',
          'bonificacion peaje vivo cerca',
          'cuantos peajes hay en uruguay',
        ],
      },
      {
        // El costo de NO tener auto, que es el que paga la mayoría, y el único que no tenía
        // página: el sitio ya contestaba la nafta, la patente, las multas, los peajes y el costo
        // por mes de cada modo. El boleto sólo existía como insumo de otras cuentas («dos boletos
        // por día, veintidós días» en vivir con el salario mínimo). Va pegado a la nafta y al
        // peaje porque la pregunta es la misma —cuánto sale moverse— y porque las tres son una
        // tarifa publicada que cambia sola.
        to: '/precio-del-boleto-montevideo',
        labelKey: 'nav.precioBoleto',
        icon: 'mdi-bus',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'precio del boleto montevideo',
          'cuanto sale el boleto en montevideo',
          'boleto 2 horas montevideo',
          'tarifas stm',
          'boleto jubilado montevideo',
          'boleto estudiante montevideo',
          'boleto zonal montevideo',
          'boleto centrico montevideo',
          'boleto tus mides',
          'tarjeta stm precio',
          'recarga minima tarjeta stm',
          'combinacion metropolitana precio',
          'boleto suburbano',
          'precio boleto canelones montevideo',
          'boleto interdepartamental san jose',
        ],
      },
      {
        // El auto cruzando la misma frontera que el sitio ya cubre con plata encima (franquicia
        // del viajero, declarar efectivo, llevar dólares o reales): no había nada sobre los
        // papeles del vehículo. Va pegada a la nafta, el peaje y las multas porque la pregunta
        // llega junto con ellas —antes del feriado largo— y porque la confusión que resuelve es de
        // seguros: el SOA no es el que te piden del otro lado.
        to: '/llevar-el-auto-a-brasil-o-argentina',
        labelKey: 'nav.autoAlExterior',
        icon: 'mdi-car-side',
        // Cita normas, no precios: no cambia de un día para otro.
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'carta verde uruguay',
          'carta verde mercosur',
          'llevar el auto a brasil',
          'llevar el auto a argentina',
          'seguro para viajar a brasil en auto',
          'requisitos para salir de uruguay en auto',
          'tarjeta verde seguro auto',
          'sacar el auto del pais uruguay',
          'papeles para cruzar la frontera en auto',
          'puede manejar otra persona mi auto en brasil',
        ],
      },
      {
        to: '/impuesto-autos-electricos-uruguay',
        labelKey: 'nav.impuestoAutosElectricos',
        icon: 'mdi-car-electric-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'impuesto autos electricos uruguay',
          'imesi autos electricos 2027',
          'imesi hibridos uruguay',
          'decreto 147/026',
          'cuanto aumenta el auto electrico en 2027',
          'valor en aduana auto electrico',
          'que autos electricos pagan imesi',
          'conviene comprar auto electrico antes de 2027',
          'imesi mild hybrid uruguay',
          'tasas imesi categoria f',
        ],
      },
      {
        // El comparador: la pregunta que se hace con los precios que el resto del sitio publica.
        to: '/conviene-auto-moto-o-omnibus-uruguay',
        labelKey: 'nav.comparadorTransporte',
        icon: 'mdi-swap-horizontal',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'conviene comprar moto o auto',
          'cuanto sale mantener un auto en uruguay',
          'cuanto gasto en omnibus por mes',
          'conviene comprar monopatin electrico',
          'cuanto sale tener una moto en uruguay',
          'omnibus o auto montevideo',
          'costo de transporte diario uruguay',
        ],
      },
      {
        to: '/motos-usadas-uruguay',
        labelKey: 'nav.motosUsadas',
        icon: 'mdi-motorbike',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'motos usadas uruguay',
          'precio moto 125 uruguay',
          'cuanto sale una moto usada',
          'motos baratas montevideo',
          'comprar moto usada uruguay',
          'precio motos por modelo uruguay',
        ],
      },
      {
        // El informe del mercado de motos: el equivalente del de autos. El job ya calculaba el
        // informe entero y el app leía un recorte (tres listas en el bloque del directorio); esta
        // página publica las marcas, el motor, quién vende, la depreciación por modelo y los
        // modelos de cada tramo de presupuesto. Mide OFERTA, no ventas.
        to: '/motos-usadas-uruguay/mercado',
        labelKey: 'nav.motoMarketReport',
        icon: 'mdi-chart-box-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'mercado de motos usadas uruguay',
          'precios motos usadas uruguay',
          'que moto comprar uruguay',
          'depreciacion motos uruguay',
          'marcas de motos mas vendidas uruguay',
          'informe mercado de motos',
        ],
      },
      {
        // El tasador de motos: cuánto se pide por una moto como la tuya (modelo, o marca y
        // cilindrada), si lo que te piden está caro y lo que cuesta tenerla. Ver docs/app/TASADOR.md.
        to: '/cuanto-vale-mi-moto-uruguay',
        labelKey: 'nav.motoValuation',
        icon: 'mdi-calculator-variant-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cuanto vale mi moto',
          'tasar moto usada',
          'tasador de motos',
          'valor de mi moto',
          'precio de mi moto usada',
          'esta cara esta moto',
          'cuanto cuesta mantener una moto',
        ],
      },
      {
        to: '/monopatines-electricos-uruguay',
        labelKey: 'nav.monopatines',
        icon: 'mdi-scooter-electric',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'monopatin electrico uruguay',
          'precio monopatin electrico',
          'scooter electrico',
          'scooter electrico uruguay',
          'patinete electrico uruguay',
          'monopatin electrico usado',
          'normativa monopatin electrico uruguay',
          'licencia monopatin electrico',
        ],
      },
      {
        to: '/bicicletas-electricas-uruguay',
        labelKey: 'nav.bicicletasElectricas',
        icon: 'mdi-bicycle-electric',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'bicicleta electrica uruguay',
          'precio bicicleta electrica uruguay',
          'e-bike uruguay',
          'bici electrica usada',
          'normativa bicicleta electrica uruguay',
        ],
      },
      {
        // Tolerancia cero (Ley 19.360), la multa unificada del código 4.2.1 y la tabla de suspensión
        // por concentración del Decreto 303/023; ninguna página del sitio lo contestaba.
        to: '/multa-por-alcohol-al-volante-uruguay',
        labelKey: 'nav.alcoholAlVolante',
        icon: 'mdi-glass-mug-variant-off',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'multa por alcohol al volante uruguay',
          'multa espirometria positiva',
          'cuanto es la multa por manejar alcoholizado',
          'alcohol cero uruguay',
          'cuanto tiempo te sacan la libreta por alcohol',
          'negarse a la espirometria',
          'contraprueba de sangre espirometria',
          'recuperar libreta suspendida por alcohol',
        ],
      },
      {
        // «cuanto sale la libreta de conducir» se busca como precio y afuera se
        // contesta «depende de tu intendencia». Dejó de depender en 2023: el
        // Congreso de Intendentes y el Sucive unificaron la emisión en UR 1,25,
        // y lo que cambia el importe es el plazo que te otorgan, no el
        // departamento. Ninguna página del sitio lo contestaba.
        to: '/libreta-de-conducir-uruguay',
        labelKey: 'nav.libretaDeConducir',
        icon: 'mdi-card-account-details-star-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'libreta de conducir',
          'libreta de conducir uruguay',
          'cuanto sale la libreta de conducir',
          'licencia de conducir uruguay',
          'licencia de conducir precio',
          'permiso unico nacional de conducir',
          'punc',
          'renovar libreta de conducir',
          'duplicado libreta de conducir',
          'cuantos anos dura la libreta de conducir',
          'libreta de conducir primera vez',
          'costo libreta de conducir intendencia',
        ],
      },
      {
        to: '/mejores-autos-para-revender-uruguay',
        labelKey: 'nav.carResale',
        icon: 'mdi-car-arrow-right',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'mejores autos para revender',
          'autos con mejor reventa',
          'autos que menos se deprecian',
          'auto para revender uruguay',
          'autos deportivos uruguay',
          'traer auto uruguayo retornado',
          'régimen de retornados auto',
        ],
      },
      {
        to: '/comparar-autos-electricos-uruguay',
        labelKey: 'nav.electricCarCompare',
        icon: 'mdi-car-electric',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'comparar autos electricos uruguay',
          'yuan plus vs aion v',
          'yuan plus vs ora 5',
          'aion v vs ora 5',
          'geely ex5 vs yuan plus',
          'mejor suv electrico uruguay',
        ],
      },
      {
        to: '/que-revisar-al-comprar-un-auto-electrico-uruguay',
        labelKey: 'nav.electricCarChecklist',
        icon: 'mdi-clipboard-check-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'que revisar al comprar un auto electrico',
          'checklist auto electrico',
          'comprar auto electrico usado uruguay',
          'salud de la bateria auto electrico',
          'revisar bateria auto electrico usado',
        ],
      },
    ],
  },
  {
    id: 'work',
    titleKey: 'search.section.work',
    blurbKey: 'nav.sectionBlurb.work',
    icon: 'mdi-briefcase-outline',
    cluster: 'life',
    entries: [
      {
        to: '/conseguir-trabajo-uruguay',
        labelKey: 'nav.jobSearch',
        icon: 'mdi-briefcase-search-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'conseguir trabajo uruguay',
          'busco trabajo',
          'trabajo sin experiencia montevideo',
          'trabajo uruguay',
          'trabajo montevideo',
          'mando curriculum y no me llaman',
          'oferta de trabajo es estafa',
          'trabajo para las fiestas',
          'trabajo part time',
        ],
      },
      {
        to: '/llamados-publicos-uruguay',
        labelKey: 'nav.publicCalls',
        icon: 'mdi-bullhorn-outline',
        priority: 0.8,
        changefreq: 'daily',
        keywords: [
          'llamados publicos',
          'uruguay concursa',
          'llamados abiertos',
          'concursos publicos uruguay',
          'trabajar en el estado',
          'llamado sin bachillerato',
          'llamados intendencia',
          'sorteo empleo publico',
        ],
      },
      {
        to: '/donde-dejar-el-curriculum-uruguay',
        labelKey: 'nav.jobEmployers',
        icon: 'mdi-store-search-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'donde dejar el curriculum',
          'trabaja con nosotros',
          'trabaja con nosotros tienda inglesa',
          'trabaja con nosotros disco',
          'trabajar en farmashop',
          'empresas que toman gente',
          'mandar curriculum',
        ],
      },
      {
        to: '/hacer-curriculum-uruguay',
        labelKey: 'nav.cvBuilder',
        icon: 'mdi-file-account-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'como hacer un curriculum',
          'curriculum vitae uruguay',
          'modelo de curriculum',
          'cv sin experiencia',
          'hacer curriculum gratis',
          'curriculum en pdf',
        ],
      },
      {
        to: '/programas-de-empleo-uruguay',
        labelKey: 'nav.jobProgrammes',
        icon: 'mdi-school-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'programas de empleo',
          'inefop cursos',
          'uruguay impulsa',
          'yo estudio y trabajo',
          'cursos gratis uruguay',
          'bolsa de trabajo',
          'centro publico de empleo',
          'inju trabajo',
        ],
      },
      {
        to: '/cuanto-me-tienen-que-pagar-uruguay',
        labelKey: 'nav.cuantoMePagan',
        icon: 'mdi-scale-balance',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cuanto me tienen que pagar',
          'consejo de salarios laudo',
          'minimo por categoria',
          'grupo y subgrupo consejo de salarios',
          'mtss consulta salarial gratis',
          'me pagan menos del laudo',
          'mal categorizado trabajo',
          'salario minimo no es mi minimo',
        ],
      },
      {
        to: '/vivir-con-25000-pesos-uruguay',
        labelKey: 'nav.vivirCon25000',
        icon: 'mdi-clock-alert-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'se puede vivir con 25000 pesos',
          'sueldo de 25000 uruguay',
          '30000 pesos por 9 horas',
          'jornada de 9 horas es legal',
          'tope de 8 horas diarias uruguay',
          'horas extra recargo 100',
          'descanso intermedio media hora',
          'salario minimo nacional 2026',
          'ofertas de trabajo mal pagas',
          'como hacen para vivir con el minimo',
        ],
      },
      {
        // Las formas en que el líquido del mínimo cubre un mes austero, con los avisos de alquiler
        // de hoy que entran. Ver docs/app/VIVIR_SALARIO_MINIMO.md.
        to: '/vivir-con-el-salario-minimo-uruguay',
        labelKey: 'nav.vivirSalarioMinimo',
        icon: 'mdi-home-heart',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'vivir con el salario minimo uruguay',
          'se puede vivir con el sueldo minimo',
          'alquiler con sueldo minimo',
          'pension barata montevideo',
          'habitacion en alquiler barata',
          'alquilar con 20000 pesos',
          'garantia de alquiler sueldo minimo',
          'como llegar a fin de mes con el minimo',
        ],
      },
      {
        // ¿Los sueldos le ganan a la inflación? Índice de salario real del INE (general, privado y
        // público), leído todos los días por el job `currency-salario-real`.
        to: '/salario-real-uruguay',
        labelKey: 'nav.salarioReal',
        icon: 'mdi-scale-balance',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'salario real uruguay',
          'salario real',
          'poder de compra uruguay',
          'los sueldos le ganan a la inflacion',
          'salarios e inflacion uruguay',
          'indice medio de salarios',
          'ims ine uruguay',
          'cuanto subieron los salarios',
        ],
      },
      {
        to: '/contractor-en-uruguay',
        labelKey: 'nav.contractorUy',
        icon: 'mdi-laptop-account',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'contractor uruguay',
          'contractor o empleado',
          'cuanto facturar para igualar un sueldo',
          'jubilacion contractor',
          'aporte jubilatorio unipersonal',
          'base ficta de contribucion',
          'facturar al exterior',
          'trabajar remoto para el exterior',
        ],
      },
      {
        // El termómetro de r/CharruaDevs: va pegado a contractor porque es la otra mitad de la misma
        // pregunta (¿hay laburo y cuánto se paga?), contada por quienes la están viviendo.
        to: '/mercado-it-uruguay',
        labelKey: 'nav.mercadoIt',
        icon: 'mdi-thermometer-lines',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'mercado it uruguay',
          'mercado laboral it uruguay',
          'trabajo de programador uruguay',
          'como esta el mercado para programadores',
          'esta saturado el mercado it',
          'la ia va a reemplazar a los programadores',
          'conseguir trabajo junior it',
          'charruadevs',
          'reddit programadores uruguay',
          'despidos it uruguay',
        ],
      },
      {
        to: '/desvincularme-de-la-afap-uruguay',
        labelKey: 'nav.desvincularAfap',
        icon: 'mdi-account-arrow-left-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'desvincularme de la afap',
          'como me desvinculo de una afap',
          'desafiliarse de la afap',
          'revocacion articulo 8',
          'revocar afap bps',
          'asesoramiento bps afap',
          'salir de la afap',
          'regimen mixto bps afap',
        ],
      },
      {
        // Las franjas del IASS ya estaban en el sitio, pero dentro de
        // `/impuestos-inversiones-uruguay`, en una sección que su propio texto abre diciendo que
        // «el IASS no grava inversiones». El dato estaba bien y estaba donde quien lo busca no
        // entra: un jubilado que pregunta cuánto le descuentan no busca impuestos a las
        // inversiones. Dos cosas que esta página puede dar y esa sección no daba: la cuenta abierta
        // tramo por tramo (la escala es marginal y la tasa efectiva nunca es la del tramo), y la
        // opción de quien cobra de varios organismos a la vez, que hay que SOLICITAR y que explica
        // la mayoría de los ajustes finales con sorpresa.
        to: '/iass-uruguay',
        labelKey: 'nav.iass',
        icon: 'mdi-account-cash-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'iass',
          'iass uruguay',
          'iass 2026',
          'impuesto a las jubilaciones uruguay',
          'cuanto me descuentan de la jubilacion',
          'escala iass',
          'franjas iass',
          'iass minimo no imponible',
          'iass bps',
          'impuesto de asistencia a la seguridad social',
          'iass varios organismos',
          'ajuste final iass',
        ],
      },
      {
        to: '/reconocer-anos-trabajados-uruguay',
        labelKey: 'nav.reconocerAnosTrabajados',
        icon: 'mdi-calendar-account-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'reconocimiento de anos trabajados',
          'reconocimiento de anos trabajados bps',
          'reconocer anos trabajados antes de 1996',
          'anos trabajados que no figuran en la historia laboral',
          'plazo reconocimiento de anos trabajados',
          'historia laboral bps desde 1996',
          'declaracion de periodos trabajados bps',
          'como sumo anos para jubilarme uruguay',
          'trabaje antes de 1996 y no figura',
          'ley 20130 anos trabajados',
        ],
      },
      {
        to: '/seguro-de-paro-uruguay',
        labelKey: 'nav.seguroDeParo',
        icon: 'mdi-briefcase-off-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'seguro de paro',
          'cuanto cobro de seguro de paro',
          'subsidio por desempleo bps',
          'seguro de paro cuantos meses',
          'por que baja el seguro de paro',
          'tope seguro de paro',
          'seguro de paro por suspension',
          'trabajo reducido bps',
          'complemento cargas familiares seguro de paro',
          'seguro de paro 50 años',
          'requisitos seguro de paro',
          'me quede sin trabajo uruguay',
          'seguro de paro parcial',
          'paro parcial',
          'cuanto se cobra en el seguro de paro',
          'seguro de paro reduccion de jornada',
          'tope seguro de paro 2026',
        ],
      },
      {
        to: '/indemnizacion-por-despido-uruguay',
        labelKey: 'nav.indemnizacionDespido',
        icon: 'mdi-file-document-remove-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'indemnizacion por despido',
          'indemnizacion por despido uruguay',
          'cuanto me corresponde por despido',
          'cuanto se cobra por despido',
          'tope de la indemnizacion por despido',
          'despido notoria mala conducta',
          'me despidieron que me tienen que pagar',
          'cuanto tiempo tengo para reclamar un despido',
          'prescripcion laboral uruguay',
          'indemnizacion por despido jornalero',
          'ley 10489',
          'ley 12597',
        ],
      },
      {
        to: '/cuando-me-puedo-jubilar-uruguay',
        labelKey: 'nav.cuandoJubilarme',
        icon: 'mdi-account-clock-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cuando me puedo jubilar',
          'cuando me puedo jubilar uruguay',
          'edad jubilatoria uruguay',
          'edad para jubilarse uruguay',
          'a que edad me jubilo',
          'reforma jubilatoria uruguay',
          'ley 20130',
          'causal jubilatoria comun',
          'jubilacion anticipada uruguay',
          'jubilacion por edad avanzada',
          'jubilacion bps 30 anos de trabajo',
          'me jubilo a los 60 o a los 65',
        ],
      },
      {
        // El año de servicios que suma cada hijo, que no estaba escrito en ninguna página: la
        // palabra «cómputo por hijo» no aparecía ni acá ni en `searchIndex.ts`. Y el ángulo propio
        // es que la norma que citan casi todos los resúmenes —el art. 14 de la Ley 18.395— está
        // DEROGADA por el art. 43 de la Ley 20.130, que es el que la reemplazó: el año por hijo no
        // cambió, pero sí los dos años por hijo con discapacidad severa fuera del tope, la división
        // entre padres y, sobre todo, que a tres cajas las alcanza la ley y a otras tres sólo les
        // da la facultad de aplicarlo.
        to: '/computo-por-hijo-jubilacion-uruguay',
        labelKey: 'nav.computoPorHijo',
        icon: 'mdi-account-child-outline',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'computo por hijo jubilacion',
          'anos por hijo jubilacion uruguay',
          'los hijos suman anos para la jubilacion',
          'computo ficto por cuidados',
          'cinco anos por hijos bps',
          'ley 20130 articulo 43',
          'jubilacion de la mujer uruguay',
          'un ano por hijo bps',
          'computo por hijo discapacidad severa',
        ],
      },
      {
        to: '/renunciar-al-trabajo-uruguay',
        labelKey: 'nav.renunciarTrabajo',
        icon: 'mdi-exit-run',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'renuncia uruguay',
          'si renuncio cobro algo',
          'que me corresponde si renuncio',
          'liquidacion por renuncia uruguay',
          'renunciar al trabajo uruguay',
          'licencia no gozada renuncia',
          'aguinaldo si renuncio',
          'salario vacacional renuncia',
          'plazo para pagar la liquidacion uruguay',
          'no me pagan la liquidacion',
          'recargo 10 por ciento creditos laborales',
          'ley 18572 articulo 29',
        ],
      },
      {
        to: '/cuando-se-cobra-el-aguinaldo-uruguay',
        labelKey: 'nav.aguinaldoUruguay',
        icon: 'mdi-gift-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'aguinaldo uruguay',
          'cuando se cobra el aguinaldo',
          'cuando se paga el aguinaldo',
          'aguinaldo 2026 uruguay',
          'medio aguinaldo junio',
          'segunda cuota aguinaldo diciembre',
          'sueldo anual complementario',
          'como se calcula el aguinaldo',
          'aguinaldo paga bps',
          'me voy del trabajo cobro aguinaldo',
        ],
      },
      {
        to: '/horas-extras-uruguay',
        labelKey: 'nav.horasExtras',
        icon: 'mdi-clock-plus-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'horas extras uruguay',
          'cuanto se paga la hora extra en uruguay',
          'tope horas extras uruguay',
          'horas extras uruguay ley',
          'me pueden obligar a hacer horas extras',
          'horas extras nocturnas uruguay',
          'recargo 100 por ciento hora extra',
          'jornada laboral uruguay 44 48 horas',
          'trabajo nocturno uruguay',
          'ley 15996',
        ],
      },
      {
        // El teletrabajo tiene ley propia desde 2021 (19.978) y reglamento desde 2022 (86/022), y
        // el sitio no lo nombraba en ninguna página: la palabra sólo aparecía como keyword
        // («teletrabajo vivienda») en este archivo y en `tools.ts`. Las preguntas que se buscan son
        // de plata y las contesta la norma: quién pone el equipo, quién paga los servicios, cuántas
        // horas podés no contestar y si la hora de más de un día es extra (no lo es: el exceso
        // diario se compensa en la misma semana, art. 8).
        to: '/teletrabajo-uruguay',
        labelKey: 'nav.teletrabajo',
        icon: 'mdi-laptop-account',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'teletrabajo uruguay',
          'ley de teletrabajo uruguay',
          'ley 19978',
          'decreto 86022 teletrabajo',
          'derecho a la desconexion uruguay',
          'quien paga la luz en el teletrabajo',
          'teletrabajo derechos uruguay',
          'me pueden obligar a teletrabajar',
          'volver a la oficina teletrabajo',
          'teletrabajo horas extras uruguay',
          'acuerdo de teletrabajo uruguay',
          'teletrabajo hibrido uruguay',
        ],
      },
      {
        to: '/licencias-especiales-uruguay',
        labelKey: 'nav.licenciasEspeciales',
        icon: 'mdi-calendar-heart',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'licencia por duelo uruguay',
          'dias por fallecimiento uruguay',
          'cuantos dias de licencia por fallecimiento',
          'licencia por fallecimiento de abuelo',
          'dias por fallecimiento de padre',
          'licencia por duelo hermano',
          'licencia por matrimonio uruguay',
          'licencia por estudio uruguay',
          'licencias especiales ley 18345',
          'me corresponde licencia por fallecimiento',
        ],
      },
      {
        // El régimen de la obra, que es el único del sector privado donde estas tres partidas NO
        // las paga el empleador. Va pegado a licencias especiales y al salario vacacional porque es
        // la variante de los dos: mismos derechos, otro pagador y otro calendario.
        //
        // Por qué es página propia y no una sección de `/cuando-se-cobra-el-aguinaldo-uruguay`: esa
        // página ya tiene a la construcción en su tabla de tres regímenes, con las dos partes del
        // aguinaldo y sus meses. Lo que no estaba en ninguna de las 211 páginas es la otra mitad del
        // régimen —la licencia y el salario vacacional que el BPS parte en dos pagos por el tope de
        // 16 días de diciembre—, más la postergación que se pide en el MTSS, la antigüedad que suma
        // los períodos de todos los empleadores y el multiempleo que obliga a declarar IRPF.
        to: '/licencia-de-la-construccion-uruguay',
        labelKey: 'nav.licenciaConstruccion',
        icon: 'mdi-hard-hat',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'licencia de la construccion uruguay',
          'aguinaldo construccion uruguay',
          'salario vacacional construccion',
          'cuando paga el bps la licencia de la construccion',
          'partidas salariales construccion bps',
          'aporte unificado de la construccion',
          'licencia por antiguedad construccion',
          'quien paga el aguinaldo en la construccion',
        ],
      },
      {
        to: '/salario-vacacional-uruguay',
        labelKey: 'nav.salarioVacacional',
        icon: 'mdi-beach',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'salario vacacional',
          'salario vacacional uruguay',
          'cuando se cobra el salario vacacional',
          'como se calcula el salario vacacional',
          'suma para el mejor goce de la licencia',
          'jornal liquido de vacaciones',
          'licencia anual uruguay',
          'cuantos dias de licencia me corresponden',
          'licencia por antiguedad',
          'salario vacacional irpf',
          'ley 16101',
          'me pagaron menos de salario vacacional',
        ],
      },
      {
        to: '/licencia-por-maternidad-y-paternidad-uruguay',
        labelKey: 'nav.licenciaParental',
        icon: 'mdi-baby-carriage',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'licencia por paternidad',
          'licencia por paternidad uruguay',
          'cuantos dias de licencia por paternidad',
          'licencia por paternidad 2026',
          'licencia por maternidad uruguay',
          'cuanto dura la licencia maternal',
          'subsidio por maternidad bps',
          'subsidio por paternidad bps',
          'medio horario por cuidados',
          'subsidio parental para cuidados',
          'ley 20312',
          'ley 19161',
          'cuando empieza la licencia por maternidad',
        ],
      },
      {
        to: '/asignacion-familiar-uruguay',
        labelKey: 'nav.asignacionFamiliar',
        icon: 'mdi-human-male-child',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'asignacion familiar',
          'asignacion familiar uruguay',
          'asignaciones familiares bps',
          'cuanto es la asignacion familiar',
          'plan de equidad bps',
          'asignacion familiar plan de equidad',
          'tope de ingresos asignacion familiar',
          'cada cuanto se cobra la asignacion familiar',
          'asignacion familiar hasta que edad',
          'como pedir la asignacion familiar',
          'ley 18227',
          'decreto ley 15084',
        ],
      },
      {
        to: '/trabajo-para-menores-de-edad-uruguay',
        labelKey: 'nav.trabajoMenores',
        icon: 'mdi-account-school-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'trabajo para menores de edad',
          'trabajar con 15 anos',
          'como hacer plata con 15 anos',
          'carne de trabajo inau',
          'edad minima para trabajar uruguay',
          'trabajo adolescente uruguay',
          'primer trabajo joven',
          'empleo juvenil ley 19133',
          'cuantas horas puede trabajar un menor',
          'trabajos prohibidos adolescentes',
        ],
      },
      {
        to: '/accidente-de-trabajo-uruguay',
        labelKey: 'nav.accidenteTrabajo',
        icon: 'mdi-medical-bag',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'accidente de trabajo uruguay',
          'bse accidente laboral',
          'denuncia patronal plazo',
          'indemnizacion temporaria dos tercios',
          'ley 16074',
          'me accidente trabajando que hago',
          'la empresa me echa la culpa del accidente',
        ],
      },
      {
        // Va pegada a trabajo en negro y a accidente de trabajo porque es la otra mitad de lo que
        // pregunta quien entra por una temporada: no cómo reclamar que no lo declaren, sino qué se
        // le liquida cuando el contrato se termina en la fecha prevista.
        to: '/trabajo-zafral-uruguay',
        labelKey: 'nav.trabajoZafral',
        icon: 'mdi-calendar-clock-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'trabajo zafral',
          'trabajo zafral uruguay',
          'contrato zafral',
          'trabajo de temporada uruguay',
          'zafral cobra aguinaldo',
          'zafral indemnizacion por despido',
          'seguro de paro zafral',
          'cuantos dias de licencia genera una temporada',
          'trabajo por temporada en balneario',
        ],
      },
      {
        to: '/denunciar-trabajo-en-negro-uruguay',
        labelKey: 'nav.trabajoEnNegro',
        icon: 'mdi-account-alert-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'trabajo en negro',
          'me tienen en negro',
          'denunciar a mi empleador',
          'no me aportan al bps',
          'no figuro en la historia laboral',
          'denuncia anonima inspeccion del trabajo',
          'trabajo sin recibo de sueldo',
          'me pagan una parte por fuera',
          'conciliacion previa mtss',
        ],
      },
      {
        // Las consultas «devolucion fonasa» / «estoy comprendido fonasa» estaban en las keywords de
        // /cambiar-de-mutualista-uruguay, que las menciona al pasar. Viven acá, que es la página
        // que las contesta.
        to: '/devolucion-fonasa-uruguay',
        labelKey: 'nav.devolucionFonasa',
        icon: 'mdi-cash-refund',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'devolucion fonasa',
          'devolucion fonasa bps',
          'cuando cobro la devolucion fonasa',
          'estoy comprendido fonasa',
          'excedente de aportes fonasa',
          'tope anual fonasa',
          'costo promedio equivalente',
          'cpe fonasa',
          'retencion irpf devolucion fonasa',
          'devolucion fonasa jubilados',
          'devolucion fonasa 2026',
          'como saber si tengo devolucion fonasa',
          'consulta devolucion fonasa',
          'a quien le corresponde devolucion fonasa',
          'anticipo fonasa',
          'anticipo fonasa servicios personales',
        ],
      },
      {
        // Trending Now 10/9/2026: 10.000+ búsquedas el día que la prensa publicó el valor 2026
        // ($ 17.591). Valor base, quién lo cobra y cómo se descuenta el 33 %.
        to: '/suplemento-solidario-bps',
        labelKey: 'nav.suplementoSolidario',
        icon: 'mdi-hand-coin',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'suplemento solidario',
          'suplemento solidario bps',
          'suplemento solidario 2026',
          'quienes cobran el suplemento solidario',
          'suplemento solidario requisitos',
          'suplemento solidario monto',
          'ley 20130 suplemento',
        ],
      },
      {
        // «pensión» apareció dos veces en Trending Now (10 y 13/9/2026, 2.000+). Completa el
        // racimo del BPS: el piso de quien NO tiene jubilación, que no es el suplemento.
        to: '/pension-a-la-vejez-uruguay',
        labelKey: 'nav.pensionVejez',
        icon: 'mdi-account-clock',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'pension a la vejez',
          'pension vejez bps',
          'pension por invalidez bps',
          'requisitos pension a la vejez',
          'monto pension a la vejez 2026',
          'pension no contributiva uruguay',
          'carencia de recursos bps',
          'asistencia a la vejez mides',
        ],
      },
      {
        // La otra mitad del racimo del BPS, y la que se pide en el peor momento: la pensión a la
        // vejez es el piso de quien NUNCA generó jubilación; ésta la genera el trabajo del que
        // falleció. El ángulo propio es que la fecha del fallecimiento parte el tema en dos (la
        // Ley 20.130 derogó los arts. 25 y 26 de la Ley 16.713) y que el plazo lo decide la edad
        // que tenía el beneficiario ESE día, no la de hoy.
        to: '/pension-por-sobrevivencia-uruguay',
        labelKey: 'nav.pensionSobrevivencia',
        icon: 'mdi-account-heart-outline',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'pension por sobrevivencia',
          'pension de viudez uruguay',
          'pension por fallecimiento bps',
          'cuantos anos se cobra la pension de viudez',
          'pension sobrevivencia ley 20130',
          'topes de ingresos pension viudez',
          'pension de viudez concubinato',
          'minimo pension sobrevivencia 2026',
        ],
      },
      {
        // El agujero del racimo del BPS: la palabra «incapacidad» no aparecía en NINGUNA entrada
        // de este archivo ni de `searchIndex.ts`. Lo que el sitio ya tenía es lo de al lado y no
        // es esto: `/accidente-de-trabajo-uruguay` es la renta del BSE, la guía del subsidio por
        // enfermedad es la licencia que se cobra mientras dura, y la pensión por invalidez NO
        // CONTRIBUTIVA vive en `/pension-a-la-vejez-uruguay` porque el BPS las liquida en la misma
        // fila de su tabla de montos.
        //
        // El ángulo propio son dos cosas que la norma dice y los resúmenes no: que la causal por
        // incapacidad «opera exclusivamente» cuando no hay otra causal posible (Ley 20.130,
        // art. 41), o sea que no es una vía para jubilarse antes; y que acá el régimen lo decide la
        // FECHA EN QUE SE PIDE la cobertura y no el año de nacimiento (art. 6, num. 3), al revés
        // que en la jubilación común. El piso del subsidio es el de la pensión por invalidez y
        // vejez, que el sitio ya publica.
        to: '/jubilacion-por-incapacidad-uruguay',
        labelKey: 'nav.jubilacionIncapacidad',
        icon: 'mdi-wheelchair-accessibility',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'jubilacion por incapacidad total bps',
          'subsidio transitorio por incapacidad parcial',
          'pension por invalidez bps',
          'incapacidad laboral uruguay',
          'junta medica bps',
          'evaluacion de incapacidad bps',
          'cuanto se cobra por incapacidad uruguay',
          'ley 20130 incapacidad',
        ],
      },
      {
        // «bps cobro» es la consulta más grande de todo el racimo del BPS (índice 100 en el
        // barrido de Trends del 15/9/2026, con «fecha de cobro bps» en 37) y no la contestaba
        // ninguna página del sitio. No publica el calendario del mes —envejece el 1.º— sino el
        // mecanismo y las cuatro vías para consultar la fecha propia.
        to: '/fecha-de-cobro-bps-uruguay',
        labelKey: 'nav.fechaCobroBps',
        icon: 'mdi-calendar-clock',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'fecha de cobro bps',
          'bps cobro',
          'cuando cobro bps',
          'bps fecha y lugar de cobro',
          'calendario de cobros bps',
          'donde cobro bps',
          'pago de prestaciones bps',
          'sms 1997 bps',
        ],
      },
      {
        to: '/plan-de-vida-uruguay',
        labelKey: 'nav.planDeVida',
        icon: 'mdi-chart-timeline-variant',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'como distribuir mi sueldo',
          'en que gastar el sueldo',
          'cuanto ahorrar por mes uruguay',
          'pagar deuda o ahorrar',
          'plan financiero uruguay',
          'presupuesto personal uruguay',
          'que hacer con el excedente',
          'orden de prioridades plata',
        ],
      },
      {
        // El Fondo de Solidaridad aparecía en nueve archivos del sitio —la calculadora de sueldo
        // líquido, las deducciones del IRPF, los gastos del hogar— siempre como un descuento que
        // hay que meter en OTRA cuenta, y en ninguno como la pregunta propia: quién lo paga,
        // cuánto y hasta cuándo. Y el ángulo que el sitio puede dar es el peso: la escala vigente
        // está en BPC y acá la BPC está auditada. La versión en salarios mínimos que devuelven los
        // buscadores es el texto derogado.
        to: '/fondo-de-solidaridad-uruguay',
        labelKey: 'nav.fondoDeSolidaridad',
        icon: 'mdi-school-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'fondo de solidaridad',
          'fondo de solidaridad uruguay',
          'cuanto se paga fondo de solidaridad',
          'fondo de solidaridad 2026',
          'aporte fondo de solidaridad bpc',
          'quienes pagan fondo de solidaridad',
          'fondo de solidaridad udelar',
          'adicional fondo de solidaridad',
          'hasta cuando se paga el fondo de solidaridad',
          'fondo de solidaridad utec utu',
          'exoneracion fondo de solidaridad',
        ],
      },
      {
        to: '/uruguay-abraza-asignacion-unificada',
        labelKey: 'nav.unifiedAllowance',
        icon: 'mdi-hand-heart-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'uruguay abraza',
          'asignacion unificada',
          'asignacion familiar unificada',
          'asignacion unica infancia',
          'asignacion familiar 2027',
          'nueva asignacion familiar bps',
          'tarjeta uruguay abraza',
          'tarjeta mides',
          'tarjeta uruguay social',
          'tus mides',
          'saldo tarjeta mides',
          'bono crianza',
          'ley 20531',
        ],
      },
    ],
  },
  {
    id: 'consumer',
    titleKey: 'search.section.consumer',
    blurbKey: 'nav.sectionBlurb.consumer',
    icon: 'mdi-cart-outline',
    cluster: 'life',
    entries: [
      {
        to: '/equipar-casa-uruguay',
        localized: true,
        labelKey: 'nav.equiparCasa',
        icon: 'mdi-fridge-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cuanto sale amueblar una casa uruguay',
          'equipar casa vacia',
          'que comprar para mudarse',
          'lista de cosas para independizarse',
          'precio heladera uruguay',
          'precio colchon uruguay',
          'electrodomesticos usados uruguay',
          'primera casa que comprar',
        ],
      },
      {
        // El directorio de avisos detrás de equipar: una fila por aviso de ML, Marketplace y
        // tiendas, con filtros. Las 39 páginas por categoría cuelgan de él (DYNAMIC_ROUTE_KEYS).
        to: '/equipar-casa-uruguay/productos',
        labelKey: 'nav.equiparProductos',
        icon: 'mdi-view-grid-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'heladera usada uruguay',
          'lavarropas usado marketplace',
          'colchon precio mercadolibre uruguay',
          'avisos electrodomesticos uruguay',
          'muebles usados montevideo',
          'lista para amueblar la casa',
        ],
      },
      {
        // La pregunta llegó tal cual a r/uruguay el 19/10/2026: cuánto gastar en un sommier de 2
        // plazas, y hasta dónde es inversión. La contesta la misma cosecha de equipar, que desde ese
        // día mide el sommier en su propia fila: la banda del día, qué compra cada tramo según el
        // título de sus avisos y cuánto se aleja el precio tachado de lo que cobra el mercado.
        to: '/cuanto-gastar-en-un-sommier-uruguay',
        labelKey: 'nav.sommier',
        icon: 'mdi-bed-king-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cuanto gastar en un sommier',
          'cuanto sale un sommier 2 plazas',
          'precio sommier 2 plazas uruguay',
          'sommier o colchon',
          'sommier caro vale la pena',
          'sommier pocket o bonnell',
          'sommier ortopedico',
          'primera mudanza que comprar',
        ],
      },
      {
        to: '/celulares-uruguay',
        labelKey: 'nav.celulares',
        icon: 'mdi-cellphone',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'precio celular uruguay',
          'cuanto sale un iphone en uruguay',
          'precio iphone uruguay',
          'precio samsung uruguay',
          'traer celular de estados unidos',
          'conviene traer iphone de eeuu',
          'celular mas barato uruguay',
          'comparar precios celulares uruguay',
          'motorola uruguay precio',
          'xiaomi uruguay precio',
        ],
      },
      {
        // Job diario `currency-armadores`: avisos de Marketplace y Mercado Libre, fichas de Google y
        // tarifas relevadas. Sólo en español: la canónica es la URL española.
        to: '/armadores-de-muebles-montevideo',
        labelKey: 'nav.armadores',
        icon: 'mdi-hammer-screwdriver',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'armador de muebles montevideo',
          'armado de muebles a domicilio precio',
          'cuanto cobra un armador de muebles',
          'precio armar ropero placard cama',
          'armadores de muebles por barrio pocitos cordon malvin',
          'desarmado de muebles mudanza',
        ],
      },
      {
        // Relevado a mano (utils/solarDirectoryData.json), con la fecha de revisión en la página. Sólo
        // en español: la canónica es la URL española.
        to: '/paneles-solares-uruguay',
        labelKey: 'nav.panelesSolares',
        icon: 'mdi-solar-power-variant-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'paneles solares uruguay',
          'paneles solares precio uruguay',
          'cuanto cuesta instalar paneles solares',
          'instaladores de paneles solares',
          'energia solar fotovoltaica uruguay',
          'empresas de energia solar uruguay',
          'microgeneracion ute',
          'kit solar uruguay',
        ],
      },
      {
        // Los avisos de equipos (sync_solar.ts, una corrida por día). Sólo en español.
        to: '/paneles-solares-uruguay/equipos',
        labelKey: 'nav.panelesSolaresEquipos',
        icon: 'mdi-solar-panel',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'panel solar precio uruguay',
          'inversor solar precio',
          'inversor hibrido uruguay',
          'bateria de litio solar precio',
          'panel solar 550w',
          'kit solar off grid',
        ],
      },
      {
        to: '/meal-prep-uruguay',
        labelKey: 'nav.mealPrep',
        icon: 'mdi-food-takeout-box-outline',
        // Los precios de la lista de compras salen del barrido diario del SIPC.
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'meal prep uruguay',
          'viandas para la semana',
          'tuppers para la semana',
          'que cocinar para toda la semana',
          'plan de comidas semanal',
          'recetas faciles air fryer',
          'recetas microondas',
          'cuantas calorias tengo que comer',
          'dieta balanceada uruguay',
          'lista de compras semanal',
          'cocinar un dia comer toda la semana',
          'cuanto dura la comida en la heladera',
        ],
      },
      {
        to: '/precios-de-supermercado-uruguay',
        labelKey: 'nav.preciosSupermercado',
        icon: 'mdi-cart-outline',
        // El barrido corre una vez por dia y el contenido cambia con el: mismo
        // caso que alquileres, por eso `daily`.
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'precios supermercado uruguay',
          'precios de supermercados',
          'comparar precios supermercado',
          'canasta basica uruguay',
          'donde esta mas barato',
          'precios uruguay',
          'sipc precios',
          'supermercado mas barato uruguay',
          'precio del aceite uruguay',
        ],
      },
      {
        to: '/tiendas-online-uruguay',
        labelKey: 'nav.tiendasOnline',
        icon: 'mdi-store-search-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'tiendas online uruguay opiniones',
          'es confiable esta tienda',
          'opiniones tienda online uruguay',
          'reclamo tienda online uruguay',
          'trustpilot tienda uruguay',
          'hace cuanto existe esta tienda',
          'tienda online uruguay estafa',
        ],
      },
      {
        to: '/emprendimientos-de-instagram-uruguay',
        labelKey: 'nav.emprendimientosInstagram',
        icon: 'mdi-instagram',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'emprendimientos uruguayos instagram',
          'emprendimientos instagram uruguay',
          'tiendas de instagram uruguay',
          'emprendimientos montevideo',
          'tortas por encargo montevideo instagram',
          'regalos originales uruguay',
          'hecho en uruguay instagram',
          'impresion 3d uruguay instagram',
        ],
      },
      {
        // El veredicto de cada serie (sube, baja, sin tendencia clara) y el informe mensual
        // (`/termometro-del-mercado-uruguay/<AAAA-MM>`, DYNAMIC_ROUTE_KEYS). docs/app/MARKET_TRENDS.md.
        to: '/termometro-del-mercado-uruguay',
        labelKey: 'nav.termometroMercado',
        icon: 'mdi-thermometer',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'suben los alquileres uruguay',
          'bajan los precios uruguay',
          'tendencia precio alquileres',
          'tendencia precio autos usados',
          'va a subir el dolar uruguay',
          'termometro del mercado',
          'informe mensual de precios uruguay',
        ],
      },
      {
        to: '/avisos-vendidos-uruguay',
        labelKey: 'nav.avisosVendidos',
        icon: 'mdi-archive-clock-outline',
        priority: 0.6,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'avisos vendidos uruguay',
          'a cuanto se vendio uruguay',
          'autos vendidos uruguay',
          'alquileres ya alquilados uruguay',
          'publicaciones pausadas',
          'aviso no disponible marketplace',
        ],
      },
      {
        // Qué mira la gente en cada directorio (docs/app/MAS_VISTOS.md).
        to: '/lo-mas-visto-uruguay',
        labelKey: 'nav.mostViewed',
        icon: 'mdi-eye-outline',
        priority: 0.6,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'lo mas visto uruguay',
          'autos mas buscados uruguay',
          'autos mas vistos',
          'alquileres mas vistos',
          'barrios mas buscados montevideo',
          'celulares mas buscados uruguay',
          'ranking de avisos',
        ],
      },
      {
        to: '/cambios-de-precio-uruguay',
        labelKey: 'nav.cambiosDePrecio',
        icon: 'mdi-swap-vertical',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'bajo de precio uruguay',
          'cambios de precio uruguay',
          'bajaron los alquileres uruguay',
          'bajaron los autos usados uruguay',
          'subio el precio uruguay',
          'seguimiento de precios uruguay',
        ],
      },
      {
        to: '/ciberlunes-y-black-friday-uruguay',
        labelKey: 'nav.ciberlunes',
        icon: 'mdi-sale-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'ciberlunes uruguay',
          'black friday uruguay',
          'es real el descuento',
          'precio tachado uruguay',
          'ciberlunes 2026',
          'black friday 2026 uruguay',
          'ofertas infladas antes del descuento',
          'cedu ciberlunes',
        ],
      },
      {
        // Computadoras y piezas usadas de Facebook Marketplace y Mercado Libre, cada PC comparada
        // contra lo que salen hoy sus piezas (currency-computadoras). Va al lado de motos porque
        // comparte la forma de directorio de avisos, no el tema.
        to: '/computadoras-usadas-uruguay',
        labelKey: 'nav.computadorasUsadas',
        icon: 'mdi-laptop',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'computadoras usadas uruguay',
          'notebook usada uruguay',
          'pc gamer usada uruguay',
          'pc usada montevideo',
          'placa de video usada uruguay',
          'cuanto vale mi pc usada',
        ],
      },
      {
        // El mismo directorio con el filtro de notebooks puesto (docs/app/PAGINAS_DE_BUSQUEDA.md).
        to: '/laptops-usadas-uruguay',
        labelKey: 'nav.laptopsUsadas',
        icon: 'mdi-laptop',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'laptops usadas uruguay',
          'laptop usada',
          'notebook usada',
          'macbook usada uruguay',
          'notebook gamer usada',
          'laptop barata',
        ],
      },
      {
        // Seis directorios de un mismo job (currency-tecnologia, 29/12/2026): docs/app/TECNOLOGIA.md.
        to: '/consolas-uruguay',
        labelKey: 'nav.consolas',
        icon: 'mdi-controller',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'consolas uruguay',
          'play 5 precio uruguay',
          'playstation 5 uruguay',
          'ps5 usada',
          'play 4 usada',
          'xbox uruguay',
          'nintendo switch uruguay',
          'steam deck uruguay',
          'consola usada',
        ],
      },
      {
        to: '/tablets-uruguay',
        labelKey: 'nav.tablets',
        icon: 'mdi-tablet',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'tablets uruguay',
          'tablet precio',
          'ipad uruguay',
          'ipad usado',
          'tablet samsung',
          'tablet lenovo',
          'tablet usada',
        ],
      },
      {
        to: '/monitores-uruguay',
        labelKey: 'nav.monitores',
        icon: 'mdi-monitor',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'monitores uruguay',
          'precio de monitores',
          'monitor gamer',
          'monitor 144hz',
          'monitor 24 pulgadas',
          'monitor curvo',
          'monitor usado',
        ],
      },
      {
        to: '/smartwatches-uruguay',
        labelKey: 'nav.smartwatches',
        icon: 'mdi-watch',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'smartwatch uruguay',
          'reloj inteligente',
          'apple watch uruguay',
          'galaxy watch',
          'garmin uruguay',
          'smartwatch precio',
        ],
      },
      {
        to: '/lectores-de-libros-uruguay',
        labelKey: 'nav.lectoresLibros',
        icon: 'mdi-book-open-page-variant-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'kindle uruguay',
          'kindle precio',
          'lector de libros electronicos',
          'ereader uruguay',
          'kobo uruguay',
        ],
      },
      {
        to: '/proyectores-uruguay',
        labelKey: 'nav.proyectores',
        icon: 'mdi-projector',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'proyector uruguay',
          'proyector precio',
          'mini proyector',
          'proyector usado',
          'proyector epson',
        ],
      },
      {
        to: '/cuatriciclos-uruguay',
        labelKey: 'nav.cuatriciclos',
        icon: 'mdi-atv',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cuatriciclos uruguay',
          'cuatriciclo usado',
          'cuatriciclo precio',
          'cuatri 4x4',
          'utv uruguay',
          'atv',
        ],
      },
      {
        // Tractores cortacésped, cortadoras de empuje y robots de Mercado Libre, Facebook
        // Marketplace y tiendas de jardín (currency-cortacesped, 4/12/2026). Al lado de
        // computadoras porque comparte la forma de directorio de avisos, no el tema.
        to: '/cortadoras-de-cesped-uruguay',
        labelKey: 'nav.cortadorasCesped',
        icon: 'mdi-mower',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cortadora de cesped uruguay',
          'cortadora de pasto uruguay',
          'tractor cortacesped uruguay',
          'tractor corta pasto usado',
          'cortadora de cesped a nafta precio',
          'robot cortacesped uruguay',
        ],
      },
      {
        // El armador (23/12/2026): uso y presupuesto → una PC con ofertas publicadas y compatibles.
        to: '/armar-pc-uruguay',
        labelKey: 'nav.armarPc',
        icon: 'mdi-desktop-tower',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'armar pc uruguay',
          'armar pc gamer uruguay',
          'configurador de pc uruguay',
          'presupuesto pc gamer uruguay',
          'compatibilidad componentes pc',
        ],
      },
      {
        // Una fila por oferta de pieza suelta, nueva o usada, de tiendas, Mercado Libre y Marketplace.
        to: '/componentes-pc-uruguay',
        labelKey: 'nav.componentesPc',
        icon: 'mdi-memory',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'componentes de pc uruguay',
          'placas de video uruguay',
          'placa de video usada uruguay',
          'procesadores uruguay',
          'memoria ram uruguay',
          'mother uruguay',
          'tarjeta grafica uruguay',
          'cuantas placas de video hay por modelo',
        ],
      },
      {
        // Armar o comprar armada, qué placa y qué procesador rinden más por dólar, qué comprar usado.
        to: '/analisis-computadoras-uruguay',
        labelKey: 'nav.analisisComputadoras',
        icon: 'mdi-chart-line',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'conviene armar una pc',
          'mejor placa de video calidad precio',
          'mejor procesador calidad precio uruguay',
          'conviene placa de video usada',
        ],
      },
      {
        // La tabla contra la que el directorio compara cada aviso, publicada sola: el precio de hoy
        // de cada componente nuevo y usado, y cuánto sale armar unas PCs tipo.
        to: '/precios-componentes-pc-uruguay',
        labelKey: 'nav.preciosComponentesPc',
        icon: 'mdi-chip',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'precio placa de video uruguay',
          'cuanto sale armar una pc uruguay',
          'precio procesador uruguay',
          'precio memoria ram uruguay',
          'componentes de pc uruguay',
          'armar pc gamer uruguay precio',
        ],
      },
      {
        // Las computadoras usadas que piden bastante menos que sus iguales o sus piezas, con la
        // regla de las oportunidades de autos (24/11/2026).
        to: '/oportunidades-computadoras-usadas-uruguay',
        labelKey: 'nav.oportunidadesComputadoras',
        icon: 'mdi-tag-arrow-down-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'notebook usada barata uruguay',
          'oportunidades computadoras usadas',
          'pc gamer barata uruguay',
          'ofertas notebooks usadas montevideo',
        ],
      },
      {
        // Cuánto se pide por una notebook usada por marca, procesador, generación, RAM y chip de Mac.
        to: '/precios-notebooks-usadas-uruguay',
        labelKey: 'nav.preciosNotebooks',
        icon: 'mdi-chart-box-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'precio notebook usada uruguay',
          'cuanto sale una notebook usada',
          'precio macbook usada uruguay',
          'precio macbook air m1 uruguay',
          'notebook i5 usada precio',
        ],
      },
      {
        to: '/productos-que-te-cambian-la-vida-uruguay',
        labelKey: 'nav.productosVida',
        icon: 'mdi-lightbulb-on-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'productos que te cambian la vida',
          'que producto te cambio la vida reddit uruguay',
          'mejores compras mercado libre uruguay',
          'precio freidora de aire uruguay',
          'precio lavavajillas uruguay',
          'precio aspiradora robot uruguay',
          'calientacama precio',
          'secarropas precio uruguay',
        ],
      },
      {
        to: '/sillas-escritorio-uruguay/precios',
        labelKey: 'nav.chairPrices',
        icon: 'mdi-tag-multiple-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'precios sillas escritorio uruguay',
          'comparar precios sillas',
          'sillas baratas uruguay',
          'silla escritorio mercado libre',
          'cuanto sale una silla de escritorio',
          'directorio de sillas',
          'sillas gamer precio uruguay',
        ],
      },
      {
        // La otra mitad de currency-contenedores: las casas están en «Vivienda».
        to: '/contenedores-uruguay',
        labelKey: 'nav.contenedores',
        icon: 'mdi-truck-cargo-container',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'contenedores',
          'contenedor 20 pies',
          'contenedor 40 pies medidas',
          'venta de contenedores montevideo',
          'alquiler de contenedores',
          'contenedor oficina',
          'contenedor refrigerado',
          'modulos habitacionales',
        ],
      },
      {
        // currency-depositos, 26/12/2026.
        to: '/depositos-y-galpones-en-alquiler-uruguay',
        labelKey: 'nav.depositosAlquiler',
        icon: 'mdi-warehouse',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'galpones en alquiler',
          'depositos en alquiler',
          'alquiler de depositos montevideo',
          'galpon alquiler canelones',
          'local industrial alquiler',
          'alquiler baulera',
          'deposito logistico',
        ],
      },
      {
        to: '/depositos-y-galpones-en-venta-uruguay',
        labelKey: 'nav.depositosVenta',
        icon: 'mdi-warehouse',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'galpones en venta',
          'depositos en venta',
          'venta de galpones montevideo',
          'local industrial venta',
          'galpon con renta',
        ],
      },
      // Páginas que creó el pipeline de huecos de Reddit, en su propio archivo para que un job
      // automático nunca tenga que parchear ESTE. Ver app/utils/generatedPages.ts.
      ...GENERATED_NAV,
    ],
  },
  {
    id: 'imports',
    titleKey: 'search.section.imports',
    blurbKey: 'nav.sectionBlurb.imports',
    icon: 'mdi-package-variant-closed',
    cluster: 'life',
    entries: [
      {
        to: '/preguntas-frecuentes-aduana-uruguay',
        labelKey: 'nav.aduanaFaq',
        icon: 'mdi-comment-question-outline',
        priority: 0.9,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'preguntas frecuentes aduana uruguay',
          'faq importaciones uruguay',
          'dudas franquicia aduana',
          'paquete retenido',
          'productos prohibidos',
          'preguntas reddit aduana',
          'compras exterior',
          'impuestos courier',
        ],
      },
      {
        to: '/declarar-compra-exterior-uruguay',
        labelKey: 'nav.declararCompraExterior',
        icon: 'mdi-file-sign',
        priority: 0.9,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'declarar compra exterior uruguay',
          'compra exterior sin courier',
          'declarar paquete correo uruguayo',
          'ahiva aduana',
          'amazon global uruguay',
          'temu importacion gestionada',
          'import fees deposit',
          'quien declara aduana',
          'despachante compra exterior',
        ],
      },
      {
        to: '/recibir-regalos-del-exterior-uruguay',
        labelKey: 'nav.recibirRegalos',
        icon: 'mdi-gift-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'recibir regalos del exterior uruguay',
          'mandar regalo a uruguay desde el exterior',
          'obsequio familiar aduana uruguay',
          'carta dentro del paquete uruguay',
          'correspondencia aduana uruguay',
          'declarar obsequio correo uruguayo',
          'accesorios caravanas aduana uruguay',
          'regalo cumpleanos exterior aduana',
        ],
      },
      {
        to: '/donde-te-entregan-el-paquete-uruguay',
        labelKey: 'nav.dondeEntreganPaquete',
        icon: 'mdi-mailbox-open-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'donde me entregan el paquete',
          'retirar paquete en sucursal correo uruguayo',
          'no estaba en casa paquete',
          'aviso de visita correo',
          'entrega en agencia aliexpress',
          'cambiar direccion de entrega paquete',
          'recibir paquete sin domicilio fijo',
          'cuantos dias guardan el paquete',
        ],
      },
      {
        to: '/envio-directo-o-casillero-uruguay',
        labelKey: 'nav.envioDirectoOCasillero',
        icon: 'mdi-airplane-marker',
        priority: 0.9,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'envio directo o casillero uruguay',
          'comprar en ebay desde uruguay',
          'casillero miami o espana',
          'conviene casillero o envio directo',
          'de minimis estados unidos',
          'iva europeo casillero espana',
          'comprar en europa y traer a uruguay',
          'punto mio miami o madrid',
          'ebay envio directo aduana uruguay',
          'redirigir paquete a uruguay',
        ],
      },
      {
        to: '/importar',
        labelKey: 'nav.importarCategorias',
        icon: 'mdi-package-variant-closed',
        priority: 0.9,
        changefreq: 'monthly',
        keywords: [
          'importar por categoria',
          'importar libros a uruguay',
          'importar celulares uruguay',
          'importar medicamentos uruguay',
          'que impuestos paga cada producto',
          'productos exentos de iva importacion',
          'exenciones aduana uruguay',
          'tramites importacion uruguay',
        ],
      },
      {
        to: '/franquicia-aduana-uruguay',
        labelKey: 'nav.franquiciaAduana',
        icon: 'mdi-package-variant-closed-check',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'franquicia aduana uruguay',
          'comprar en el exterior uruguay',
          'iva compras exterior',
          'courier uruguay impuestos',
          'decreto 50/026',
          'franquicia 800 dolares',
          'vendedor registrado aduana',
          'tiendamia iva',
          'exoneracion iva estados unidos',
          '1 de febrero 2027 aduana',
        ],
      },
      {
        // La gente no busca "franquicia aduanera": busca "impuesto Temu". Trends UY (15/9/2026)
        // midió "impuesto temu" +450 % a 12 meses y la frase estaba en cero archivos del repo,
        // mientras /franquicia-aduana-uruguay explicaba el régimen con el nombre de la norma.
        // Esta página contesta la misma mecánica con el nombre con el que se pregunta, y su
        // gancho es el mínimo legal de IVA: un paquete de US$ 19 paga US$ 20.
        to: '/impuesto-temu-uruguay',
        labelKey: 'nav.impuestoTemu',
        icon: 'mdi-shopping-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'impuesto temu',
          'impuesto temu uruguay',
          'temu impuestos',
          'comprar en temu desde uruguay',
          'shein uruguay impuestos',
          'aliexpress uruguay aduana',
          'cuanto se paga por comprar en temu',
          'minimo de iva envio postal',
        ],
      },
      {
        to: '/importar-a-uruguay-siendo-extranjero',
        labelKey: 'nav.importarExtranjero',
        icon: 'mdi-passport',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'importar a uruguay siendo extranjero',
          'compras exterior uruguay turista',
          'importar mercosur uruguay',
          'amazon uruguay extranjero',
          'aliexpress uruguay',
          'franquicia sin cedula uruguaya',
          'courier uruguay extranjero',
          'vivir seis meses en uruguay',
        ],
      },
      {
        to: '/problemas-con-la-aduana-uruguay',
        labelKey: 'nav.problemasAduana',
        icon: 'mdi-clipboard-alert-outline',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'paquete retenido aduana uruguay',
          'aduana no libera el paquete',
          'me cobran de mas courier',
          'franquicia agotada aduana',
          'reclamo aduana uruguay',
          'decomiso aduana uruguay',
          'courier uruguay demora',
          'abandono aduanero uruguay',
          'ursec reclamo postal',
          'me piden factura para no pagar iva',
        ],
      },
      {
        to: '/importar-para-revender-uruguay',
        labelKey: 'nav.importarRevender',
        icon: 'mdi-store-cog-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'importar para revender uruguay',
          'necesito despachante de aduana',
          'importar sin despachante 800 dolares',
          'donde se paga el 60 por ciento aduana',
          'abrir unipersonal para importar',
          'importar accesorios de celular uruguay',
          'ursec homologacion bluetooth',
          'ursea productos electricos importar',
          'power bank courier uruguay',
          'dos dua por año persona fisica',
          'ecommerce uruguay importacion',
        ],
      },
      {
        to: '/franquicia-viajero-uruguay',
        labelKey: 'nav.franquiciaViajero',
        icon: 'mdi-bag-suitcase-outline',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'franquicia equipaje viajero uruguay',
          'franquicia aeropuerto carrasco',
          'cuanto puedo traer sin pagar impuesto uruguay',
          'canal rojo aeropuerto uruguay',
          'declaracion jurada equipaje',
          'equipaje aduana uruguay',
          'uso personal aduana',
          'despachante de aduana equipaje',
        ],
      },
      {
        to: '/declarar-dinero-en-efectivo-uruguay',
        labelKey: 'nav.declararEfectivo',
        icon: 'mdi-cash-multiple',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'cuanto dinero puedo sacar de uruguay',
          'declarar efectivo uruguay',
          'declarar dolares aeropuerto uruguay',
          'transporte de valores aduana uruguay',
          '10000 dolares frontera uruguay',
          'multa por no declarar dinero uruguay',
          'sacar dolares del pais uruguay',
          'llevar plata a argentina desde uruguay',
        ],
      },
      {
        to: '/couriers-uruguay',
        labelKey: 'nav.couriers',
        icon: 'mdi-truck-fast-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'courier',
          'couriers',
          'envios',
          'importar',
          'aliexpress',
          'amazon',
          'ebay',
          'compras exterior',
        ],
      },
    ],
  },
  {
    id: 'claims',
    titleKey: 'search.section.claims',
    blurbKey: 'nav.sectionBlurb.claims',
    icon: 'mdi-bullhorn-outline',
    cluster: 'life',
    entries: [
      {
        to: '/factura-de-ute-uruguay',
        labelKey: 'nav.facturaUte',
        icon: 'mdi-lightning-bolt-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'factura de ute alta',
          'por que sube la factura de ute',
          'tarifa residencial simple ute',
          'doble horario ute conviene',
          'triple horario ute valle',
          'escalones ute kwh',
          'bajar potencia contratada ute',
          'bonificacion 40 ute jubilados',
          'ute estudiantes fondo de solidaridad',
          'cargo fijo ute iva',
          'factura de ose saneamiento',
          'tarifas ute 2027',
          'aumento ute 2027',
          'tarifa ose 2027',
          'luz cara uruguay',
          'plan redondo ute',
          'plan redondo',
          'reclamo corte de luz',
          'ute corte de luz reclamo',
          'compensacion ute corte',
        ],
      },
      {
        to: '/factura-de-ose-uruguay',
        labelKey: 'nav.facturaOse',
        icon: 'mdi-water-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'factura de ose',
          'por que viene tan cara la factura de ose',
          'tarifa ose 2027',
          'tarifas ose 2027',
          'cargo fijo ose',
          'saneamiento ose cuanto es',
          'ose cobra el agua dos veces',
          'aumento de ose 2027',
          'decreto tarifario ose',
          'cuanto cuesta el agua en uruguay',
          'ose montevideo tarifa',
        ],
      },
      {
        to: '/tributos-domiciliarios-montevideo',
        labelKey: 'nav.householdTax',
        icon: 'mdi-home-import-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'tributos domiciliarios',
          'tributos domiciliarios montevideo',
          'tasa general municipal',
          'tributo domiciliario',
          'impuesto de puerta',
          'consulta deuda tributos domiciliarios',
          'vencimiento tributos domiciliarios',
          'duplicado tributos domiciliarios',
          'tarifa de saneamiento montevideo',
          'quien paga los tributos domiciliarios',
        ],
      },
      {
        to: '/planes-antel-uruguay',
        labelKey: 'nav.antelPlans',
        icon: 'mdi-cellphone-wireless',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'planes antel',
          'planes antel movil',
          'planes internet antel',
          'wifi antel',
          'contrato antel',
          'antel internet hogar',
          'planes fibra antel',
          'antel prepago',
          'antel tarifas',
          'universal hogares',
        ],
      },
      {
        to: '/que-pasa-si-no-pago-antel',
        labelKey: 'nav.deudaAntel',
        icon: 'mdi-router-wireless-off',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'que pasa si no pago antel',
          'cuando antel te corta el servicio',
          'antel cuanto demora en reconectar el internet',
          'deuda con antel',
          'antel bloqueo por falta de pago',
          'convenio de pago antel',
          'antel clearing deuda',
          'dar de baja antel con deuda',
          'reintegro corte antel 12 horas',
          'antel me cortaron el internet',
        ],
      },
      {
        // La demanda estaba medida y anotada desde setiembre («reclamo por corte de luz» +70 % en
        // Trends, `docs/seo/2026-09-15-google-trends-oportunidades.md`) y el sitio tenía cero: la
        // página de cortes mide los minutos sin luz por barrio y `/a-quien-le-reclamo-uruguay`
        // rutea a URSEA, pero ninguna contestaba si te tienen que devolver algo. El ángulo propio
        // es que la respuesta es contraintuitiva y está en la fuente: esa compensación NO se
        // reclama, la calcula URSEA por semestre y viaja como descuento en la factura.
        to: '/compensacion-por-corte-de-luz-uruguay',
        labelKey: 'nav.compensacionCorteDeLuz',
        icon: 'mdi-flash-alert-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'compensacion por corte de luz',
          'reclamo por corte de luz ute',
          'ute me tiene que compensar',
          'descuento en la factura por cortes de luz',
          'reclamo ursea ute',
          'cuanto compensa ute por un corte',
          'se me quemo un artefacto por un corte de luz',
          'calidad del servicio electrico uruguay',
        ],
      },
      {
        to: '/tickets-mutualistas-uruguay',
        localized: true,
        labelKey: 'nav.ticketsMutualistas',
        icon: 'mdi-receipt-text-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'tickets mutualistas uruguay',
          'precio ordenes mutualistas',
          'tasas moderadoras msp',
          'ticket medicamentos fonasa',
          'mutualistas en montevideo precios',
          'comparar costos mutualistas',
          'precio consulta mutualista',
        ],
      },
      {
        // Las listas del MSP y del MIDES unidas (currency-residenciales, 26/12/2026). Cada zona es una
        // página (DYNAMIC_ROUTE_KEYS).
        to: '/residenciales-para-adultos-mayores-uruguay',
        labelKey: 'nav.residenciales',
        icon: 'mdi-human-cane',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'residenciales de ancianos',
          'hogar de ancianos uruguay',
          'geriatricos montevideo',
          'casa de salud montevideo',
          'residenciales habilitados msp',
          'elepem',
          'residencial para adultos mayores',
          'cuanto cuesta un residencial de ancianos',
        ],
      },
      {
        // Aranceles de la AOU y de la Facultad, y lo que publican las clínicas.
        to: '/precios-dentista-uruguay',
        labelKey: 'nav.preciosDentista',
        icon: 'mdi-tooth-outline',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'cuanto cobra un dentista',
          'precios dentista uruguay',
          'cuanto sale un implante dental',
          'precio brackets uruguay',
          'precio extraccion de muela',
          'cuanto sale una limpieza dental',
          'precio tratamiento de conducto',
          'dentista gratis facultad de odontologia',
          'aranceles odontologicos',
        ],
      },
      {
        // La portada; cada rubro, zona y negocio tiene su página (DYNAMIC_ROUTE_KEYS).
        to: '/negocios-uruguay',
        labelKey: 'nav.negocios',
        icon: 'mdi-store-search-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'negocios por rubro',
          'dentistas cerca de mi',
          'ferreterias cerca de mi',
          'farmacias cerca',
          'veterinarias uruguay',
          'gomeria 24 horas',
          'cerrajeria 24 horas',
          'opticas uruguay',
          'gimnasios cerca de mi',
          'peluquerias cerca de mi',
          'barberias cerca de mi',
        ],
      },
      {
        to: '/cambiar-de-mutualista-uruguay',
        labelKey: 'nav.cambiarMutualista',
        icon: 'mdi-hospital-box-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'cambiar de mutualista',
          'corralito mutual',
          'movilidad regulada bps',
          'cambio de prestador de salud',
          'cuando puedo cambiar de mutualista',
          'digito de cedula mutualista',
          'permanencia 23 meses mutualista',
          'junasa cambio de prestador',
        ],
      },
      {
        to: '/denunciar-ruidos-molestos-uruguay',
        labelKey: 'nav.ruidosMolestos',
        icon: 'mdi-volume-off',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'ruidos molestos',
          'denunciar ruidos molestos',
          'ruido vecino',
          'contaminacion acustica uruguay',
          'decibeles permitidos uruguay',
          'denuncia intendencia ruido',
          'musica alta vecino',
          'ruido de boliche',
          'ley 17852',
          'sime intendencia ruido',
        ],
      },
      {
        to: '/grabacion-sin-consentimiento-uruguay',
        labelKey: 'nav.grabacionSinConsentimiento',
        icon: 'mdi-video-off-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'grabacion sin consentimiento',
          'me grabaron sin permiso',
          'subieron un video mio sin permiso',
          'derecho a la imagen uruguay',
          'como bajar un video de tiktok donde salgo',
          'denunciar cuenta de bromas tiktok',
          'ley 9739 articulo 21',
          'urcdp denuncia datos personales',
          'difusion de imagenes intimas uruguay',
          'ley 19580 articulo 92',
        ],
      },
      {
        to: '/me-cobran-algo-que-no-autorice',
        labelKey: 'nav.cobroNoAutorizado',
        icon: 'mdi-credit-card-remove-outline',
        priority: 0.9,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'me cobran algo que no autorice',
          'seguro renovado sin autorizacion',
          'como frenar un cobro recurrente',
          'desconocer un cargo de la tarjeta',
          'cobro indebido uruguay',
          'dar de baja un seguro uruguay',
          'renovacion automatica uruguay',
          'reclamo bcu aseguradora',
          'me siguen cobrando un servicio dado de baja',
          'debito automatico que no para',
        ],
      },
      {
        to: '/a-quien-le-reclamo-uruguay',
        labelKey: 'nav.aQuienLeReclamo',
        icon: 'mdi-gavel',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'a quien le reclamo',
          'defensa del consumidor uruguay',
          'reclamo ursea ute ose',
          'reclamo ursec antel',
          'reclamo bcu banco',
          'denuncia usuario financiero',
          'donde presento un reclamo',
          'organismo que corresponde reclamo',
        ],
      },
      {
        to: '/derechos-consumidor-compras-online',
        labelKey: 'nav.derechosConsumidor',
        icon: 'mdi-cart-check',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'derechos del consumidor uruguay',
          'compre online y no me entregan',
          'defensa del consumidor uruguay',
          'ley 17250',
          'derecho de arrepentimiento',
          'retracto compra web',
          'me cobraron y no entregan',
          'no me devuelven la plata tienda web',
          'cancelar compra online uruguay',
          'publicidad enganosa uruguay',
          'garantia legal uruguay',
          '0800 7005',
        ],
      },
      {
        to: '/defensa-al-consumidor-uruguay',
        labelKey: 'nav.defensaConsumidor',
        icon: 'mdi-scale-balance',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'defensa al consumidor uruguay',
          'area defensa del consumidor mef',
          'como hacer un reclamo defensa del consumidor',
          'defensa del consumidor me devuelve la plata',
          'devolucion en tienda fisica uruguay',
          'el comercio esta obligado a aceptar cambios',
          'vale de cambio vencimiento',
          'cambio por talle uruguay',
          'clausulas abusivas uruguay',
          'audiencia administrativa consumidor',
          'no vino a la audiencia',
        ],
      },
      {
        // El paso que seguía después de `/defensa-al-consumidor-uruguay`, que termina diciendo que
        // la restitución la ordena un juez y ahí dejaba al lector. Medido el 2026-11-03: cero
        // menciones de «menor cuantía» y de la Ley 18.507 en todo el sitio. Mismo ángulo propio que
        // `/elecciones-bps-2026`: los dos topes están en UR y la UR viva los pasa a pesos de hoy.
        to: '/reclamar-sin-abogado-uruguay',
        labelKey: 'nav.reclamarSinAbogado',
        icon: 'mdi-gavel',
        priority: 0.7,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'reclamar sin abogado uruguay',
          'demandar sin abogado uruguay',
          'juzgado de paz uruguay reclamo',
          'ley 18507',
          'proceso de menor cuantia consumo uruguay',
          'cuanto puedo reclamar sin abogado',
          'juicio de menor cuantia uruguay',
          'conciliacion previa uruguay',
          'timbre poder judicial uruguay',
          'demanda sin abogado juzgado de paz',
        ],
      },
      {
        to: '/estafas-uruguay',
        labelKey: 'nav.estafas',
        icon: 'mdi-shield-alert-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'me estafaron uruguay',
          'me clonaron la tarjeta',
          'phishing banco uruguay',
          'transferencia no autorizada',
          'me vaciaron la cuenta',
          'estafa marketplace uruguay',
          'reclamo al banco uruguay',
          'ley 19731',
          'denuncia bcu estafa',
          'que hago si me estafaron',
        ],
      },
      {
        to: '/clonacion-de-tarjetas-uruguay',
        labelKey: 'nav.clonacionTarjetas',
        icon: 'mdi-credit-card-lock-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'como clonan las tarjetas',
          'clonacion de tarjetas uruguay',
          'como evitar que me clonen la tarjeta',
          'cinta negra tarjeta numeros',
          'notificacion de compras tarjeta brou',
          'bloquear tarjeta desde la app',
          'tarjeta virtual uruguay',
          'contactless sin pin monto uruguay',
          'brou recompensa seguridad',
          'apple pay brou',
        ],
      },
      {
        to: '/advertencias-bcu',
        labelKey: 'nav.advertenciasBcu',
        icon: 'mdi-alert-octagon-outline',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'advertencias bcu',
          'empresas no autorizadas uruguay',
          'es confiable esta empresa',
          'estafa financiera uruguay',
          'banco central advertencia',
          'ponzi uruguay',
          'registro bcu entidades',
        ],
      },
      {
        to: '/cortes-de-luz-por-barrio-uruguay',
        labelKey: 'nav.cortesDeLuz',
        icon: 'mdi-flash-off-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'cortes de luz por barrio',
          'cortes de luz uruguay',
          'cuantos cortes de luz tiene mi barrio',
          'minutos sin luz ute',
          'barrios con mas cortes de luz',
          'cortes de luz montevideo',
          'calidad del servicio electrico ursea',
          'tca ursea agrupamiento',
        ],
      },
      {
        to: '/cortes-de-agua-por-barrio-uruguay',
        labelKey: 'nav.cortesDeAgua',
        icon: 'mdi-water-off-outline',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'cortes de agua por barrio',
          'cortes de agua uruguay',
          'ose cortes programados',
          'corte de agua montevideo',
          'cuantos cortes de agua tiene mi barrio',
          'interrupciones programadas ose',
          'barrios con mas cortes de agua',
          'ose aviso de corte de agua',
        ],
      },
      {
        to: '/reclamos-a-la-intendencia-por-barrio-uruguay',
        labelKey: 'nav.reclamosIntendencia',
        icon: 'mdi-clipboard-alert-outline',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'reclamos intendencia de montevideo',
          'sistema unico de reclamos',
          'reclamo alumbrado montevideo',
          'reclamo saneamiento montevideo',
          'reclamo limpieza montevideo',
          'foco quemado montevideo reclamo',
          'contenedor quemado reclamo',
          'barrios con mas reclamos montevideo',
        ],
      },
      {
        to: '/ayuda-si-te-quedas-sin-techo-uruguay',
        labelKey: 'nav.shelterHelp',
        icon: 'mdi-lifebuoy',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'refugios mides',
          'me quedo en la calle',
          'donde dormir esta noche',
          'telefono mides',
          'mides telefono',
          'comedores inda',
          'tarjeta uruguay social',
          'linea vida',
          'ayuda para gente sin casa',
        ],
      },
      {
        to: '/tiempos-de-espera-mutualista-uruguay',
        labelKey: 'nav.healthWaitTimes',
        icon: 'mdi-clock-alert-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'tiempos de espera mutualista',
          'decreto 44/026',
          'plazo maximo consulta especialista',
          'reclamo mutualista demora',
          'cuanto demora un especialista mutualista',
          'tiempo de espera cirugia uruguay',
          'reclamo asse demora',
          'decreto 359/007',
        ],
      },
    ],
  },
  {
    id: 'paperwork',
    titleKey: 'search.section.paperwork',
    blurbKey: 'nav.sectionBlurb.paperwork',
    icon: 'mdi-file-document-outline',
    cluster: 'life',
    entries: [
      {
        to: '/cuanto-sale-el-pasaporte-uruguayo',
        labelKey: 'nav.pasaporteCosto',
        icon: 'mdi-passport',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cuanto sale el pasaporte uruguayo',
          'precio pasaporte uruguay',
          'costo pasaporte uruguayo',
          'renovar pasaporte uruguay precio',
          'pasaporte urgente uruguay',
          'pasaporte primera vez uruguay',
          'certificado de antecedentes judiciales precio',
          'dnic pasaporte costo',
        ],
      },
      {
        to: '/certificado-de-antecedentes-judiciales-uruguay',
        labelKey: 'nav.certificadoAntecedentes',
        icon: 'mdi-file-document-check-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'certificado de antecedentes judiciales uruguay',
          'certificado de buena conducta uruguay',
          'cuanto sale el certificado de antecedentes judiciales',
          'antecedentes judiciales uruguay tramite',
          'certificado ley 19791',
          'certificado antecedentes judiciales urgente',
          'policia cientifica antecedentes judiciales',
          'certificado de antecedentes judiciales en linea',
        ],
      },
      {
        to: '/cuanto-sale-la-cedula-de-identidad-uruguaya',
        labelKey: 'nav.cedulaCosto',
        icon: 'mdi-card-account-details-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'cuanto sale la cedula de identidad uruguaya',
          'precio cedula uruguay',
          'costo renovar cedula uruguay',
          'cedula urgente uruguay cuanto sale',
          'cedula primera vez uruguay precio',
          'perdi la cedula uruguay cuanto sale',
          'cedula gratis rapiña uruguay',
          'exoneracion cedula mides',
          'dnic cedula costo',
        ],
      },
      {
        // El trámite, aparte del precio: la página de costo aparecía en las búsquedas de la
        // renovación y no contestaba cómo se agenda ni qué llevar (utils/idCardRenewal.ts).
        to: '/renovar-cedula-de-identidad-uruguay',
        labelKey: 'nav.cedulaRenovar',
        icon: 'mdi-calendar-check-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'renovar cedula de identidad',
          'cedula de identidad renovacion',
          'sacar fecha para la cedula',
          'agenda cedula de identidad',
          'requisitos para renovar la cedula',
          'cedula vencida uruguay',
          'cuantos años dura la cedula',
          'renovar cedula en el consulado',
          'reserva ci tuapp',
          'cedula primera vez requisitos',
        ],
      },
      {
        to: '/cuanto-sale-la-partida-de-nacimiento-uruguay',
        labelKey: 'nav.partidaNacimiento',
        icon: 'mdi-file-certificate-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'partida de nacimiento uruguay',
          'cuanto sale la partida de nacimiento',
          'partida de nacimiento digital uruguay',
          'partida de nacimiento online uruguay',
          'registro de estado civil partidas',
          'partida de matrimonio uruguay costo',
          'partida de defuncion uruguay',
          'apostillar partida de nacimiento uruguay',
          'dgrec partidas',
        ],
      },
      {
        to: '/apostillar-un-documento-uruguay',
        labelKey: 'nav.apostilla',
        icon: 'mdi-stamper',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'apostillar un documento uruguay',
          'apostilla uruguay',
          'cuanto sale la apostilla uruguay',
          'apostilla mrree cancilleria',
          'legalizacion de documentos uruguay',
          'legalizar documentos para el exterior uruguay',
          'apostilla convenio de la haya uruguay',
          'apostillar titulo universitario uruguay',
        ],
      },
      {
        to: '/permiso-de-menor-para-viajar-uruguay',
        labelKey: 'nav.permisoDeMenor',
        icon: 'mdi-airplane-check',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'permiso de menor uruguay',
          'permiso para viajar con menores uruguay',
          'cuanto sale el permiso de menor',
          'permiso de menor migracion uruguay',
          'menor viaja con un solo padre uruguay',
          'carta poder permiso de menor',
          'salida del pais menores uruguay',
          'permiso de menor pasaporte uruguayo',
        ],
      },
      {
        // La multa del voto obligatorio es sólo la mitad de la consulta: lo que la gente descubre
        // años después es que la credencial sin el sello traba ocho actos (Ley 16.017, arts. 9 a
        // 11), y uno de ellos —entrar a la Administración Pública— la propia ley dice que NO se
        // arregla pagando. Va en este tramo porque la pregunta llega pegada a un trámite frenado,
        // no a una elección. `/elecciones-bps-2026` cubre el comicio del 22/11/2026 y su régimen
        // propio; esta página cubre el general.
        to: '/multa-por-no-votar-uruguay',
        labelKey: 'nav.multaPorNoVotar',
        icon: 'mdi-vote-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'multa por no votar uruguay',
          'cuanto es la multa por no votar',
          'no vote que pasa uruguay',
          'justificar la no emision del voto',
          'credencial civica sin sello',
          'ley 16017 voto obligatorio',
          'pagar multa corte electoral',
          'constancia de voto para tramites',
        ],
      },
      {
        // Elección del 22/11/2026: «elecciones bps 2026 son obligatorias» y «multa por no votar»
        // eran breakout en Trends (2026-09-15); el sitio tiene la UR viva y da la multa en pesos.
        to: '/elecciones-bps-2026',
        labelKey: 'nav.eleccionesBps',
        icon: 'mdi-vote',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'elecciones bps',
          'elecciones bps 2026',
          'elecciones bps obligatorias',
          'multa por no votar bps',
          'elecciones bps circuitos',
          'padron elecciones bps',
          'quienes votan elecciones bps',
          'justificar no voto bps',
        ],
      },
      {
        // «carne de salud» se busca como un precio y la respuesta está en el
        // Decreto 274/017: en el prestador propio no se paga. Las consultas de
        // costo y vigencia no las contestaba ninguna página del sitio.
        to: '/carne-de-salud-uruguay',
        labelKey: 'nav.carneDeSalud',
        icon: 'mdi-card-account-details-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'carne de salud',
          'carne de salud uruguay',
          'cuanto sale el carne de salud',
          'carne de salud precio',
          'carne de salud gratis',
          'carne de salud asse',
          'carne de salud mutualista',
          'donde hacer el carne de salud',
          'cuanto dura el carne de salud',
          'carne de salud vigencia',
          'requisitos carne de salud',
          'control en salud decreto 274/017',
          'carne de salud provisorio',
        ],
      },
      {
        // «carne de manipulacion de alimentos» se busca como un precio y como un
        // plazo, y afuera se contesta con UNA cifra. No hay una: el carné no es
        // nacional. El Reglamento Bromatológico exige el carné de salud y pone la
        // capacitación a cargo del empleador; el carné lo crea, lo cobra y lo
        // fecha cada intendencia, así que sale $ 0 en Montevideo y $ 850 en
        // Paysandú. Ninguna página del sitio lo contestaba.
        to: '/carne-de-manipulacion-de-alimentos-uruguay',
        labelKey: 'nav.carneManipulacionAlimentos',
        icon: 'mdi-silverware-fork-knife',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'carne de manipulacion de alimentos',
          'carne de manipulador de alimentos',
          'carne de manipulacion de alimentos uruguay',
          'cuanto sale el carne de manipulacion de alimentos',
          'carne de manipulacion de alimentos montevideo',
          'carne de manipulacion de alimentos online',
          'curso de manipulacion de alimentos uruguay',
          'certificado de habilitacion en manipulacion de alimentos',
          'carne de manipulacion de alimentos canelones',
          'carne de manipulacion de alimentos maldonado',
          'cuanto dura el carne de manipulacion de alimentos',
          'renovar carne de manipulacion de alimentos',
        ],
      },
      {
        to: '/certificados-bps-uruguay',
        labelKey: 'nav.certificadosBps',
        icon: 'mdi-certificate-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'certificado comun bps',
          'certificado especial bps',
          'cuanto dura el certificado del bps',
          'vigencia certificado bps',
          'renovar certificado comun bps',
          'certificado especial para vender inmueble',
          'certificado bps para vender empresa',
          'estar al dia con bps',
          'certificado unico especial bps',
        ],
      },
      {
        to: '/certificado-unico-dgi-uruguay',
        labelKey: 'nav.certificadoUnicoDgi',
        icon: 'mdi-file-certificate-outline',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'certificado unico dgi',
          'certificado unico dgi vigencia anual',
          'certificado unico para vender inmueble',
          'certificado unico dgi vender auto',
          'formulario 5000 dgi',
          'formulario 5001 certificado unico especial',
          'consulta certificado unico dgi',
          'certificado unico dgi monotributo',
          'certificado unico habilitado dgi',
          'necesito certificado unico si cobro sueldo',
        ],
      },
      {
        to: '/mudarme-a-uruguay-residencia',
        labelKey: 'nav.mudarmeAUruguay',
        icon: 'mdi-airplane-landing',
        priority: 0.8,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'mudarme a uruguay',
          'residencia legal uruguay',
          'residencia mercosur',
          'cuanto ingreso piden para la residencia',
          'medios de vida migracion',
          'vivir en uruguay siendo extranjero',
          'residencia legal vs fiscal',
          'direccion nacional de migracion',
        ],
      },
      {
        to: '/becas-para-estudiar-uruguay',
        labelKey: 'nav.studyGrants',
        icon: 'mdi-school-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'beca fondo de solidaridad',
          'becas fondo de solidaridad 2027',
          'becas uruguay',
          'becas mec',
          'beca butia',
          'beca bienestar universitario',
          'becas udelar',
          'becas utu',
        ],
      },
      {
        to: '/bono-escolar-uruguay',
        labelKey: 'nav.schoolBonus',
        icon: 'mdi-bag-personal-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'bono escolar',
          'bono escolar 2027',
          'bono escolar bps',
          'bono escolar anep',
          'consultar bono escolar',
          'bono vuelta a clases',
          'bono de apoyo economico',
          'bono escolar cuando se paga',
          'bono para escolares',
          'bono liceal',
        ],
      },
      {
        to: '/timbre-profesional-uruguay',
        labelKey: 'nav.professionalStamp',
        icon: 'mdi-postage-stamp',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'timbre profesional',
          'timbre profesional precio',
          'timbre profesional donde comprar',
          'timbre profesional 2027',
          'timbre profesional valor 2026',
          'timbre certificado medico',
          'timbre caja de profesionales',
          'timbre para declaracion jurada',
          'timbre profesional 290',
        ],
      },
    ],
  },
  {
    id: 'tools',
    titleKey: 'search.section.tools',
    blurbKey: 'nav.sectionBlurb.tools',
    icon: 'mdi-calculator-variant-outline',
    cluster: 'more',
    entries: [
      {
        to: '/herramientas',
        labelKey: 'nav.herramientas',
        icon: 'mdi-tools',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: ['herramientas', 'calculadoras', 'calcular', 'simulador'],
      },
      {
        // El índice de los directorios (app/utils/directorios.ts), al lado del de herramientas:
        // son las dos páginas del sitio que existen para llevar a otras.
        to: '/directorios-uruguay',
        labelKey: 'nav.directorios',
        icon: 'mdi-view-grid-outline',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'directorios',
          'directorio',
          'comparadores',
          'comparador de precios uruguay',
          'que comparan',
          'todos los directorios',
          'casas autos celulares sillas alquileres tiendas',
        ],
      },
      {
        to: '/mi-lista',
        labelKey: 'nav.miLista',
        icon: 'mdi-playlist-star',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: [
          'mi lista',
          'lista de seguimiento',
          'seguimiento',
          'watchlist',
          'mis casas',
          'mis tarjetas',
          'mi zona',
          'mi barrio',
          'mi ciudad',
          'interior',
          'personalizado',
          'favoritos cambios',
        ],
      },
      {
        to: '/convertir',
        labelKey: 'nav.convertir',
        icon: 'mdi-cash-sync',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: ['convertir', 'conversion', 'cuanto es', 'pasar a pesos'],
      },
      {
        to: '/cotizacion',
        labelKey: 'nav.cotizacion',
        icon: 'mdi-cash-multiple',
        localized: true,
        priority: 0.8,
        changefreq: 'hourly',
        fresh: true,
        keywords: ['cotizacion', 'cotizaciones', 'monedas', 'divisas', 'precio'],
      },
      {
        to: '/indicadores',
        labelKey: 'nav.indicadores',
        icon: 'mdi-finance',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        // «up» y «unidad previsional» desde el 2026-11-29, el día que la UP dejó de ser la única
        // de las tres unidades que el BCU publica sin página propia en este sitio.
        keywords: [
          'indicadores',
          'unidad indexada',
          'ui',
          'ur',
          'up',
          'unidad previsional',
          'bpc',
          'inflacion',
        ],
      },
      {
        to: '/apps-economia-uruguay',
        labelKey: 'nav.apps',
        icon: 'mdi-cellphone-cog',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'apps',
          'aplicaciones',
          'app dinero',
          'apps bancarias',
          'billeteras',
          'mercado pago',
          'prex',
          'midinero',
          'app brou',
          'directorio apps',
        ],
      },
      {
        // Las apps del Estado que todos deberían tener y las del día a día, por categoría
        // (ómnibus, salud, trámites, luz, bancos). Las de plata siguen en /apps-economia-uruguay.
        to: '/apps-utiles-uruguay',
        labelKey: 'nav.appsUtiles',
        icon: 'mdi-cellphone-check',
        priority: 0.8,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'apps utiles uruguay',
          'apps del estado uruguay',
          'aplicaciones del gobierno uruguay',
          'app gub.uy',
          'app bps personas',
          'app asse',
          'app como ir',
          'app stm montevideo',
          'app ute',
          'mi antel',
          'app 911 uruguay',
          'identidad digital tuid abitab',
          'app omnibus montevideo',
          'apps que todo uruguayo deberia tener',
        ],
      },
      {
        // Las apps y webs que hacen desarrolladores uruguayos por su cuenta. No entran en
        // /apps-utiles-uruguay (sólo apps de tienda publicadas por quien presta el servicio); la
        // lista nació del hilo «Recopilatorio apps uruguayas» de r/CharruaDevs (17/11/2026).
        to: '/apps-hechas-en-uruguay',
        labelKey: 'nav.appsHechasEnUruguay',
        icon: 'mdi-cellphone-text',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'apps uruguayas',
          'apps hechas en uruguay',
          'aplicaciones uruguayas',
          'apps de desarrolladores uruguayos',
          'software uruguayo',
          'proyectos de charruadevs',
          'luce',
          'carpincho',
          'subtitio',
          'kiosko',
        ],
      },
      {
        // Los juegos de la misma colección que las apps de arriba (23/12/2026).
        to: '/juegos-hechos-en-uruguay',
        labelKey: 'nav.juegosHechosEnUruguay',
        icon: 'mdi-gamepad-variant-outline',
        priority: 0.6,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'juegos uruguayos',
          'videojuegos uruguayos',
          'juegos hechos en uruguay',
          'juegos hechos por uruguayos',
          'estudios de videojuegos uruguay',
          'ironhide game studio',
          'kingdom rush',
          'pomelo games',
          'truco uruguayo online',
          'steam uruguay',
        ],
      },
      {
        to: '/publicar-app-uruguaya',
        labelKey: 'nav.publishApp',
        icon: 'mdi-rocket-launch-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'publicar app uruguay',
          'publicar mi app',
          'promocionar app uruguay',
          'directorio de apps uruguayas',
          'donde publicar mi app',
          'difundir mi proyecto',
          'mandar mi app',
        ],
      },
      {
        to: '/nichos-de-apps-uruguay',
        labelKey: 'nav.appNiches',
        icon: 'mdi-lightbulb-on-outline',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'nichos de apps uruguay',
          'ideas de apps uruguay',
          'que app falta en uruguay',
          'ideas para una app',
          'apps que faltan',
          'emprender con una app',
          'ideas de startup uruguay',
        ],
      },
    ],
  },
  {
    id: 'learn',
    titleKey: 'search.section.learn',
    blurbKey: 'nav.sectionBlurb.learn',
    icon: 'mdi-school-outline',
    cluster: 'more',
    entries: [
      {
        to: '/guias',
        labelKey: 'guias.nav',
        icon: 'mdi-book-open-variant',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: ['guias', 'tutorial', 'como', 'aprender', 'explicacion'],
      },
      {
        to: '/temas',
        labelKey: 'temas.nav',
        icon: 'mdi-shape-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'temas',
          'guias por tema',
          'alquiler',
          'herencia',
          'sucesion',
          'deudas',
          'credito',
          'sueldo',
          'aguinaldo',
          'jubilacion',
          'invertir',
          'finanzas personales',
          'educacion financiera',
        ],
      },
      {
        to: '/mapa-de-temas',
        labelKey: 'temas.navMapa',
        icon: 'mdi-map-search-outline',
        priority: 0.6,
        changefreq: 'monthly',
        fresh: true,
        keywords: [
          'mapa de temas',
          'temas consultados',
          'que consultan los uruguayos',
          'temas de dinero',
          'demanda',
          'tendencias',
          'analisis de temas',
          'preguntas frecuentes',
        ],
      },
      {
        to: '/glosario',
        labelKey: 'nav.glosario',
        icon: 'mdi-book-alphabet',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: ['glosario', 'diccionario', 'terminos', 'definicion', 'que significa'],
      },
      {
        to: '/preguntas-frecuentes',
        localized: true,
        labelKey: 'faq.nav',
        icon: 'mdi-frequently-asked-questions',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: ['preguntas frecuentes', 'faq', 'dudas', 'ayuda', 'consultas'],
      },
      {
        to: '/preguntas-economia-personal',
        labelKey: 'nav.faqEconomia',
        icon: 'mdi-comment-question-outline',
        priority: 0.8,
        changefreq: 'weekly',
        keywords: [
          'economia personal',
          'finanzas personales',
          'vivir solo',
          'garantia alquiler',
          'clearing',
          'prestamos',
          'tarjetas',
          'bancos',
          'irpf',
          'sueldo',
          'inflacion',
          'afap',
          'cripto',
          'ahorrar dolares',
          'invertir poca plata',
          'salir de deudas',
          'monotributo',
          'derechos consumidor',
          'reclamo consumo',
          'empresa cobranza',
          'abogado gratis',
          'consulta laboral',
          'preguntas dinero',
        ],
      },
    ],
  },
  {
    id: 'news',
    titleKey: 'search.section.news',
    blurbKey: 'nav.sectionBlurb.news',
    icon: 'mdi-newspaper-variant-outline',
    cluster: 'more',
    entries: [
      {
        to: '/actualidad',
        labelKey: 'nav.actualidad',
        icon: 'mdi-bullhorn-outline',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'actualidad',
          'noticias que te afectan',
          'aumento de tarifas',
          'que cambia en enero',
          'como me afecta',
          'ultimas noticias',
        ],
      },
      {
        to: '/blog',
        labelKey: 'nav.blog',
        icon: 'mdi-newspaper-variant-multiple',
        priority: 0.8,
        changefreq: 'daily',
        keywords: ['blog', 'analisis', 'posts', 'articulos'],
      },
      {
        to: '/noticias',
        localized: true,
        labelKey: 'noticias.nav',
        icon: 'mdi-newspaper-variant-outline',
        priority: 0.7,
        changefreq: 'hourly',
        fresh: true,
        keywords: ['noticias', 'novedades', 'prensa', 'actualidad'],
      },
      {
        to: '/economia-uruguay',
        localized: true,
        labelKey: 'economia.nav',
        icon: 'mdi-chart-box-outline',
        priority: 0.7,
        changefreq: 'hourly',
        fresh: true,
        keywords: [
          'economia',
          'economia uruguay',
          'inflacion',
          'empleo',
          'salarios',
          'banco central',
          'bcu',
          'exportaciones',
          'fiscal',
          'ipc',
        ],
      },
      {
        to: '/temas-de-dinero-reddit',
        labelKey: 'nav.redditTopics',
        icon: 'mdi-reddit',
        priority: 0.6,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'temas de dinero reddit',
          'que pregunta la gente sobre plata',
          'reddit uruguay finanzas',
          'de que habla uruguay dinero',
          'dudas de plata reddit',
          'economia personal reddit',
        ],
      },
      {
        to: '/videos-de-economia-uruguay',
        labelKey: 'nav.videosEconomia',
        icon: 'mdi-youtube',
        priority: 0.8,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'videos de economia',
          'videos economia uruguay',
          'youtube economia uruguay',
          'videos del dolar',
          'videos sobre el dolar uruguay',
          'videos de finanzas personales uruguay',
          'educacion financiera uruguay videos',
          'canales de youtube de economia uruguaya',
          'videos de inversiones uruguay',
          'analisis economico en video',
        ],
      },
      {
        to: '/videos/semana',
        labelKey: 'nav.videosSemana',
        icon: 'mdi-calendar-week',
        priority: 0.6,
        changefreq: 'weekly',
        keywords: [
          'resumen semanal de videos',
          'videos de la semana uruguay',
          'resumen de videos de economia',
        ],
      },
      {
        to: '/videos-de-tiktok-uruguay',
        labelKey: 'nav.videosTiktok',
        icon: 'mdi-cellphone-play',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'tiktok uruguay',
          'videos de tiktok de uruguay',
          'tiktokers uruguayos',
          'cuentas de tiktok uruguayas',
          'creadores de contenido uruguayos',
        ],
      },
      {
        to: '/tendencias-uruguay',
        labelKey: 'nav.tendencias',
        icon: 'mdi-trending-up',
        priority: 0.7,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'tendencias uruguay',
          'que se busca en uruguay',
          'google trends uruguay',
          'tendencias de busqueda uruguay',
          'temas del momento uruguay',
          'de que se habla en uruguay',
          'noticias economia uruguay hoy',
          'trending uruguay',
        ],
      },
      {
        to: '/sillas-escritorio-uruguay',
        localized: true,
        labelKey: 'nav.chairTiers',
        icon: 'mdi-chair-rolling',
        priority: 0.7,
        changefreq: 'weekly',
        fresh: true,
        keywords: [
          'sillas escritorio uruguay',
          'mejores sillas oficina',
          'silla ergonomica uruguay',
          'sillas charruadevs',
          'sillas reddit uruguay',
          'tier list sillas',
          'vigo silla',
        ],
      },
      {
        to: '/por-que-el-bcu-quiere-mas-pesos',
        labelKey: 'nav.desdolarizacion',
        icon: 'mdi-currency-usd-off',
        priority: 0.8,
        changefreq: 'monthly',
        keywords: [
          'desdolarizacion',
          'bimonetarismo',
          'peso uruguayo',
          'banco central',
          'bcu',
          'encajes',
          'ahorro en dolares',
          'credito en pesos',
          'impuesto inflacionario',
        ],
      },
    ],
  },
  {
    id: 'connect',
    titleKey: 'search.section.connect',
    blurbKey: 'nav.sectionBlurb.connect',
    icon: 'mdi-api',
    cluster: 'more',
    entries: [
      {
        to: '/conectar',
        localized: true,
        labelKey: 'conectar.nav',
        icon: 'mdi-connection',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: ['conectar', 'telegram', 'discord', 'bot', 'mcp', 'asistente'],
      },
      {
        // El MCP de alquileres, autos y productos: cómo conectarlo a Claude, ChatGPT o un editor, la
        // skill descargable y prompts de ejemplo. Los datos y la lista de tools viven en utils/aiSearch.ts.
        to: '/buscar-con-ia',
        labelKey: 'nav.buscarConIa',
        icon: 'mdi-robot-happy-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'buscar alquiler con ia',
          'chatgpt alquiler uruguay',
          'claude mcp uruguay',
          'mcp alquileres',
          'asistente ia autos usados',
          'inteligencia artificial buscar apartamento',
          'skill claude',
        ],
      },
      {
        // El MCP de código abierto del INE (github.com/eduair94/ine-uruguay-mcp): copia del diseño
        // del MCP del INE de España sobre las planillas del INE uruguayo. Demo en vivo de los cinco
        // pasos contra mcp.cambio-uruguay.com/mcp/ine. Datos de la página en utils/ineMcp.ts.
        to: '/mcp-ine-uruguay',
        labelKey: 'nav.mcpIneUruguay',
        icon: 'mdi-chart-box-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'mcp ine uruguay',
          'api ine uruguay',
          'estadisticas ine con ia',
          'datos del ine para chatgpt',
          'mcp estadisticas uruguay',
          'ine uruguay datos abiertos',
          'servidor mcp uruguay',
        ],
      },
      {
        // Módulo de Odoo (integrations/odoo/, probado en 16 a 19) que guarda cada día el tipo de
        // cambio con la cotización del BROU o de una casa de cambio, desde la API pública; más un
        // script XML-RPC para Odoo Online. Datos de la página en utils/odooRates.ts.
        to: '/odoo-tipo-de-cambio-uruguay',
        labelKey: 'nav.odooTipoDeCambio',
        icon: 'mdi-swap-horizontal-circle-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'odoo tipo de cambio uruguay',
          'odoo cotizacion dolar',
          'actualizar tipo de cambio odoo',
          'odoo brou',
          'modulo odoo uruguay',
          'odoo currency rate uruguay',
          'erp tipo de cambio automatico',
        ],
      },
      {
        // Chat en el navegador: un botón y el visitante entra a Puter con Google/Microsoft/Apple; la IA
        // se cobra a SU cuenta (cupo gratis mensual), nunca al sitio. Alternativa: su clave de Gemini.
        // Las tools salen del MCP (CORS).
        to: '/asistente-ia',
        labelKey: 'nav.asistenteIa',
        icon: 'mdi-chat-processing-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'asistente ia alquiler',
          'chat gemini alquileres uruguay',
          'gemini buscar apartamento',
          'ia para buscar auto usado',
          'chatbot alquileres montevideo',
          'preguntar a la ia',
          'chat con ia',
          'asistente virtual',
          'chatgpt uruguay',
        ],
      },
      {
        to: '/desarrolladores',
        localized: true,
        labelKey: 'dev.nav',
        icon: 'mdi-api',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: ['desarrolladores', 'api', 'developers', 'json', 'endpoint', 'open source'],
      },
      {
        to: '/empresas',
        labelKey: 'empresas.nav',
        icon: 'mdi-domain',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'api empresas',
          'datos cotizaciones',
          'clave api',
          'plan comercial',
          'pizarra',
          'monitoreo competencia',
          'b2b',
        ],
      },
      {
        to: '/datos-abiertos-uruguay',
        labelKey: 'openData.nav',
        icon: 'mdi-database-export-outline',
        priority: 0.7,
        changefreq: 'weekly',
        keywords: [
          'datos abiertos',
          'open data',
          'api alquileres',
          'api autos usados',
          'api precios',
          'precio alquiler por barrio',
          'mediana alquiler',
          'dataset',
          'mcp',
          'diario norte',
        ],
      },
      {
        to: '/quienes-usan-cambio-uruguay',
        labelKey: 'showcase.nav',
        icon: 'mdi-account-group-outline',
        priority: 0.5,
        changefreq: 'monthly',
        keywords: [
          'quién usa',
          'casos de uso',
          'widget cotización',
          'cotización del día en mi web',
          'iframe dólar',
          'api cotizaciones',
          'diario norte',
          'el tema de hoy',
        ],
      },
      {
        to: '/api-cotizacion-intradia',
        labelKey: 'intradayApi.nav',
        icon: 'mdi-chart-timeline-variant',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'intradia',
          'intradía',
          'api intradia',
          'cotizacion intradia',
          'variacion del dia',
          'apertura',
          'endpoint',
          'utec',
        ],
      },
      {
        to: '/api-cotizaciones-regionales',
        labelKey: 'regionalApi.nav',
        icon: 'mdi-earth',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'api regional',
          'cotizaciones regionales',
          'api dolar argentina',
          'api dolar brasil',
          'ptax api',
          'dolar blue api',
          'series historicas',
          'endpoint',
          'utec',
        ],
      },
      {
        to: '/hecho-a-pedido',
        labelKey: 'requested.nav',
        icon: 'mdi-hand-heart-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: [
          'hecho a pedido',
          'pedidos',
          'sugerencias',
          'pedir una funcionalidad',
          'roadmap',
          'que se construyo',
          'issues',
          'contribuir',
        ],
      },
      {
        to: '/web-para-tu-casa-uruguay',
        labelKey: 'nav.holidayHomeSite',
        icon: 'mdi-home-heart',
        priority: 0.7,
        changefreq: 'monthly',
        keywords: [
          'web para alquilar mi casa',
          'pagina web casa de temporada',
          'recorrido 3d casa',
          'alquilar mi casa punta del este',
          'alquilar sin comision',
        ],
      },
      {
        to: '/newsletter',
        localized: true,
        labelKey: 'newsletter.nav',
        icon: 'mdi-email-newsletter',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: ['newsletter', 'boletin', 'correo', 'suscribirse', 'email'],
      },
      {
        to: '/newsletter/archivo',
        labelKey: 'newsletterArchive.nav',
        icon: 'mdi-archive-outline',
        // Daily, and the highest-priority entry in this section: it is the hub
        // that every day's new issue hangs off, so it is the one URL a crawler
        // should be re-reading rather than the signup form beside it.
        priority: 0.7,
        changefreq: 'daily',
        keywords: [
          'archivo',
          'ediciones',
          'newsletter',
          'boletin',
          'historico',
          'dolar hoy',
          'resumen diario',
        ],
      },
    ],
  },
  {
    id: 'site',
    titleKey: 'search.section.site',
    blurbKey: 'nav.sectionBlurb.site',
    icon: 'mdi-information-outline',
    cluster: 'more',
    entries: [
      {
        to: '/acerca',
        labelKey: 'acerca.nav',
        icon: 'mdi-information-outline',
        priority: 0.6,
        changefreq: 'monthly',
        keywords: ['acerca', 'sobre', 'metodologia', 'quienes somos', 'fuentes'],
      },
      {
        to: '/publicidad',
        labelKey: 'publicidad.nav',
        icon: 'mdi-bullhorn-outline',
        priority: 0.5,
        changefreq: 'monthly',
        keywords: [
          'publicidad',
          'anunciar',
          'patrocinio',
          'media kit',
          'tarifas',
          'sponsor',
          'afiliados',
        ],
      },
      {
        to: '/contacto',
        labelKey: 'legal.contactNav',
        icon: 'mdi-email-outline',
        priority: 0.5,
        changefreq: 'monthly',
        keywords: ['contacto', 'escribir', 'soporte', 'mail'],
      },
      {
        // El registro público de mejoras y arreglos (utils/siteChangelog.ts).
        to: '/novedades',
        labelKey: 'legal.changelogNav',
        icon: 'mdi-update',
        priority: 0.5,
        changefreq: 'weekly',
        keywords: [
          'novedades',
          'changelog',
          'actualizaciones',
          'mejoras',
          'arreglos',
          'cambios del sitio',
          'que hay de nuevo',
        ],
      },
      {
        // Los cuatro sitios de la familia (utils/siteFamily.ts).
        to: '/proyectos',
        labelKey: 'legal.familyNav',
        icon: 'mdi-weather-sunset-up',
        priority: 0.5,
        changefreq: 'monthly',
        keywords: [
          'uruguay a la vista',
          'proyectos',
          'con la tuya',
          'trama',
          'salud mental',
          'antojo',
          'antojate',
        ],
      },
      {
        to: '/mapa-del-sitio',
        labelKey: 'nav.sitemap',
        icon: 'mdi-sitemap-outline',
        priority: 0.5,
        changefreq: 'weekly',
        keywords: ['mapa del sitio', 'sitemap', 'todas las paginas', 'indice'],
      },
      {
        // Las páginas de cada tema por atención (`utils/sitePages.ts`); cada tema tiene la suya en
        // /paginas/<tema> (ruta dinámica, la lista el sitemap).
        to: '/paginas',
        labelKey: 'nav.sitePages',
        icon: 'mdi-view-grid-outline',
        priority: 0.5,
        changefreq: 'daily',
        keywords: [
          'paginas',
          'todas las paginas',
          'por tema',
          'temas',
          'mas visitadas',
          'secciones',
        ],
      },
      {
        to: '/estadisticas-del-sitio',
        labelKey: 'siteStats.nav',
        icon: 'mdi-chart-timeline-variant',
        priority: 0.4,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'estadisticas',
          'analiticas del sitio',
          'trafico',
          'visitas',
          'usuarios',
          'google analytics',
          'audiencia',
          'transparencia',
        ],
      },
      {
        // El ranking de páginas en público: la versión sin nada privado del que usa el dueño
        // (classes/site-analytics/publicTopPages.ts).
        to: '/paginas-mas-visitadas',
        labelKey: 'nav.paginasMasVisitadas',
        icon: 'mdi-podium',
        priority: 0.5,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'paginas mas visitadas',
          'lo mas visto',
          'lo mas consultado',
          'ranking de paginas',
          'paginas populares',
          'que se consulta mas',
          'recomendadas por chatgpt',
        ],
      },
      {
        // De dónde viene la gente: buscadores, IA, redes y los sitios que enlazan
        // (classes/site-analytics/trafficSources.ts).
        to: '/origen-del-trafico',
        labelKey: 'nav.origenDelTrafico',
        icon: 'mdi-source-branch',
        priority: 0.4,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'origen del trafico',
          'de donde vienen las visitas',
          'fuentes de trafico',
          'backlinks',
          'enlaces entrantes',
          'sitios que enlazan',
          'referidos',
          'trafico desde chatgpt',
        ],
      },
      {
        to: '/estadisticas-reddit',
        labelKey: 'redditStats.nav',
        icon: 'mdi-reddit',
        priority: 0.4,
        changefreq: 'daily',
        fresh: true,
        keywords: [
          'reddit',
          'bot',
          'dudas resueltas',
          'preguntas contestadas',
          'transparencia',
          'estadisticas del bot',
          'r/uruguay',
        ],
      },
      {
        to: '/privacidad',
        labelKey: 'legal.privacyNav',
        icon: 'mdi-shield-lock-outline',
        priority: 0.4,
        changefreq: 'yearly',
        keywords: ['privacidad', 'cookies', 'datos personales'],
      },
      {
        to: '/terminos',
        labelKey: 'legal.termsNav',
        icon: 'mdi-file-document-outline',
        priority: 0.4,
        changefreq: 'yearly',
        keywords: ['terminos', 'condiciones', 'legal'],
      },
      {
        href: 'https://ko-fi.com/cambio_uruguay',
        labelKey: 'donar',
        icon: 'mdi-heart',
        keywords: ['donar', 'apoyar', 'kofi'],
      },
      {
        href: 'https://twitter.com/cambio_uruguay',
        labelKey: 'nav.twitter',
        icon: 'mdi-twitter',
        keywords: ['twitter', 'x'],
      },
      {
        href: 'https://www.linkedin.com/in/eduardo-airaudo/',
        labelKey: 'nav.linkedin',
        icon: 'mdi-account-circle',
        keywords: ['autor', 'linkedin', 'eduardo'],
      },
    ],
  },
])

/**
 * Routes that exist as pages but must never appear in navigation, search or the
 * XML sitemap: the PWA offline fallback, the embeddable widget and the
 * auth-gated account area.
 */
export const EXCLUDED_ROUTES: readonly string[] = Object.freeze([
  '/offline',
  // La lista del lector para equipar la casa: vive en su navegador, noindex, sin nada que indexar.
  '/equipar-casa-uruguay/mi-lista',
  '/widget',
  '/cuenta',
  // The ad-free donation: account plumbing, noindex, reached from the account menu and the
  // donation card, never from the navigation.
  '/cuenta/sin-publicidad',
  // Where an application asks for access to the account (utils/oauth.ts).
  '/cuenta/autorizar',
  // The owner's Search Console dashboard: not content, not for readers, and its whole point is that
  // the queries it renders never become a public page.
  '/estadisticas-de-busqueda',
  // El ranking privado de páginas por visita (GA4): la lista de trabajo del sitio, no contenido.
  '/estadisticas-por-pagina',
  // El tablero privado de uso (Cloudflare, GA4, indexación, opiniones): tráfico por página, no contenido.
  '/estadisticas-de-uso',
  // La encuesta de quienes usan los alquileres: se llega desde los correos y desde la pregunta al
  // final de los resultados, no es contenido para buscadores. Y su panel privado de lectura.
  '/opinion-alquileres',
  '/opiniones-alquileres',
  // La opinión detallada del sitio (con capturas): se llega por un enlace que se comparte con
  // quien dejó un comentario, noindex; no es contenido.
  '/opinion-detallada',
  // The form of the «Botón de arrepentimiento» (Ley 17.250 art. 16): the site bar links it on every
  // page, and it is noindex so nobody sends us the request of another shop.
  '/boton-de-arrepentimiento',
  // Los hilos de Reddit para contestar: pública y para compartir por enlace, pero `noindex`. Es
  // casi entera texto de Reddit citado, y eso no tiene lugar en el menú ni en el sitemap.
  '/oportunidades-reddit',
  // El panel privado de contactos comerciales (requireAdmin, noindex): no es contenido.
  '/contactos-comerciales',
  // Las mesas de leads: se comparten por enlace y se indexan, pero no son contenido del menú.
  '/contactos-inmobiliarios-uruguay',
  '/contactos-autos-uruguay',
  '/contactos-productos-uruguay',
  // "¿Tengo descuento acá?": una herramienta cuya respuesta depende de dónde está parado quien la
  // abre. No hay nada que indexar; se llega desde el mapa.
  '/descuentos-con-tarjeta-uruguay/cerca-de-mi',
  // El ranking de autores de r/CharruaDevs: una lista de personas con nombre. Existe, se llega
  // desde /mercado-it-uruguay y no se indexa — buscar un nombre propio no tiene por que traer a
  // alguien a "los mas negativos del sub".
  '/ranking-usuarios-charruadevs',
  // El comparador de monopatines: cada combinación de modelos la elige el lector (noindex). Se
  // llega desde la tabla de modelos y desde cada página de modelo, no desde el menú.
  '/monopatines-electricos-uruguay/comparar',
  // Lo mismo para bicicletas eléctricas (4/11/2026).
  '/bicicletas-electricas-uruguay/comparar',
  // Y el de avisos de autos: hasta tres avisos que elige el lector (14/11/2026). El hub indexable
  // para "comparar autos usados" es /comparar-autos-usados-uruguay (modelos); se llega desde el
  // directorio, las tarjetas y cada ficha.
  '/autos-usados-uruguay/comparar',
  // El de avisos de motos, igual (23/11/2026).
  '/motos-usadas-uruguay/comparar',
  // Lo más visto de los directorios con pocas visitas: se lee y se enlaza, pero no se indexa.
  ...MOST_VIEWED_PAGES.filter(page => !page.indexed).map(page => page.path),
])

/**
 * Indexable pages that belong in the XML sitemap but not in any menu. The search landing is
 * reached through the magnifier; incident-specific campaign/case pages are reached from their
 * related guide or a direct link.
 */
export const UNLISTED_ROUTES: ReadonlyArray<{ to: string; priority: number; changefreq: string }> =
  Object.freeze([
    { to: '/buscar', priority: 0.5, changefreq: 'monthly' },
    { to: '/reclamo-sodimac-compra-cancelada', priority: 0.7, changefreq: 'weekly' },
    // El índice de las guías «Cómo sacar la tarjeta X»: lo alcanzan las fichas de cada tarjeta.
    { to: '/como-sacar-tarjeta', priority: 0.6, changefreq: 'monthly' },
    // Sólo en español, así que no van al menú: las enlaza /venta-viviendas-uruguay
    // (docs/app/PAGINAS_DE_BUSQUEDA.md).
    { to: '/casas-en-venta', priority: 0.8, changefreq: 'daily' },
    { to: '/apartamentos-en-venta', priority: 0.8, changefreq: 'daily' },
    // Lo mismo con los terrenos: las enlaza /terrenos-en-venta-uruguay.
    { to: '/chacras-en-venta', priority: 0.8, changefreq: 'daily' },
    { to: '/campos-en-venta', priority: 0.8, changefreq: 'daily' },
    // Lo que ya no se ofrece de cada directorio: las enlazan su directorio y /avisos-vendidos-uruguay.
    ...CLOSED_PAGES.map(({ path }) => ({ to: path, priority: 0.6, changefreq: 'daily' })),
    // Lo más visto de cada directorio: su directorio y /lo-mas-visto-uruguay.
    ...MOST_VIEWED_PAGES.filter(page => page.indexed).map(({ path }) => ({
      to: path,
      priority: 0.6,
      changefreq: 'daily',
    })),
  ])

/**
 * Directory keys of dynamic (bracketed) page files, mapped to the hub whose
 * section they inherit. The coverage test asserts this set matches the
 * filesystem exactly, so a new dynamic route cannot be silently orphaned.
 */
export const DYNAMIC_ROUTE_KEYS: Readonly<Record<string, string>> = Object.freeze({
  // Saved public selections are deliberately excluded from the sitemap in nuxt.config.ts.
  's/[id]': 'consumer',
  // The price report of one advert (noindex), from the panel of owners and agencies.
  'panel-inmobiliario/informe/[id]': 'housing',
  'alquileres/[key]': 'housing',
  'alquiler/[departamento]/[barrio]': 'housing',
  // Los directorios con un filtro puesto (docs/app/PAGINAS_DE_BUSQUEDA.md).
  'alquileres-uruguay/[busqueda]': 'housing',
  'casas-en-venta/[zona]': 'housing',
  'apartamentos-en-venta/[zona]': 'housing',
  'terrenos-en-venta/[zona]': 'housing',
  'computadoras-usadas-uruguay/[busqueda]': 'consumer',
  'laptops-usadas-uruguay/[busqueda]': 'consumer',
  'cortadoras-de-cesped-uruguay/[busqueda]': 'consumer',
  'cuatriciclos-uruguay/[busqueda]': 'cars',
  'consolas-uruguay/[busqueda]': 'consumer',
  'tablets-uruguay/[busqueda]': 'consumer',
  'monitores-uruguay/[busqueda]': 'consumer',
  'smartwatches-uruguay/[busqueda]': 'consumer',
  'lectores-de-libros-uruguay/[busqueda]': 'consumer',
  'celulares-uruguay/celulares-[busqueda]': 'consumer',
  'autos-usados-uruguay/en-[departamento]': 'cars',
  'autos-usados-uruguay/hasta-[monto]-dolares': 'cars',
  'precio/[slug]': 'consumer',
  'supermercado/[slug]': 'consumer',
  'venta-viviendas-uruguay/[key]': 'housing',
  'terrenos-en-venta-uruguay/[key]': 'housing',
  'autos-usados-uruguay/[key]': 'cars',
  'motos-usadas-uruguay/[key]': 'cars',
  'motos-usadas-uruguay/motos-[busqueda]': 'cars',
  'motos-usadas-uruguay/aviso/[key]': 'cars',
  // La ficha de cada aviso de computadora o pieza usada (noindex, vence en días). Misma sección que
  // su directorio.
  'computadoras-usadas-uruguay/aviso/[slug]': 'consumer',
  // Los modelos de una pieza de PC y la página de cada uno.
  'componentes-pc-uruguay/[pieza]/index': 'consumer',
  'componentes-pc-uruguay/[pieza]/[modelo]': 'consumer',
  'autos-usados-uruguay/marcas/[marca]': 'cars',
  'autos-usados-uruguay/precios/[slug]': 'cars',
  'autos-usados-uruguay/preguntas/[slug]': 'cars',
  'repuestos-de-autos-uruguay/[marca]': 'cars',
  'services-oficiales-de-autos-uruguay/[marca]': 'cars',
  'inmobiliarias-uruguay/[key]': 'housing',
  // Un departamento, una ciudad o un barrio con búsquedas propias (RESIDENCIAL_ZONES).
  'residenciales-para-adultos-mayores-uruguay/[zona]': 'claims',
  'residenciales-para-adultos-mayores-uruguay/residencial/[slug]': 'claims',
  // Un rubro, el rubro en una zona y un negocio: misma sección que la portada.
  'negocios-uruguay/[rubro]/index': 'claims',
  'negocios-uruguay/[rubro]/[zona]': 'claims',
  'negocios-uruguay/[rubro]/local/[slug]': 'claims',
  'blog/[slug]': 'news',
  // Una nota por noticia, guardada como dato y publicada por API (docs/app/ACTUALIDAD.md).
  'actualidad/[slug]': 'news',
  'casa/[origin]/index': 'houses',
  'casa/[origin]/[intent]': 'houses',
  'comparativas/[familia]/index': 'banking',
  'comparativas/[familia]/[par]': 'banking',
  // Una ficha por courier, por programa de tarjeta de crédito y por tarjeta de débito. Los slugs
  // viven en utils/entityPageSlugs.ts, el mismo mapa que leen el sitemap y la guarda de cada ruta.
  'couriers-uruguay/[courier]': 'imports',
  'tarjetas-de-credito-uruguay/[programa]': 'banking',
  'tarjetas-de-debito-uruguay/[tarjeta]': 'banking',
  // Una ficha por garantía de alquiler (Porto, ANDA, Contaduría…), con el mismo mapa de slugs.
  'mejores-garantias-de-alquiler-uruguay/[garantia]': 'housing',
  // «Cómo sacar la tarjeta X»: una guía por ficha, en el mismo slug (utils/entityPageSlugs.ts).
  'como-sacar-tarjeta/[tarjeta]': 'banking',
  // Una página por app de dinero: el mapa puro es utils/moneyAppPageSlugs.ts; cuelga del directorio.
  'apps-economia-uruguay/[app]': 'tools',
  'casas-de-cambio/[tipo]': 'houses',
  // Una página por institución del tarifario IAMC del MSP (/mutualista/casmu, /mutualista/comepa…).
  // Los slugs son los del propio archivo (utils/mutualistaPages.ts), el mismo mapa puro que leen el
  // sitemap y la guarda de la ruta; misma sección que su hub, /tickets-mutualistas-uruguay.
  'mutualista/[institucion]': 'claims',
  // Una ficha por departamento de la contribución inmobiliaria (/contribucion-inmobiliaria-uruguay/
  // montevideo, /canelones). Catálogo puro en utils/propertyTaxDepartments.ts, el mismo que leen el
  // sitemap y la guarda de la ruta; misma sección que la página nacional.
  'contribucion-inmobiliaria-uruguay/[departamento]': 'housing',
  'convertir/[slug]': 'tools',
  // Una página por categoría de /equipar-casa-uruguay (heladera, colchón, aire acondicionado…). Los
  // slugs son el espejo del registro en utils/equiparCategoryPages.ts; misma sección que el hub.
  'equipar-casa-uruguay/[categoria]': 'consumer',
  // Una página de avisos por categoría (/equipar-casa-uruguay/productos/heladera…): mismos slugs
  // que la de precios, misma sección.
  'equipar-casa-uruguay/productos/[categoria]/index': 'consumer',
  // Un producto y su marca (/equipar-casa-uruguay/productos/lavarropas/james): documentos de la base
  // (docs/app/PAGINAS_DE_DATOS.md), misma sección.
  'equipar-casa-uruguay/productos/[categoria]/[marca]': 'consumer',
  // Una ficha por tienda de /tiendas-online-uruguay. Los slugs son el registro curado de
  // utils/storeDirectory.ts; misma sección que el hub.
  'tiendas-online-uruguay/[tienda]': 'consumer',
  // /emprendimientos-de-instagram-uruguay: una página por rubro de la taxonomía
  // (utils/emprendimientos.ts) y una ficha por cuenta publicada (noindex). Misma sección que el hub.
  // Una ficha por proyecto de /apps-hechas-en-uruguay (1/12/2026, colección `hechasenuyapps`);
  // misma sección que el hub.
  'apps-hechas-en-uruguay/[slug]': 'tools',
  // Una página por proyecto detenido (colección `incubatedprojects`); misma sección que la lista.
  'ideas-de-negocio-para-retomar-uruguay/[slug]': 'invest',
  'emprendimientos-de-instagram-uruguay/[rubro]': 'consumer',
  'emprendimientos-de-instagram-uruguay/cuenta/[handle]': 'consumer',
  // Una página por modelo de celular (marca+familia+almacenamiento) de /celulares-uruguay. El slug
  // es la propia `key` del modelo (classes/phones/identify.ts) y GET /api/phones/<slug> es la
  // misma fuente que decide si existe.
  'celulares-uruguay/[modelo]': 'consumer',
  // Una página por modelo de monopatín (4/11/2026): cuelga del hub de monopatines eléctricos.
  'monopatines-electricos-uruguay/[modelo]': 'cars',
  // Una página por modelo de bicicleta eléctrica (4/11/2026): mismo catálogo, otro hub.
  'bicicletas-electricas-uruguay/[modelo]': 'cars',
  // Las páginas individuales de descuentos: una por emisor y una por rubro, ambas alimentadas por
  // el mismo catálogo de Bankos que el mapa de /descuentos-con-tarjeta-uruguay.
  'descuentos-con-tarjeta-uruguay/[banco]': 'banking',
  'descuentos-con-tarjeta-uruguay/rubro/[rubro]': 'banking',
  // Una página por MARCA, para las 304 marcas que contestan "dónde" (>= 4 locales) o "con cuál
  // conviene" (>= 2 emisores). El corte vive en utils/bankosBrandPage.ts, compartido con el
  // sitemap y con la ruta de la API.
  'descuentos-con-tarjeta-uruguay/marca/[marca]': 'banking',
  // Una página por LOCAL (~4.900): dirección aproximada, cómo llegar y otros descuentos cerca.
  // `noindex, follow` y fuera del sitemap salvo que tenga contenido propio: marca con ficha
  // aceptada y dirección (`locationPageIndexable`, utils/bankosSeo.ts, compartida con el sitemap).
  'descuentos-con-tarjeta-uruguay/local/[local]': 'banking',
  'cotizacion/[moneda]': 'tools',
  'dolar/[departamento]': 'market',
  'frontera/[ruta]': 'houses',
  'glosario/[termino]': 'learn',
  'guias/[slug]': 'learn',
  'importar/[categoria]': 'imports',
  'historico/[origin]/index': 'market',
  'historico/[origin]/[currency]/[[type]]': 'market',
  'indicadores/[indicador]': 'tools',
  'newsletter/[fecha]': 'news',
  'sucursal/[slug]': 'houses',
  'sucursales/[origin]/[[location]]': 'houses',
  'sillas-escritorio-uruguay/[slug]': 'news',
  'temas/[slug]': 'learn',
  // Las páginas de cada tema del menú, por atención (`utils/sitePages.ts`).
  'paginas/[tema]': 'site',
  // El informe mensual congelado del termómetro del mercado; misma sección que su portada.
  'termometro-del-mercado-uruguay/[mes]': 'consumer',
  'videos-de-economia-uruguay/[tema]': 'news',
  'videos/[slug]': 'news',
  'videos/semana/[slug]': 'news',
})

/** Curated suggestions shown in the palette's empty state. */
export const POPULAR: readonly string[] = Object.freeze([
  '/dolar-hoy',
  '/historico',
  '/cotizacion/dolar',
  '/herramientas/conversor-de-monedas',
  '/comparar',
  '/analiticas',
])

/** Every internal `to` in the navigation model, in section order. */
export function navRoutes(): string[] {
  return NAV_SECTIONS.flatMap(s => s.entries.filter(e => e.to).map(e => e.to as string))
}

/** Resolve an entry's visible label. Every entry carries an i18n key — no raw literals. */
export function navLabel(entry: NavEntry, t: (key: string) => string): string {
  return t(entry.labelKey)
}

// ---------------------------------------------------------------------------
// Search: document shape + the scorer
// ---------------------------------------------------------------------------

/**
 * One searchable thing. The `_`-prefixed fields are folded (accent-stripped,
 * lowercased) haystacks precomputed once at index-build time so scoring a
 * keystroke is a linear scan of plain string comparisons.
 */
export interface SearchDoc {
  /** Stable unique key, e.g. `page:/historico`, `tool:calculadora-iva`, `casa:brou`. */
  id: string
  type: SearchType
  /** Owning {@link NavSection} id; groups the results. */
  section: string
  title: string
  description: string
  icon: string
  /** Internal route, pre-`localePath()`. Absent for external links and actions. */
  to?: string
  /** External URL. */
  href?: string
  /** Quick action to run instead of navigating. */
  action?: SearchAction
  keywords: readonly string[]
  /** Folded last path segment. */
  _slug: string
  /** The same with its words written as one: `minipc`. */
  _compact: string
  /** The words of the title, folded and padded with spaces (see {@link paddedWords}). */
  _title: string
  /** The words of `title + description + keywords`, the same way. */
  _hay: string
  /** The keywords, one space between words, and the ones of several words also written as one. */
  _keys: ReadonlySet<string>
}

/** A scored hit. `suggestion` marks a "did you mean" fallback row. */
export interface SearchResult {
  doc: SearchDoc
  score: number
  suggestion?: boolean
}

/** Strip diacritics and lowercase, so `Histórico` and `historico` match. */
export function fold(s: string): string {
  // Latin letters without the Unicode tables: an index of a thousand entries is folded on a phone.
  if (/^[\u0020-\u024F\u2000-\u206F]*$/.test(s))
    return s
      .normalize('NFD')
      .replace(/[\u0300-\u036F^`¨¯´·¸]/g, '')
      .toLowerCase()
      .trim()
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** Fold, then split on whitespace. `'  100  USD '` -> `['100', 'usd']`. */
export function tokenize(q: string): string[] {
  return fold(q).split(/\s+/).filter(Boolean)
}

/** What separates words: "mini-pc", "HR-V" and "(BROU)" are read like people type them. */
const WORD_BREAK = /[^\p{L}\p{M}\p{N}$%]+/u
function wordsOf(text: string): string[] {
  const folded = fold(text)
  // Same words, again without the tables: what is not ASCII here is a dash or a quotation mark.
  const breaks = /^[\u0020-\u00A9\u00AB-\u00B1\u00BB\u00BF\u2000-\u206F]*$/.test(folded)
    ? /[^a-z0-9$%]+/
    : WORD_BREAK
  return folded.split(breaks).filter(Boolean)
}

/** Scripts written without spaces between words are matched anywhere, not at a word start. */
const SPACED_SCRIPT = /^[\u0021-\u052F\u0590-\u06FF]+$/

/** Each pair of neighbours written as one, so "minipc" finds "Mini PC". */
function joinedPairs(words: readonly string[]): string[] {
  const pairs: string[] = []
  for (let i = 1; i < words.length; i++) {
    const [first, next] = [words[i - 1]!, words[i]!]
    if (first.length > 1 && next.length > 1 && !FILLER.has(first)) pairs.push(first + next)
  }
  return pairs
}

/** Words between spaces (` mini pc usadas `): "a word starts with" is one substring search. */
const paddedWords = (words: readonly string[]): string => ` ${words.join(' ')} `

/** What to look for in {@link paddedWords} to know that a word starts with `token`. */
const wordStart = (token: string): string => (SPACED_SCRIPT.test(token) ? ` ${token}` : token)

/** True when every part of a slug (`brou`, `alter_cambio`) is one of the query's words. */
function namesSlug(slug: string, tokens: readonly string[]): boolean {
  const parts = slug.split(/[_-]+/).filter(Boolean)
  return parts.length > 0 && parts.every(part => tokens.includes(part))
}

/** Words that say nothing about the topic: "aumento de jubilaciones" is about two words. */
const FILLER = new Set(
  'a al con cual cuando cuanto de del e el en es hay la las lo los me mi o para por que se si su un una uruguay y'.split(
    ' '
  )
)
const YEAR = /^20\d\d$/

/**
 * The words a page has to answer. Years and filler leave the test (few pages write the year, and
 * "salario mínimo 2027" went to whatever page had one loose keyword), unless nothing else is left.
 */
function topicWords(tokens: readonly string[]): readonly string[] {
  const words = tokens.filter(t => !FILLER.has(t) && !YEAR.test(t))
  return words.length ? words : tokens
}

/** "tarifas" also finds "tarifa", "jubilaciones" also finds "jubilación". */
export function singular(token: string): string {
  if (token.length >= 7 && token.endsWith('es')) return token.slice(0, -2)
  return token.length >= 5 && token.endsWith('s') ? token.slice(0, -1) : token
}

/**
 * Levenshtein distance where two swapped letters are one mistake ("iphoen"), bounded: returns
 * `max + 1` as soon as every cell in a row exceeds `max`, so a hopeless comparison costs
 * O(max * len) not O(n * m).
 */
export function levenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > max) return max + 1
  let beforePrev: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const curr = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(
        (curr[j - 1] as number) + 1,
        (prev[j] as number) + 1,
        (prev[j - 1] as number) + cost
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, (beforePrev[j - 2] as number) + 1)
      curr[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    beforePrev = prev
    prev = curr
  }
  return prev[b.length] as number
}

/**
 * Relevance bonus per result type. Applied only AFTER a doc has cleared the
 * textual/alias gate, so a boost can never rescue a doc nothing matched.
 */
const TYPE_BOOST: Readonly<Record<SearchType, number>> = Object.freeze({
  action: 15,
  page: 12,
  tool: 10,
  currency: 9,
  convert: 8,
  indicator: 7,
  guide: 6,
  glossary: 5,
  casa: 4,
  listing: 3,
})

/** Deterministic tie-break order (same ranking as the boost). */
const TYPE_ORDER: Readonly<Record<SearchType, number>> = Object.freeze({
  action: 0,
  page: 1,
  tool: 2,
  currency: 3,
  convert: 4,
  indicator: 5,
  guide: 6,
  glossary: 7,
  casa: 8,
  listing: 9,
})

/** The letters of a word as bits: two words `n` edits apart differ in `2n` of them at most. */
function letterBits(word: string): number {
  let bits = 0
  for (let i = 0; i < word.length; i++) bits |= 1 << (word.charCodeAt(i) & 31)
  return bits
}
function bitCount(bits: number): number {
  let count = 0
  for (let rest = bits; rest; rest &= rest - 1) count++
  return count
}

/**
 * Runs only when the tiered pass finds nothing: a bounded typo rescue (at most two edits against
 * a title word, one in a short word). With one token, that token is rescued as before. With more than one, every token
 * of 4+ characters has to land in the document, in its text or as a near-miss of a title word
 * (shorter ones count only when present): rescuing only the
 * longest token and ignoring the rest let one word propose anything ("subaru impreza" -> impreza
 * ~ empresa -> "Qué empresa abrir"), while the typo in "canadiense dolr" is the short word.
 */
function didYouMean(tokens: string[], docs: readonly SearchDoc[]): SearchResult[] {
  const q = tokens.reduce((longest, t) => (t.length > longest.length ? t : longest), '')
  if (q.length < 4) return []
  const multi = tokens.length > 1
  const starts = tokens.map(wordStart)
  // Titles share most of their words: each one is measured once per token.
  const measured = tokens.map(() => new Map<string, number>())
  const letters = tokens.map(letterBits)
  const out: SearchResult[] = []
  for (const doc of docs) {
    const words = doc._title.trim().split(' ')
    let worst = 0
    for (const [i, token] of tokens.entries()) {
      let best = 3
      if (multi && doc._hay.includes(starts[i]!)) best = 0
      // A short word absent from the document ("hoy", "en", "uy") neither vetoes nor scores:
      // "cotizacon hoy" is still the cotización typo.
      else if (multi && token.length < 4) continue
      // A model number is not misspelt: "3060" is not "300".
      else if (/\d/.test(token)) best = 3
      // Two edits in five letters is another word: "ryzen" is not a typo of "yen".
      else if (token.length >= 4) {
        const max = token.length > 5 ? 2 : 1
        for (const word of words) {
          let d = measured[i]!.get(word)
          if (d === undefined) {
            // Most words are ruled out by their letters, long before the distance is worked out.
            const far = bitCount(letters[i]! ^ letterBits(word)) > 2 * max
            measured[i]!.set(word, (d = far ? max + 1 : levenshtein(token, word, max)))
          }
          if (d <= max && d < best) best = d
        }
      }
      if (best > worst) worst = best
      if (worst > 2) break
    }
    if (worst <= 2) out.push({ doc, score: 2 - worst, suggestion: true })
  }
  return out
    .sort((a, b) => b.score - a.score || TYPE_ORDER[a.doc.type] - TYPE_ORDER[b.doc.type])
    .slice(0, 5)
}

/**
 * Score `query` against `docs` and return the hits, best first.
 *
 * Tiers are mutually exclusive and descend by specificity: an exact slug match
 * beats an exact title, which beats a title prefix, and so on. A keyword/alias
 * hit adds a flat bonus on top (this is what lets `usd` find the dollar page
 * and `tema` find the theme action). In a longer query the alias bonus is paid in proportion to the
 * words the doc covers: one loose keyword out of three used to beat the page about all three
 * ("tarifas ute 2027" opened the site's advertising rates). Docs with no textual and no alias signal
 * are dropped before the type boost is applied, so the boost re-ranks matches
 * rather than inventing them.
 *
 * When nothing matches at all, fall back to a bounded single-typo pass, unless `guess` is off.
 */
export function scoreDocs(query: string, docs: readonly SearchDoc[], guess = true): SearchResult[] {
  const tokens = wordsOf(query)
  if (!tokens.length) return []
  const raw = tokens.join(' ')
  const slug = fold(query)
  const dashed = tokens.join('-')
  // "minipc" is `mini-pc`; under five letters two words written as one are usually another word.
  const compact = tokens.join('').length >= 5 ? tokens.join('') : null
  const words = topicWords(tokens)
  const stems = words.map(token => wordStart(singular(token)))
  const years = tokens.filter(t => YEAR.test(t))
  // "ur" and "usd" are complete names: they are not the start of "Uruguay" or "USDT".
  const isAlias = raw.length <= 3 && docs.some(doc => doc._keys.has(raw))
  // What to look for, once per search: the loop below runs over thousands of documents.
  const phrase = isAlias ? ` ${raw} ` : wordStart(raw)
  const starts = words.map(wordStart)
  const titleStarts = isAlias ? words.map(word => ` ${word} `) : starts
  const everyToken = tokens.map(wordStart)
  // "bpc 2027" is still the BPC page.
  const bare = years.length ? words.join('-') : dashed
  const hits: Array<SearchResult & { titleLength: number }> = []

  for (const doc of docs) {
    let score = 0
    // The address of a listing is one word of what it is ("samsung" of the used laptops), so it
    // is read by its title.
    const named = doc.type !== 'listing'
    if (named && (doc._slug === slug || doc._slug === dashed || doc._compact === compact))
      score = 100
    else if (doc._title === ` ${raw} `) score = 92
    else if (named && doc._slug === bare) score = 90
    else if (doc._title.startsWith(` ${raw}`) && doc._title.includes(phrase)) score = 74
    else if (titleStarts.every(t => doc._title.includes(t))) score = 56
    // "dólar brou": the query names a casa (by its code) and every other word is about its page.
    // The casa's title ("BROU (Banco República)") rarely matches what people type, and without
    // this the pages that only mention it ranked above the one about it.
    else if (
      doc.type === 'casa' &&
      namesSlug(doc._slug, tokens) &&
      everyToken.every(t => doc._hay.includes(t))
    )
      score = 56
    else if (!isAlias && doc._title.includes(phrase)) score = 40
    else if (stems.every(t => doc._title.includes(t))) score = 38
    else if (starts.every(t => doc._hay.includes(t))) score = 26
    else if (stems.every(t => doc._hay.includes(t))) score = 22

    const inTitle = score >= 38

    if (tokens.length > 1 && doc._keys.has(raw)) score += 12
    if (words.some(t => doc._keys.has(t)))
      score += Math.round((30 * stems.filter(t => doc._hay.includes(t)).length) / stems.length)
    if (score === 0) continue
    if (years.some(y => doc._hay.includes(` ${y}`))) score += 3

    hits.push({
      doc,
      score: score + TYPE_BOOST[doc.type],
      titleLength: inTitle ? doc._title.length : Number.MAX_SAFE_INTEGER,
    })
  }

  if (!hits.length) return guess ? didYouMean(tokens, docs) : []

  return hits
    .sort(
      (a, b) =>
        b.score - a.score ||
        TYPE_ORDER[a.doc.type] - TYPE_ORDER[b.doc.type] ||
        // Of two titles with the word, the shorter is more about it: "Motos usadas" before "¿Auto,
        // moto u ómnibus?". Without the word a short title says nothing ("Temas").
        a.titleLength - b.titleLength ||
        a.doc._title.localeCompare(b.doc._title)
    )
    .map(({ doc, score }) => ({ doc, score }))
}

/**
 * Two scored lists over different documents as one, best first. A page in both keeps its row of
 * `first`. Guesses ("did you mean") count only when neither list has a real match.
 */
export function mergeResults(
  first: readonly SearchResult[],
  second: readonly SearchResult[]
): SearchResult[] {
  const seen = new Set(first.map(r => r.doc.to).filter(Boolean))
  const all = [...first, ...second.filter(r => !r.doc.to || !seen.has(r.doc.to))]
  const matches = all.filter(r => !r.suggestion)
  return (matches.length ? matches : all).sort(
    (a, b) => b.score - a.score || TYPE_ORDER[a.doc.type] - TYPE_ORDER[b.doc.type]
  )
}

/** A rendered result row. `idx` is its position in top-to-bottom reading order. */
export interface ResultRow {
  doc: SearchDoc
  idx: number
}

/** A section heading with its rows, ready to render. */
export interface ResultGroup {
  id: string
  items: ResultRow[]
}

/**
 * Flatten scored results into rows, strictly best-first.
 *
 * The palette uses this rather than {@link buildResultGroups}: grouping reorders
 * rows to keep sections contiguous, so searching "dolar" would push the
 * high-scoring "Dólar hoy" page below the exotic "Dólar Australiano" quote
 * merely because another currency headed its section. In a keyboard-driven
 * palette the first row must be the best match. Each row's type chip supplies
 * the context the section heading would have.
 */
export function flattenResults(
  results: readonly SearchResult[],
  limit: number
): { rows: ResultRow[]; docs: SearchDoc[] } {
  const docs = results.slice(0, limit).map(r => r.doc)
  return { rows: docs.map((doc, idx) => ({ doc, idx })), docs }
}

/**
 * Lay scored results out as sections for the `/buscar` page: bucket them by
 * section, order the sections by their best hit, and number the rows in reading
 * order.
 *
 * Ordering sections by score (rather than by the fixed `NAV_SECTIONS` order)
 * matters: searching "prestamo" scores `/prestamos-uruguay` highest, but its
 * section sorts last, so a fixed order would bury the best match under two
 * weaker ones.
 *
 * `docs` is the same rows flattened, so `docs[idx]` is always row `idx`.
 */
export function buildResultGroups(
  results: readonly SearchResult[],
  limit: number
): { groups: ResultGroup[]; docs: SearchDoc[] } {
  const sectionOrder = new Map(NAV_SECTIONS.map((s, i) => [s.id, i]))
  const byId = new Map<string, SearchResult[]>()
  for (const result of results.slice(0, limit)) {
    const list = byId.get(result.doc.section)
    if (list) list.push(result)
    else byId.set(result.doc.section, [result])
  }

  // `results` arrives score-sorted, so each bucket's first item is its best.
  const ordered = [...byId.entries()].sort(
    ([aId, a], [bId, b]) =>
      (b[0] as SearchResult).score - (a[0] as SearchResult).score ||
      (sectionOrder.get(aId) ?? 0) - (sectionOrder.get(bId) ?? 0)
  )

  const docs: SearchDoc[] = []
  const groups = ordered.map(([id, items]) => ({
    id,
    items: items.map(result => {
      docs.push(result.doc)
      return { doc: result.doc, idx: docs.length - 1 }
    }),
  }))

  return { groups, docs }
}

/** Build a {@link SearchDoc}, precomputing the folded haystacks. */
export function makeDoc(
  doc: Omit<SearchDoc, '_slug' | '_compact' | '_title' | '_hay' | '_keys'>
): SearchDoc {
  const path = doc.to ?? ''
  const lastSegment = path.slice(path.lastIndexOf('/') + 1)
  const slug = fold(lastSegment)
  const keywords = doc.keywords.map(fold)
  const title = wordsOf(doc.title)
  const phrases = keywords.map(wordsOf)
  const titlePairs = joinedPairs(title)
  const keys = new Set<string>()
  for (const phrase of phrases) {
    keys.add(phrase.join(' '))
    if (phrase.length > 1 && phrase.join('').length >= 5) keys.add(phrase.join(''))
  }
  return {
    ...doc,
    keywords,
    _slug: slug,
    _compact: slug.replace(/[-_]/g, ''),
    _title: paddedWords([...title, ...titlePairs]),
    _hay: paddedWords([
      ...title,
      ...wordsOf(doc.description),
      ...phrases.flat(),
      ...titlePairs,
      ...phrases.flatMap(joinedPairs),
    ]),
    _keys: keys,
  }
}

/**
 * Turn the navigation model into search documents: one per internal route, plus
 * the theme and language quick actions. External links are omitted (the palette
 * navigates within the site).
 */
export function navToDocs(
  t: (key: string, params?: Record<string, unknown>) => string,
  locale: string,
  themeMode = 'dark'
): SearchDoc[] {
  const docs: SearchDoc[] = []

  for (const section of NAV_SECTIONS) {
    for (const entry of section.entries) {
      if (!entry.to) continue
      docs.push(
        makeDoc({
          id: `page:${entry.to}`,
          type: 'page',
          section: section.id,
          title: t(entry.labelKey),
          description: '',
          icon: entry.icon,
          to: entry.to,
          keywords: entry.keywords ?? [],
        })
      )
    }
  }

  docs.push(
    makeDoc({
      id: 'action:theme',
      type: 'action',
      section: 'site',
      title: t('search.action.theme', { mode: t(`theme.${themeMode}`) }),
      description: '',
      icon: 'mdi-theme-light-dark',
      action: { kind: 'theme' },
      keywords: ['tema', 'theme', 'oscuro', 'claro', 'modo', 'dark', 'light', 'noche'],
    })
  )

  const LOCALE_NAMES: Record<string, string> = { es: 'Español', en: 'English', pt: 'Português' }
  const LOCALE_ALIASES: Record<string, string[]> = {
    es: ['espanol', 'castellano', 'es', 'spanish'],
    en: ['ingles', 'english', 'en'],
    pt: ['portugues', 'portuguese', 'pt', 'brasil'],
  }
  for (const code of ['es', 'en', 'pt']) {
    if (code === locale) continue
    docs.push(
      makeDoc({
        id: `action:lang:${code}`,
        type: 'action',
        section: 'site',
        title: t('search.action.lang', { lang: LOCALE_NAMES[code] as string }),
        description: '',
        icon: 'mdi-translate',
        action: { kind: 'lang', arg: code },
        keywords: ['idioma', 'language', 'lengua', ...(LOCALE_ALIASES[code] as string[])],
      })
    )
  }

  return docs
}
