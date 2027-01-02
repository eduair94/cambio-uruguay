import { MONEY_APP_PAGES } from '../../../utils/moneyAppPageSlugs'
import { deptKey, type BranchPage } from '../../../utils/branches'
import {
  CORE_LOCALES,
  DEFAULT_LOCALE,
  EXTRA_LOCALES,
  hasExtraLocales,
} from '../../../utils/locales'
import { intentsFor, isCurrencyIntent } from '../../../utils/casaIntents'
import {
  PC_PIECES,
  pcModelIndexable,
  pcModelPath,
  pcPieceIndexable,
  pcPiecePath,
} from '../../../utils/pcModels'
import { loadPcHub } from '../../utils/pcHub'
import { carBrandIndexable, carBrandPath, carBrandSummary } from '../../../utils/carBrandPage'
import { carModelsIndexed } from '../../../utils/carModelPage'
import { carMarketPath } from '../../../utils/cars'
import { casaTypePaths } from '../../../utils/casasDirectory'
import { comparativaFamilySlugs, comparativaPaths } from '../../../utils/comparativas'
import { cardGuideSlugs, entityPageSlugs } from '../../../utils/entityPageSlugs'
import { bankPageSlugs, categoryPageSlugs } from '../../../utils/bankosPages'
import { buildBrandPageIndex } from '../../../utils/bankosBrandPage'
import { reduceBrands, type BrandsRawData } from '../../../utils/bankosBrands'
import { getDiscountCatalog, getRawCatalog } from '../../utils/bankos'
import { contentCatalog } from '../../utils/liveContent'
import { loadIndexableBankosLocationIds } from '../../utils/bankosLocationIndex'
import { BANKOS_HUB_PATH } from '../../../utils/bankosBrandDetail'
import { convertSlugs } from '../../../utils/convert'
import { listCurrencySlugs } from '../../../utils/currencyPages'
import { listFronteraSlugs } from '../../../utils/frontera'
import { glossarySlugs } from '../../../utils/glossary'
import { importCategoryIndexSlugs } from '../../../utils/importCategoryIndex'
import { hubSlugs } from '../../../utils/guideHubs'
import { listIndicatorSlugs } from '../../../utils/indicators'
import { mutualistaPageSlugs } from '../../../utils/mutualistaPages'
import { ciDepartamentoSlugs } from '../../../utils/propertyTaxDepartments'
import { PRECIOS_MIN_OBSERVATIONS, preciosSlug } from '../../../utils/preciosCatalog'
import { preciosStorePath } from '../../../utils/preciosStores'
import { NAV_SECTIONS, UNLISTED_ROUTES } from '../../../utils/siteNav'
import { SECTION_SLUGS } from '../../../utils/sitePages'
import { MovilidadModelModel } from '../../models/MovilidadModel'
import { monopatinModelFreshFloor } from '../../../utils/monopatinModelos'
import {
  MOVILIDAD_MODEL_CATEGORIES,
  MOVILIDAD_MODEL_HUBS,
  movilidadModelCategoryFilter,
} from '../../../utils/movilidadModelos'
import { toolSlugs } from '../../../utils/tools'
import { videoTopicSlugs } from '../../../utils/videoTopics'
import { isEquiparCategorySlug } from '../../../utils/equiparCategoryPages'
import { CarPartMetaModel } from '../../models/CarPartMeta'
import {
  carPartsBrandPath,
  carPartsCoverageOf,
  carPartsIndexableBrands,
  type CarPartMetaDoc,
} from '../../../utils/carPartsDirectory'
import { CAR_BUDGETS, carBudgetPath } from '../../../utils/carBudget'
import {
  RESIDENCIAL_ZONES,
  residencialIndexable,
  residencialPath,
  residencialZonePath,
} from '../../../utils/residenciales'
import {
  negocioIndexable,
  negocioPath,
  negociosIndexedZones,
  negociosRubroPath,
  negociosZonePath,
} from '../../../utils/negocios'
import { NEGOCIO_RUBROS } from '../../../utils/negociosRubros'
import { officialBrandPath, officialHub } from '../../../utils/officialServices'
import { SEARCH_LANDINGS } from '../../../utils/searchLandings/all'
import { carQuestionPath } from '../../../utils/carQuestions'
import { loadCarModelsIndex } from '../../utils/carModels'
import { loadCarQuestionIndex } from '../../utils/carQuestions'
import { readNegocios } from '../../utils/negocios'
import { OFFICIAL_REGISTRY, readOfficialChecks } from '../../utils/officialServices'
import { readResidenciales } from '../../utils/residenciales'
import { isStoreDirectoryKey } from '../../../utils/storeDirectory'
import { storeIndexable, type StorePublicProfile } from '../../../utils/storeProfiles'
import { ChairCatalogProductModel } from '../../models/ChairCatalogProduct'
import { DataPageModel } from '../../models/DataPage'
import { EquiparItemModel } from '../../models/EquiparItem'
import { EmprendimientoListingModel } from '../../models/EmprendimientoListing'
import { AppUyModel } from '../../models/AppUy'
import { appsHechasShotSrc, isAppStale } from '../../utils/appsHechas'
import { loadNotas } from '../../utils/actualidad'
import { notaPath } from '../../../utils/actualidad'
import { loadIndexableIdeas } from '../../utils/incubatedProjects'
import { ideaPath } from '../../../utils/ideaPage'
import {
  EMPRENDIMIENTOS_RUBRO_MIN_INDEX,
  isEmprendimientoRubro,
} from '../../../utils/emprendimientos'
import { StoreProfileModel } from '../../models/StoreProfile'
import { PhoneModelModel } from '../../models/PhoneModel'
import { MotoMarketSnapshotModel } from '../../models/MotoMarketSnapshot'
import { MOTO_REPORT_ID } from '../../../utils/motos'
import { VideoPageModel } from '../../models/VideoPage'
import { VideoWeeklyModel } from '../../models/VideoWeekly'
import { videoPath, videoWeekPath } from '../../../utils/videoPages'
import { MarketTrendReportModel } from '../../models/MarketTrends'
import { isReportMonth, reportPath } from '../../../utils/marketTrends'
import { phoneFreshFloor, phoneIndexable, type PhoneModelDoc } from '../../../utils/phones'
import { listPosts } from '../../utils/blog'
import { listIssueDates } from '../../utils/newsletterArchive'
import { loadPropertySaleSitemapUrls } from '../../utils/propertySales'
import { connectDb, disconnectDbAfterPrerender } from '../../utils/db'
import { loadIndexableRentalBarrios } from '../../utils/rentalBarrio'
import { isSitemapDay, previousSitemapDays, sitemapDay } from '../../../utils/sitemapLastmod'

interface SitemapUrl {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: number
  alternatives?: Array<{ hreflang: string; href: string }>
  /** Image sitemap entries (`<image:image>`), absolute URLs. */
  images?: Array<{ loc: string; title?: string }>
}

// hreflang per core locale (nuxt.config `language`); the extra locales carry their own.
const CORE_HREFLANG: Record<string, string> = { es: 'es-ES', en: 'en-US', pt: 'pt-PT' }

/**
 * Only submit per-casa currency-history pages for currencies with real search
 * demand. Exotic pairs (gold, minor currencies × 36 casas) were pure index
 * bloat — Google discovered but never indexed them, diluting crawl budget. The
 * all-currency hub lives at /cotizacion/:moneda instead.
 */
const SITEMAP_CURRENCIES = new Set(['USD', 'EUR', 'BRL', 'ARS'])

/**
 * Cuántos días hacia atrás se miran las filas para declarar `/historico/<casa>/<moneda>`. Las filas
 * son del día de Montevideo, así que entre las 00:00 y el primer scrape bueno de cada casa sus pares
 * desaparecían del sitemap, y el BCU sólo publica dólar, real y peso argentino los días hábiles:
 * `/historico/bcu/usd` (200, indexable, 401 impresiones en 28 días) faltaba todas las noches y todos
 * los fines de semana. Tampoco hay filas del BCU los feriados (medido: el lunes 2/11/2026), así que
 * cuatro días no alcanzaban: el miércoles de Carnaval a la madrugada se miraban martes, lunes,
 * domingo y sábado, ninguno con dólar del BCU, y la Semana de Turismo es más larga todavía. Diez
 * días cubren las dos; cada día extra es un pedido de ~25 KB en paralelo, con su propio catch.
 */
const HISTORICO_LOOKBACK_DAYS = 10

/**
 * Edad máxima de la foto guardada de la fuente. Con `swr`, Nitro sirve una entrada vieja que pasa
 * `validate` mientras reconstruye por detrás, y `staleMaxAge` no rige con `swr`; como una corrida
 * con un bloque caído no se guarda, un bloque que falla para siempre dejaría servir la última foto
 * completa sin límite: ni un post, guía o modelo nuevo llegaría a ningún sitemap y las páginas
 * borradas seguirían listadas. Pasada esta edad la entrada deja de ser válida al LEERLA, Nitro
 * espera la reconstrucción y sirve lo que salga aunque venga recortado, que es lo de antes.
 */
const SITEMAP_SOURCE_MAX_STALE_MS = 6 * 60 * 60 * 1000

/** Changefreqs that promise a change at least daily: only those carry today as `lastmod`. */
const DAILY_OR_FASTER = new Set(['always', 'hourly', 'daily'])

/**
 * Build the sitemap URL set.
 *
 * The static backbone — every navigation route plus every catalogue slug — is
 * assembled from `siteNav.ts` and the pure catalogues with no I/O, and is
 * emitted whether or not the upstream API answers. Only the data-derived slices
 * (per-casa history, sucursales, departments) depend on the API, so an outage
 * costs those routes rather than the entire sitemap. This handler used to be one
 * big try/catch that returned `[]` whenever api.cambio-uruguay.com hiccuped.
 *
 * Deriving the backbone from the navigation model also means a page can no
 * longer be added to the site and forgotten here: /por-que-sube-el-dolar,
 * /dolar/records, /casa-de-cambio-cerca-de-mi and /newsletter were all missing
 * from the hand-written list this replaces.
 *
 * `complete` is false when any independently fallible block failed: the caller serves that list
 * but never caches it (see `cachedSitemapUrls` below).
 */
export async function buildSitemapUrls(): Promise<{ urls: SitemapUrl[]; complete: boolean }> {
  const urls: SitemapUrl[] = []
  let complete = true

  // Un `lastmod` dice "los datos de esta página cambiaron ese día", nunca el instante en que se
  // armó el archivo (utils/sitemapLastmod.ts). Hoy es el día de Montevideo, sin hora: es el día
  // con que se guardan las filas de cotización, y es lo único que se sabe de las páginas que se
  // reescriben con ellas.
  const today = sitemapDay()

  const addUrlsForAllLocales = (
    path: string,
    priority: number,
    changefreq: string = 'daily',
    lastmod?: string
  ) => {
    // Explicit per-language sitemap filtering happens before the module builds
    // alternates. Preserve reciprocal translations on dynamic URLs at the source.
    // Emitted for every route; server/plugins/sitemap-locales.ts then drops the
    // /en and /pt variants (and these alternates) of Spanish-only routes, whose
    // canonical is the Spanish URL. `utils/localizedRoutes.ts` decides which.
    // The extra locales (utils/locales.ts) exist only on `EXTRA_LOCALE_ROUTES`.
    const localeHref = (code: string) => (code === DEFAULT_LOCALE ? path : `/${code}${path}`)
    const locales = [
      ...CORE_LOCALES.map(code => ({ code, hreflang: CORE_HREFLANG[code]! })),
      ...(hasExtraLocales(path)
        ? EXTRA_LOCALES.map(({ code, language }) => ({ code, hreflang: language }))
        : []),
    ]
    const alternatives = [
      ...locales.map(({ code, hreflang }) => ({ hreflang, href: localeHref(code) })),
      { hreflang: 'x-default', href: path },
    ]
    locales.forEach(({ code }) => {
      urls.push({
        loc: localeHref(code),
        changefreq,
        priority,
        alternatives,
        ...(lastmod ? { lastmod } : {}),
      })
    })
  }

  // --- Static backbone: the navigation model is the source of truth ----------
  // /estado carries `sitemapExclude` (ops dashboard, not search content), while
  // /offline, /widget and /cuenta are absent from the model entirely (noindex).
  // A `fresh` page carries today only when it also promises a daily (or faster) change: 83 of the
  // 154 `fresh` entries declare `monthly` and 21 `weekly`, and a monthly page that says "changed
  // today" on every rebuild is the contradiction that teaches crawlers to ignore the field.
  for (const section of NAV_SECTIONS) {
    for (const entry of section.entries) {
      if (!entry.to || entry.sitemapExclude) continue
      const changefreq = entry.changefreq ?? 'weekly'
      addUrlsForAllLocales(
        entry.to,
        entry.priority ?? 0.6,
        changefreq,
        entry.fresh && DAILY_OR_FASTER.has(changefreq) ? today : undefined
      )
    }
  }

  // Indexable pages that belong in no menu (the /buscar landing).
  for (const route of UNLISTED_ROUTES) {
    addUrlsForAllLocales(route.to, route.priority, route.changefreq)
  }

  // --- Catalogue long tail: pure data, no I/O -------------------------------
  // Each guide carries the date of its own last revision, the same `updatedAt` the page prints and
  // puts in `dateModified`. Without it the 146 guides were the one content family with no lastmod
  // at all, while 1.859 live-data URLs said "changed today": seven guides, six of them from
  // September, were still not indexed on 2026-10-08 and Google had never crawled them.
  // Una guía consolidada (`Guide.consolidatedInto`) NO se publica: su canónica es otra URL, así que
  // mandarla al sitemap sería pedirle a Google que indexe una página que ella misma declara que no
  // es la buena. Sus enlaces entrantes se conservan, que es lo que mueve la señal a la que se queda.
  // Las publicadas, que pueden ser más nuevas que este build (`server/utils/liveContent.ts`).
  contentCatalog()
    .guides.filter(guide => !guide.consolidatedInto)
    .forEach(guide => addUrlsForAllLocales(`/guias/${guide.slug}`, 0.7, 'weekly', guide.updatedAt))
  importCategoryIndexSlugs().forEach(slug =>
    addUrlsForAllLocales(`/importar/${slug}`, 0.7, 'monthly')
  )
  hubSlugs().forEach(slug => addUrlsForAllLocales(`/temas/${slug}`, 0.7, 'weekly'))
  // Las páginas de cada tema del menú, por atención (`utils/sitePages.ts`). `daily`: el orden se
  // rehace cada día con las visitas.
  Object.values(SECTION_SLUGS).forEach(slug =>
    addUrlsForAllLocales(`/paginas/${slug}`, 0.5, 'daily')
  )
  // Video topic pages. Priority 0.7 and `daily`, like the hub: the list under each one is rebuilt
  // every six hours. All of them are submitted, including a topic that happens to have no videos
  // right now — the URL is stable and carries its own editorial copy, and dropping it from the
  // sitemap on a quiet week is how a page loses the position it took months to earn.
  videoTopicSlugs().forEach(slug =>
    addUrlsForAllLocales(`/videos-de-economia-uruguay/${slug}`, 0.7, 'daily')
  )
  // Descuentos por emisor y por rubro. Español solamente, como las comparativas: el cuerpo es
  // prosa en español sobre comercios uruguayos, y tres locales serían tres URLs del mismo texto.
  // Se emiten SIEMPRE, aunque el proveedor esté caído: los slugs son catálogo puro y una página
  // que se cae del sitemap en una semana floja pierde la posición que tardó meses en ganar.
  // Sin `lastmod`, igual que las marcas de abajo: ni el catálogo ni el índice de marcas traen la
  // fecha en que cambió cada página, y el `generatedAt` del snapshot es la hora de la descarga
  // (la misma regla que las fichas de venta, más abajo).
  bankPageSlugs().forEach(slug =>
    urls.push({
      loc: `/descuentos-con-tarjeta-uruguay/${slug}`,
      changefreq: 'daily',
      priority: 0.7,
    })
  )
  categoryPageSlugs().forEach(slug =>
    urls.push({
      loc: `/descuentos-con-tarjeta-uruguay/rubro/${slug}`,
      changefreq: 'daily',
      priority: 0.7,
    })
  )
  // Descuentos por MARCA. A diferencia de los dos bloques de arriba, estos slugs NO son catálogo
  // estático: salen del catálogo vivo, así que se piden acá. `getRawCatalog` ya cae al snapshot de
  // Mongo si el proveedor está caído; si fallan los dos, el sitemap sale sin esta familia en vez
  // de no salir. El corte de qué marcas tienen página es el MISMO que usa la ruta
  // /api/bankos/marca/<slug>, importado del mismo módulo: si se separaran, el sitemap declararía
  // URLs que contestan 404. Bankos solo, a propósito: la segunda fuente (Tengui) suma cobertura al
  // buscador pero no páginas — ver docs/app/DESCUENTOS_FUENTES.md, «Páginas».
  try {
    const { catalog } = await getRawCatalog()
    const brands = reduceBrands(catalog.data as unknown as BrandsRawData, {}).brands
    buildBrandPageIndex(brands).forEach(entry =>
      urls.push({
        loc: `/descuentos-con-tarjeta-uruguay/marca/${entry.slug}`,
        changefreq: 'weekly',
        priority: 0.6,
      })
    )
    // Las páginas de LOCAL que tienen contenido propio: marca con ficha aceptada y dirección. La
    // regla es la misma función con la que la página decide su `robots`
    // (utils/bankosSeo.ts::locationPageIndexable), así el sitemap nunca manda una URL `noindex`.
    // En su propio try: si `bankosbrandinfos` no contesta se pierden los locales, no las marcas.
    // Sin `lastmod` por el mismo motivo que las marcas: ni el catálogo ni la ficha dicen cuándo
    // cambió lo que la página muestra (la ficha se relee cada 180 días aunque no cambie nada).
    try {
      const full = await getDiscountCatalog()
      const ids = await loadIndexableBankosLocationIds(full.catalog.data, full.bankosData)
      // El id va SIN codificar: el módulo codifica la ruta al escribir el XML (ufo `encodePath`),
      // y con `bankosLocationPath` (que ya codifica) `pet+-001` salía `pet%252B-001`, un 404.
      ids.forEach(id =>
        urls.push({ loc: `${BANKOS_HUB_PATH}/local/${id}`, changefreq: 'weekly', priority: 0.4 })
      )
    } catch (locationsError) {
      complete = false
      console.warn('Sitemap: no se pudieron leer los locales de descuentos:', locationsError)
    }
  } catch (brandsError) {
    complete = false
    console.warn('Sitemap: no se pudo leer el catálogo de marcas:', brandsError)
  }
  // Standalone tools already come from NAV_SECTIONS; these slugs have /herramientas/ pages.
  toolSlugs().forEach(slug => addUrlsForAllLocales(`/herramientas/${slug}`, 0.7, 'weekly'))
  glossarySlugs().forEach(slug => addUrlsForAllLocales(`/glosario/${slug}`, 0.6, 'monthly'))
  // Head-to-head pages: pure catalogue data, so they survive an upstream outage
  // like the rest of this block. Spanish only — the comparison prose is written
  // in Spanish and generated from Spanish catalogue copy.
  comparativaFamilySlugs().forEach(slug =>
    urls.push({ loc: `/comparativas/${slug}`, changefreq: 'monthly', priority: 0.6 })
  )
  comparativaPaths().forEach(path => urls.push({ loc: path, changefreq: 'monthly', priority: 0.6 }))
  // One page per courier, per credit-card programme and per debit card. Pure catalogue slugs from
  // the same import-free map the route guards read, so the sitemap can never submit a slug that
  // 404s. Spanish only, like the comparativas: the body is Spanish prose built from Spanish copy.
  entityPageSlugs('couriers').forEach(slug =>
    urls.push({ loc: `/couriers-uruguay/${slug}`, changefreq: 'monthly', priority: 0.7 })
  )
  entityPageSlugs('tarjetas-de-credito').forEach(slug =>
    urls.push({ loc: `/tarjetas-de-credito-uruguay/${slug}`, changefreq: 'monthly', priority: 0.7 })
  )
  entityPageSlugs('tarjetas-de-debito').forEach(slug =>
    urls.push({ loc: `/tarjetas-de-debito-uruguay/${slug}`, changefreq: 'monthly', priority: 0.7 })
  )
  entityPageSlugs('garantias-de-alquiler').forEach(slug =>
    urls.push({
      loc: `/mejores-garantias-de-alquiler-uruguay/${slug}`,
      changefreq: 'monthly',
      priority: 0.7,
    })
  )
  // «Cómo sacar la tarjeta X»: una guía por ficha, en el mismo slug. Sólo español, como las fichas.
  cardGuideSlugs().forEach(slug =>
    urls.push({ loc: `/como-sacar-tarjeta/${slug}`, changefreq: 'monthly', priority: 0.6 })
  )
  // One page per money app, off the same map as the route guard. Spanish only, like the cards.
  MONEY_APP_PAGES.forEach(({ slug }) =>
    urls.push({ loc: `/apps-economia-uruguay/${slug}`, changefreq: 'weekly', priority: 0.6 })
  )
  // Una página por institución del tarifario IAMC del MSP. Mismo catálogo puro que lee la guarda de
  // la ruta, así que el sitemap no puede declarar un slug que 404ee, y español solamente como las
  // comparativas y las fichas de courier: el cuerpo es prosa en español. `monthly` porque el MSP
  // republica el tarifario por semestre, no por día.
  mutualistaPageSlugs().forEach(slug =>
    urls.push({ loc: `/mutualista/${slug}`, changefreq: 'monthly', priority: 0.6 })
  )
  // Una ficha por departamento de la contribución inmobiliaria. El mismo catálogo puro que lee la
  // guarda de la ruta, así que no puede declarar un slug que 404ee. Español solamente, como las
  // fichas de mutualista: el cuerpo es prosa en español con fechas de cada intendencia.
  ciDepartamentoSlugs().forEach(slug =>
    urls.push({
      loc: `/contribucion-inmobiliaria-uruguay/${slug}`,
      changefreq: 'monthly',
      priority: 0.7,
    })
  )
  // El índice de tiendas online: una URL fija, español solamente (como comparativas/sucursal), que
  // no depende de Mongo — a diferencia de sus fichas por tienda, que sí (más abajo, junto a chairs
  // y equipar). Sobrevive a un corte de la base igual que el resto de este bloque.
  urls.push({ loc: '/tiendas-online-uruguay', changefreq: 'weekly', priority: 0.7 })
  convertSlugs().forEach(slug => addUrlsForAllLocales(`/convertir/${slug}`, 0.6, 'weekly'))
  // Curated border-department pages (real/peso argentino at the frontier). A
  // hand-picked allowlist, so — unlike the per-casa history — it is emitted from
  // pure data and survives an upstream outage. Frontier rates move daily.
  listFronteraSlugs().forEach(slug =>
    addUrlsForAllLocales(`/frontera/${slug}`, 0.7, 'daily', today)
  )
  listIndicatorSlugs().forEach(slug =>
    addUrlsForAllLocales(`/indicadores/${slug}`, 0.7, 'daily', today)
  )
  // The directory sliced by institution kind (casas / bancos / fintech). A
  // three-entry allowlist from pure data, so it survives an upstream outage.
  casaTypePaths().forEach(path => addUrlsForAllLocales(path, 0.7, 'daily', today))

  // /cotizacion/:moneda — the four majors trade heavily (hourly); the rest (gold,
  // thin regional currencies) move daily at most, so don't over-promise freshness.
  const currencySlugs = listCurrencySlugs()
  const majorCurrencySlugs = new Set(['dolar', 'euro', 'real', 'peso-argentino'])
  currencySlugs.forEach(slug => {
    const isMajor = majorCurrencySlugs.has(slug)
    addUrlsForAllLocales(
      `/cotizacion/${slug}`,
      isMajor ? 0.8 : 0.7,
      isMajor ? 'hourly' : 'daily',
      today
    )
  })

  const staticCount = urls.length

  // --- Blog posts: server filesystem, independently fallible ----------------
  // Default locale only — posts are Spanish-only, so we avoid duplicate-content
  // URLs across locales.
  try {
    const posts = await listPosts()
    posts.forEach(post => {
      urls.push({
        loc: `/blog/${post.slug}`,
        lastmod: post.createdAt,
        changefreq: 'monthly',
        priority: 0.6,
      })
    })
  } catch (blogError) {
    complete = false
    console.warn('Failed to add blog posts to sitemap:', blogError)
  }

  // --- Newsletter issues: server filesystem, independently fallible ---------
  // One archived issue per day. Spanish-only, same reasoning as the blog above.
  //
  // `listIssueDates()` reads storage KEYS, not issue bodies, so a year of
  // issues costs one directory listing rather than 365 JSON parses on every
  // sitemap rebuild. `lastmod` is the issue's own date: an archived day is a
  // permanent record and never changes after it is written, and claiming
  // otherwise would ask crawlers to re-fetch a static page forever.
  try {
    const dates = await listIssueDates()
    dates.forEach(date => {
      urls.push({
        loc: `/newsletter/${date}`,
        lastmod: `${date}T12:00:00-03:00`,
        changefreq: 'yearly',
        priority: 0.6,
      })
    })
  } catch (issueError) {
    complete = false
    console.warn('Failed to add newsletter issues to sitemap:', issueError)
  }

  // Rental dossiers have their own cached, chunked source: a growing property
  // catalogue must not slow down or overflow the site's three language sitemaps.

  // Source-specific sale dossiers: reviewed Spanish pilot with the same live page gate.
  // A scrape timestamp is not a content modification, so these omit lastmod.
  try {
    urls.push(...(await loadPropertySaleSitemapUrls()))
  } catch (saleError) {
    complete = false
    console.warn('Failed to add reviewed sale pages to sitemap:', saleError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Desk-chair pages: Mongo-derived, independently fallible --------------
  // One URL per chair currently on sale. Chairs whose offers stopped appearing
  // are excluded by the same `lastSeen` window the directory uses, so the
  // sitemap never advertises a page that says "sin ofertas".
  try {
    await connectDb()
    try {
      const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)
      const chairs = await ChairCatalogProductModel.find({ lastSeen: { $gte: cutoff } })
        .select({ slug: 1, lastSeen: 1 })
        .lean()
      chairs.forEach(chair => {
        addUrlsForAllLocales(
          `/sillas-escritorio-uruguay/${chair.slug}`,
          0.6,
          'weekly',
          chair.lastSeen
        )
      })
    } catch (chairError) {
      complete = false
      console.warn('Failed to add chair pages to sitemap:', chairError)
    }

    // --- /equipar-casa-uruguay/<categoria>: one page per household category ---
    // Only categories with a band seen in the last 4 days — the same window `/api/equipar/<categoria>`
    // serves — so the sitemap never submits a page that can only say "todavía no hay avisos".
    // Spanish only, like comparativas and sucursal: the body is Spanish prose about Uruguayan
    // listings. Own try: a failed chair query must not also drop these URLs.
    try {
      const equiparCutoff = new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10)
      const rows = await EquiparItemModel.find({ lastSeen: { $gte: equiparCutoff } })
        .select({ category: 1, lastSeen: 1, newBand: 1, usedBand: 1 })
        .lean()
      const lastmodBySlug = new Map<string, string>()
      for (const row of rows) {
        if (!row.newBand && !row.usedBand) continue
        if (!isEquiparCategorySlug(row.category)) continue
        const previous = lastmodBySlug.get(row.category)
        if (!previous || row.lastSeen > previous) lastmodBySlug.set(row.category, row.lastSeen)
      }
      lastmodBySlug.forEach((lastmod, slug) => {
        urls.push({
          loc: `/equipar-casa-uruguay/${slug}`,
          lastmod,
          changefreq: 'daily',
          priority: 0.6,
        })
        // The listing directory of the same category (/equipar-casa-uruguay/productos/<slug>): it
        // reads equiparlistings, but a category with a band in the window has listings in it by
        // construction (the band is computed over them), so the same gate applies.
        urls.push({
          loc: `/equipar-casa-uruguay/productos/${slug}`,
          lastmod,
          changefreq: 'daily',
          priority: 0.5,
        })
      })
    } catch (equiparError) {
      complete = false
      console.warn('Failed to add equipar category pages to sitemap:', equiparError)
    }

    // --- «Páginas de datos» (docs/app/PAGINAS_DE_DATOS.md): every live page of every family ---
    // The job already decided which ones have enough adverts. Spanish only. Own try.
    try {
      const pages = await DataPageModel.find({ live: true })
        .select({ _id: 0, path: 1, changedOn: 1 })
        .lean()
      for (const page of pages)
        urls.push({
          loc: page.path,
          lastmod: page.changedOn,
          changefreq: 'daily',
          priority: 0.5,
        })
    } catch (dataPageError) {
      complete = false
      console.warn('Failed to add data pages to sitemap:', dataPageError)
    }

    // --- /emprendimientos-de-instagram-uruguay/<rubro>: one page per rubro with enough accounts ---
    // The same gate the page uses for `index, follow` (EMPRENDIMIENTOS_RUBRO_MIN_INDEX): a rubro
    // with four accounts is a thin page and stays out. The account pages (`/cuenta/<handle>`) are
    // `noindex` and never enter. Spanish only, like the equipar categories. Own try.
    try {
      const rows = await EmprendimientoListingModel.aggregate<{
        _id: string
        n: number
        last: string
      }>([{ $group: { _id: '$rubro', n: { $sum: 1 }, last: { $max: '$readAt' } } }])
      for (const row of rows) {
        if (!isEmprendimientoRubro(row._id) || row.n < EMPRENDIMIENTOS_RUBRO_MIN_INDEX) continue
        urls.push({
          loc: `/emprendimientos-de-instagram-uruguay/${row._id}`,
          lastmod: String(row.last || '').slice(0, 10) || undefined,
          changefreq: 'daily',
          priority: 0.5,
        })
      }
    } catch (emprendimientosError) {
      complete = false
      console.warn('Failed to add emprendimientos rubro pages to sitemap:', emprendimientosError)
    }

    // --- /apps-hechas-en-uruguay/<slug>: one page per published project (`hechasenuyapps`) ---
    // A project whose site has been down for more than 14 days stays out (its page is `noindex`).
    // Spanish only, like the index. Own try.
    try {
      // Each page also declares its screenshots (`<image:image>`) so they can be found in image
      // search, and the index takes the most recent edit of any project as its `lastmod`.
      const apps = await AppUyModel.find(
        { status: 'published' },
        {
          _id: 0,
          slug: 1,
          name: 1,
          category: 1,
          updatedAt: 1,
          health: 1,
          shots: 1,
          'steamInfo.coverUrl': 1,
        }
      ).lean<
        {
          slug: string
          name: string
          category: string
          updatedAt?: string
          health?: { downSince: string | null } | null
          shots?: { kind: string; hash: string }[]
          steamInfo?: { coverUrl?: string | null } | null
        }[]
      >()
      // Two lists over the same collection: the games have their own.
      const latest = { '/apps-hechas-en-uruguay': '', '/juegos-hechos-en-uruguay': '' }
      for (const app of apps) {
        if (isAppStale(app.health ?? null)) continue
        const lastmod = String(app.updatedAt || '').slice(0, 10)
        const list =
          app.category === 'juegos' ? '/juegos-hechos-en-uruguay' : '/apps-hechas-en-uruguay'
        if (lastmod > latest[list]) latest[list] = lastmod
        const cover = app.steamInfo?.coverUrl
        urls.push({
          loc: `/apps-hechas-en-uruguay/${app.slug}`,
          lastmod: lastmod || undefined,
          changefreq: 'weekly',
          priority: 0.5,
          images: [
            ...(cover ? [{ loc: cover, title: `Portada de ${app.name}` }] : []),
            ...(app.shots ?? []).map(shot => ({
              loc: `https://cambio-uruguay.com${appsHechasShotSrc(app.slug, shot.kind, shot.hash)}`,
              title: `${app.name} en ${shot.kind === 'mobile' ? 'el celular' : 'la computadora'}`,
            })),
          ],
        })
      }
      for (const [list, lastmod] of Object.entries(latest)) {
        const index = urls.find(url => url.loc === list)
        if (index && lastmod && !index.lastmod) index.lastmod = lastmod
      }
    } catch (appsHechasError) {
      complete = false
      console.warn('Failed to add apps-hechas pages to sitemap:', appsHechasError)
    }

    // --- /ideas-de-negocio-para-retomar-uruguay/<slug>: the ones that say more than the official
    // sheet (`isIdeaIndexable`); the rest are `noindex`. Spanish only.
    try {
      for (const { slug, researchedAt } of await loadIndexableIdeas()) {
        urls.push({
          loc: ideaPath(slug),
          lastmod: researchedAt,
          changefreq: 'monthly',
          priority: 0.4,
        })
      }
    } catch (ideasError) {
      complete = false
      console.warn('Failed to add idea pages to sitemap:', ideasError)
    }

    // --- /actualidad/<slug>: one page per published article (`actualidadnotas`), Spanish only ---
    try {
      const notas = await loadNotas({ limit: 1000 })
      for (const nota of notas)
        urls.push({
          loc: notaPath(nota.slug),
          lastmod: nota.updatedAt,
          changefreq: 'weekly',
          priority: 0.7,
        })
      const index = urls.find(url => url.loc === '/actualidad')
      if (index && notas[0]) index.lastmod = notas[0].publishedAt.slice(0, 10)
    } catch (notasError) {
      complete = false
      console.warn('Failed to add actualidad pages to sitemap:', notasError)
    }

    // --- /tiendas-online-uruguay/<slug>: one page per store profile the backend HAS written ---
    // The stored `indexable` flag is a write-time snapshot (see storeProfiles.ts's own header on
    // why the API routes never trust it either): recomputed here against `now` via `storeIndexable`,
    // so a profile that has since gone stale stops being submitted even though nobody rewrote it.
    // `isStoreDirectoryKey` guards a profile whose store fell out of the curated registry after it
    // was written — its document can still exist, but the route it would resolve to no longer does.
    // Own try: a failed store query must not also drop the chair/equipar URLs above.
    try {
      const docs = await StoreProfileModel.find({})
        .select({ key: 1, site: 1, age: 1, trustpilot: 1, google: 1, reddit: 1, catalog: 1 })
        .lean()
      const now = new Date()
      for (const doc of docs as unknown as StorePublicProfile[]) {
        const slug = doc.key
        if (!isStoreDirectoryKey(slug)) continue
        if (!storeIndexable(doc, now)) continue
        urls.push({ loc: `/tiendas-online-uruguay/${slug}`, changefreq: 'weekly', priority: 0.6 })
      }
    } catch (storeError) {
      complete = false
      console.warn('Failed to add store profile pages to sitemap:', storeError)
    }
  } catch (dbError) {
    complete = false
    console.warn('Failed to connect for chair/equipar sitemap pages:', dbError)
  } finally {
    // The sitemap is prerendered: leaving the pool open hangs `nuxt build`.
    await disconnectDbAfterPrerender()
  }

  // --- Car-part brand pages: the same floor the page uses for its own `robots` ----------------
  try {
    await connectDb()
    const doc = await CarPartMetaModel.findOne({ docId: 'public' }, { _id: 0 }).lean()
    const coverage = carPartsCoverageOf(doc as unknown as CarPartMetaDoc | null)
    const brands = carPartsIndexableBrands(coverage?.brands ?? [])
    brands.forEach(brand => {
      urls.push({ loc: carPartsBrandPath(brand.value), changefreq: 'daily', priority: 0.6 })
    })
    if (brands.length) console.log(`- Car-part brand pages: ${brands.length} routes`)
  } catch (partsError) {
    complete = false
    console.warn('Failed to add car-part brand pages to sitemap:', partsError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Used-car model and make pages: the same floors the pages use for their own `robots` ----
  // Spanish only (the body is Uruguayan asking prices); single adverts are noindex and omitted.
  try {
    const index = await loadCarModelsIndex()
    // The loader never throws: an empty index is a failed read, not a market without cars.
    if (!index.models.length) throw new Error('no used-car models')
    const models = carModelsIndexed(index.models)
    models.forEach(model => {
      urls.push({
        loc: carMarketPath(model.slug),
        changefreq: 'daily',
        priority: 0.6,
        images: model.photo
          ? [{ loc: model.photo, title: `${model.brand} ${model.model} usado` }]
          : undefined,
      })
    })
    const brands = index.brands.map(carBrandSummary).filter(carBrandIndexable)
    brands.forEach(brand => {
      urls.push({ loc: carBrandPath(brand.slug), changefreq: 'daily', priority: 0.7 })
    })
    console.log(`- Used-car pages: ${models.length} models, ${brands.length} makes`)
  } catch (carError) {
    complete = false
    console.warn('Failed to add used-car model pages to sitemap:', carError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- PC parts by model: the same floors the pages use for their own `robots`. Spanish only ----
  try {
    const { pieces } = await loadPcHub()
    let parts = 0
    for (const piece of PC_PIECES) {
      const rows = pieces.get(piece.role)?.rows ?? []
      if (!pcPieceIndexable(rows)) continue
      urls.push({ loc: pcPiecePath(piece), changefreq: 'daily', priority: 0.7 })
      for (const row of rows.filter(pcModelIndexable)) {
        urls.push({ loc: pcModelPath(row.key)!, changefreq: 'daily', priority: 0.6 })
        parts++
      }
    }
    // Every part empty is a failed read, not a market without parts.
    if (!parts) throw new Error('no PC part models')
    console.log(`- PC part models: ${parts}`)
  } catch (partsError) {
    complete = false
    console.warn('Failed to add PC part pages to sitemap:', partsError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Termómetro del mercado: one frozen report per month ----------------------------------
  // Spanish only, like the newsletter archive. `lastmod` is the report's data day: a frozen report
  // is never rewritten (saveReportIfAbsent), so the page does not change after it.
  try {
    await connectDb()
    const reports = await MarketTrendReportModel.find({})
      .select({ _id: 0, key: 1, dataAsOf: 1 })
      .lean<Array<{ key?: unknown; dataAsOf?: unknown }>>()
    reports.forEach(({ key, dataAsOf }) => {
      if (!isReportMonth(key)) return
      urls.push({
        loc: reportPath(key),
        lastmod: typeof dataAsOf === 'string' && isSitemapDay(dataAsOf) ? dataAsOf : undefined,
        changefreq: 'yearly',
        priority: 0.6,
      })
    })
  } catch (trendError) {
    complete = false
    console.warn('Failed to add market trend reports to sitemap:', trendError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Used-car pages by budget: the five fixed tiers of the market report, no DB read --------
  CAR_BUDGETS.forEach(budget => {
    urls.push({ loc: carBudgetPath(budget), changefreq: 'daily', priority: 0.6 })
  })

  // --- Directories with a filter set, by address (docs/app/PAGINAS_DE_BUSQUEDA.md), no DB read --
  // Spanish only. The three indexes (`/casas-en-venta`…) are already in the navigation lists.
  SEARCH_LANDINGS.forEach(({ path }) => {
    if (path.split('/').length > 2) urls.push({ loc: path, changefreq: 'daily', priority: 0.6 })
  })
  RESIDENCIAL_ZONES.forEach(zone => {
    urls.push({ loc: residencialZonePath(zone), changefreq: 'weekly', priority: 0.6 })
  })
  // Los que tienen algo más que un renglón en el registro del ministerio.
  try {
    const residenciales = await readResidenciales()
    if (!residenciales) complete = false
    residenciales?.entries.filter(residencialIndexable).forEach(entry => {
      urls.push({ loc: residencialPath(entry)!, changefreq: 'monthly', priority: 0.5 })
    })
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Services oficiales: una página por marca con al menos un taller.
  officialHub(OFFICIAL_REGISTRY, await readOfficialChecks()).brands.forEach(({ slug }) => {
    urls.push({ loc: officialBrandPath(slug), changefreq: 'weekly', priority: 0.7 })
  })

  // --- Negocios: cada rubro publicado, sus zonas con varios negocios y las fichas que dicen algo propio.
  // Un rubro sin documento es normal (el job los arma de a uno); ninguno es que la base no contestó.
  try {
    const snapshots = await Promise.all(NEGOCIO_RUBROS.map(readNegocios))
    if (!snapshots.some(Boolean)) complete = false
    NEGOCIO_RUBROS.forEach((rubro, index) => {
      const snapshot = snapshots[index]
      if (!snapshot?.entries.length) return
      urls.push({ loc: negociosRubroPath(rubro), changefreq: 'daily', priority: 0.7 })
      negociosIndexedZones(snapshot).forEach(zone => {
        urls.push({ loc: negociosZonePath(rubro, zone), changefreq: 'weekly', priority: 0.6 })
      })
      snapshot.entries.filter(negocioIndexable).forEach(entry => {
        urls.push({ loc: negocioPath(rubro, entry.slug), changefreq: 'monthly', priority: 0.5 })
      })
    })
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Videos: one page per video of a Uruguayan channel, and the summary of each week -----------
  try {
    await connectDb()
    const [pages, weeks] = await Promise.all([
      VideoPageModel.find({ indexable: true, goneAt: null })
        .select('slug summarizedAt')
        .lean<{ slug: string; summarizedAt: Date }[]>(),
      VideoWeeklyModel.find().select('slug createdAt').lean<{ slug: string; createdAt: Date }[]>(),
    ])
    for (const { slug, summarizedAt } of pages)
      urls.push({
        loc: videoPath(slug),
        changefreq: 'yearly',
        priority: 0.5,
        lastmod: summarizedAt.toISOString().slice(0, 10),
      })
    for (const { slug, createdAt } of weeks)
      urls.push({
        loc: videoWeekPath(slug),
        changefreq: 'yearly',
        priority: 0.6,
        lastmod: createdAt.toISOString().slice(0, 10),
      })
  } catch (videoError) {
    complete = false
    console.warn('Failed to add video pages to sitemap:', videoError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Used-car questions: only the ones with enough adverts to answer ------------------------
  try {
    const { entries } = await loadCarQuestionIndex()
    entries.forEach(({ slug, analyzedAt }) => {
      urls.push({
        loc: carQuestionPath(slug),
        lastmod: analyzedAt.slice(0, 10),
        changefreq: 'daily',
        priority: 0.6,
      })
    })
  } catch (questionError) {
    complete = false
    console.warn('Failed to add used-car questions to sitemap:', questionError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Rental price pages per neighborhood: only indexable ones (≥2 cells, fresh snapshot) -----
  // Spanish only, same reasoning as the used-car block: the body is Uruguayan asking prices.
  try {
    const barrios = await loadIndexableRentalBarrios()
    barrios.forEach(barrio => {
      urls.push({ loc: barrio.path, changefreq: 'daily', priority: 0.6 })
    })
    if (barrios.length) console.log(`- Rental neighborhood pages: ${barrios.length} routes`)
  } catch (barrioError) {
    complete = false
    console.warn('Failed to add rental neighborhood pages to sitemap:', barrioError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Moto model pages: sólo los modelos que la ficha puede sostener ----------------------
  // Sólo español (el cuerpo son precios pedidos en Uruguay, el mismo criterio que el bloque de autos
  // de arriba). Se exige `snapshot.band` y no sólo que el documento exista: el job publica una ficha
  // por modelo vigente aunque no tenga avisos suficientes para una banda, y una ficha sin banda es
  // una página que no puede contestar la pregunta de su propio título. La `key` reservada del
  // informe vive en la misma colección y nunca es una ficha.
  try {
    await connectDb()
    const motoModels = await MotoMarketSnapshotModel.find({
      key: { $ne: MOTO_REPORT_ID },
      'snapshot.band': { $ne: null },
    })
      .select({ key: 1, generatedAt: 1 })
      .lean()
    motoModels.forEach(({ key, generatedAt }) => {
      urls.push({
        loc: `/motos-usadas-uruguay/${key}`,
        lastmod: typeof generatedAt === 'string' ? generatedAt.slice(0, 10) : undefined,
        changefreq: 'daily',
        priority: 0.6,
      })
    })
    if (motoModels.length) console.log(`- Moto model pages: ${motoModels.length} routes`)
  } catch (motoError) {
    complete = false
    console.warn('Failed to add moto model pages to sitemap:', motoError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Phone model pages: only models a reader can trust as "today's price" -----------------
  // Spanish only (the body is Uruguayan asking prices, same reasoning as the used-car block above).
  // `phoneIndexable`: a price of today, new or used, with enough offers behind it to compare — never
  // a URL the directory itself would not list.
  try {
    await connectDb()
    const today = new Date().toISOString().slice(0, 10)
    const phoneModels = await PhoneModelModel.find({ lastSeen: { $gte: phoneFreshFloor(today) } })
      .select({ slug: 1, lastSeen: 1, newSellers: 1, bands: 1, ambiguousConditions: 1 })
      .lean()
    const publishablePhones = phoneModels.filter(model =>
      phoneIndexable(model as unknown as PhoneModelDoc, today)
    )
    publishablePhones.forEach(({ slug, lastSeen }) => {
      urls.push({
        loc: `/celulares-uruguay/${slug}`,
        lastmod: lastSeen,
        changefreq: 'daily',
        priority: 0.6,
      })
    })
    if (publishablePhones.length)
      console.log(`- Phone model pages: ${publishablePhones.length} routes`)
  } catch (phoneError) {
    complete = false
    console.warn('Failed to add phone model pages to sitemap:', phoneError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Monopatín y bicicleta: páginas de modelo, sólo las indexables ------------------------
  // Sólo español, como celulares. `indexable` lo decide currency-movilidad-specs (dos vendedores o
  // más y tres datos de ficha): es el MISMO criterio que pone `noindex` en la página, así que el
  // sitemap nunca manda una URL que la página misma pide no indexar. Fresco = visto en la semana.
  // Cada categoría bajo su hub y con su filtro: desde el 4/11/2026 la colección tiene las dos, y sin
  // el filtro una bici salía en el sitemap como /monopatines-electricos-uruguay/<bici>.
  try {
    await connectDb()
    const today = new Date().toISOString().slice(0, 10)
    for (const categoria of MOVILIDAD_MODEL_CATEGORIES) {
      const modelos = await MovilidadModelModel.find({
        ...movilidadModelCategoryFilter(categoria),
        indexable: true,
        lastSeen: { $gte: monopatinModelFreshFloor(today) },
      })
        .select({ _id: 0, slug: 1, lastSeen: 1 })
        .lean()
      modelos.forEach(({ slug, lastSeen }) => {
        urls.push({
          loc: `${MOVILIDAD_MODEL_HUBS[categoria]}/${slug}`,
          lastmod: lastSeen,
          changefreq: 'daily',
          priority: 0.6,
        })
      })
      if (modelos.length) console.log(`- ${categoria} model pages: ${modelos.length} routes`)
    }
  } catch (monopatinError) {
    complete = false
    console.warn('Failed to add movilidad model pages to sitemap:', monopatinError)
  } finally {
    await disconnectDbAfterPrerender()
  }

  // --- Per-branch pages: BCU feed, independently fallible -------------------
  // One URL per physical counter. Default locale only: the body (address, hours,
  // "cómo llegar") is Spanish prose about a Uruguayan street, so three locales
  // would be three URLs of the same content, same reasoning as the blog above.
  //
  // The slugs come from the SAME cached `/api/branches` route the pages and the
  // directory read, so the sitemap can never advertise a slug the page 404s.
  //
  // The /sucursales/<casa>/<departamento> pairs come from it too: that page 404s a
  // department where the casa has no branch in this feed, and `localData` (the
  // source these pairs used to come from) still listed ten such pairs on
  // 2026-10-20. Null when the feed is unavailable: the pairs then fall back to
  // localData below rather than leaving the sitemap.
  let branchLocationPairs: Set<string> | null = null
  try {
    const directory = await $fetch<{
      branches: BranchPage[]
      casas: Record<string, { bcu?: string }>
      quotesUsd?: string[]
      quotes?: Record<string, string[]>
    }>('/api/branches')
    const branches = directory?.branches ?? []
    // Sin `lastmod`: el cuerpo es dirección y horario, y nada en el feed fecha su último cambio.
    branches.forEach(branch => {
      urls.push({
        loc: `/sucursal/${branch.slug}`,
        changefreq: 'weekly',
        priority: 0.6,
      })
    })
    if (branches.length) console.log(`- Branch pages: ${branches.length} routes`)

    // First branch wins, in feed order: the page's canonical spells the department
    // the same way (`directoryBranches[0].dept`).
    if (branches.length) {
      const seenDepartments = new Set<string>()
      branchLocationPairs = new Set()
      for (const branch of branches) {
        if (!branch.origin || !branch.dept || !directory?.casas?.[branch.origin]) continue
        const key = `${branch.origin}|${deptKey(branch.dept)}`
        if (seenDepartments.has(key)) continue
        seenDepartments.add(key)
        branchLocationPairs.add(`${branch.origin}/${branch.dept.toLocaleLowerCase('es')}`)
      }
    }

    // Per-casa intent pages, gated by the SAME availability rule the route guard
    // uses. Submitting `/casa/x/telefono` for a casa with no published phone
    // would be submitting a guaranteed 404.
    const quotesUsd = new Set(directory?.quotesUsd ?? [])
    let intentCount = 0
    for (const [origin, casa] of Object.entries(directory?.casas ?? {})) {
      const own = branches.filter(branch => branch.origin === origin)
      const intents = intentsFor({
        branches: own,
        quotesUsd: quotesUsd.has(origin),
        hasBcu: Boolean(casa?.bcu),
        // The sitemap has no review store; `hasBcu`/branches already cover the
        // opiniones gate, and a rating can only widen it.
        hasRating: false,
        quotedCurrencies: directory?.quotes?.[origin] ?? [],
      })
      for (const intent of intents) {
        // Sólo las páginas de cotización cambian con las filas de hoy; horarios, teléfono y
        // opiniones salen de datos que no traen fecha.
        const quotesToday =
          intent === 'comprar-dolares' || intent === 'vender-dolares' || isCurrencyIntent(intent)
        urls.push({
          loc: `/casa/${origin}/${intent}`,
          changefreq: 'daily',
          priority: 0.7,
          ...(quotesToday ? { lastmod: today } : {}),
        })
        intentCount++
      }
    }
    if (intentCount) console.log(`- Casa intent pages: ${intentCount} routes`)
  } catch (branchError) {
    complete = false
    console.warn('Failed to add branch pages to sitemap:', branchError)
  }

  // --- API-derived routes: best effort --------------------------------------
  try {
    const response = await $fetch('https://api.cambio-uruguay.com')
    const data = response as Array<{ origin?: string; code?: string; type?: string }>

    let localData: Record<string, { departments?: string[] }> = {}
    try {
      localData = (await $fetch('https://api.cambio-uruguay.com/localData')) as typeof localData
    } catch (localDataError) {
      complete = false
      console.warn('Failed to fetch localData for sucursales routes:', localDataError)
      // Continue without sucursales routes if localData fails
    }

    const origins = new Set<string>()
    // Par casa/moneda → el último día con filas de ese par.
    const originCurrencyPairs = new Map<string, string>()
    // La moneda y el tipo llegan en MAYÚSCULA desde la base ("USD", "EBROU") y la ruta resuelve
    // con cualquier grafía, así que el sitemap venía declarando `/historico/brou/USD` mientras el
    // tráfico medido está en `/historico/brou/usd` (8.592 impresiones). Un sitemap que señala la
    // grafía que no rankea invita a Google a indexar las dos. La canónica es la minúscula, y
    // server/middleware/lowercase-routes.ts redirige la otra.
    const currencyPairOf = (item: { origin?: string; code?: string }): string | null =>
      item.origin && item.code && SITEMAP_CURRENCIES.has(item.code.toUpperCase())
        ? `${item.origin}/${item.code.toLocaleLowerCase('es')}`
        : null

    data.forEach(item => {
      if (!item.origin) return
      origins.add(item.origin)
      const pair = currencyPairOf(item)
      if (pair) originCurrencyPairs.set(pair, today)
      // El `type` NO va al sitemap, y eso se decidió midiendo. La ruta es
      // /historico/<casa>/<MONEDA>, así que meter el tipo en el segundo segmento
      // produce /historico/brou/billete: una página que responde 200 y se titula
      // "Brou BILLETE hoy: cotización y evolución" como si BILLETE fuera una
      // moneda. Son ~47 casas × 4 tipos × 3 idiomas de casi-duplicado, y en 28
      // días las trece que Google llegó a mostrar juntaron 88 impresiones y CERO
      // clics. Un sitemap que las declara le pide a Google que gaste rastreo en
      // eso en vez de en las páginas que sí convierten.
    })

    // Los pares que hoy todavía no tienen filas se toman de los últimos días, con la fecha del día
    // en que sí las tuvieron (ver HISTORICO_LOOKBACK_DAYS). Sólo los pares: el hub
    // `/historico/<casa>` contesta 404 sin filas de hoy, así que sigue atado a `origins`. Un día
    // sin filas el backend lo contesta con un 500 ("No results found"), que no es una falla de la
    // fuente: cada pedido tiene su propio catch y no marca la lista como incompleta.
    const previousDays = previousSitemapDays(HISTORICO_LOOKBACK_DAYS)
    const previousRows = await Promise.all(
      previousDays.map(day =>
        $fetch<Array<{ origin?: string; code?: string }>>(
          `https://api.cambio-uruguay.com/?date=${day}`,
          { timeout: 15000 }
        ).catch(() => [])
      )
    )
    previousDays.forEach((day, index) => {
      const rows = previousRows[index]
      if (!Array.isArray(rows)) return
      for (const item of rows) {
        const pair = currencyPairOf(item)
        if (pair && !originCurrencyPairs.has(pair)) originCurrencyPairs.set(pair, day)
      }
    })

    const sucursalesOrigins = new Set<string>()
    const sucursalesLocationPairs = new Set<string>()

    // Department slugs for the programmatic /dolar/:departamento pages. Built from
    // the union of all houses' departments, slugified the same way the page does
    // (lowercase, accent-stripped, spaces -> hyphens) so the routes resolve.
    const departmentSlugs = new Set<string>()
    const slugifyDepartment = (name: string): string =>
      name
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')

    Object.entries(localData).forEach(([origin, house]) => {
      sucursalesOrigins.add(origin)
      house.departments?.forEach(department => {
        // Pass the raw department — the sitemap serializer URL-encodes the loc
        // once. Pre-encoding here produced double-encoded URLs in the sitemap
        // (e.g. "TREINTA%2520Y%2520TRES"), which Google never indexed.
        // En minúscula por lo mismo que las monedas: el departamento llega en mayúscula
        // ("MONTEVIDEO") y las dos grafías respondían 200 autocanonizándose.
        if (!branchLocationPairs) {
          sucursalesLocationPairs.add(`${origin}/${department.toLocaleLowerCase('es')}`)
        }
        const deptSlug = slugifyDepartment(department)
        if (deptSlug) departmentSlugs.add(deptSlug)
      })
    })
    branchLocationPairs?.forEach(pair => sucursalesLocationPairs.add(pair))

    origins.forEach(origin => addUrlsForAllLocales(`/historico/${origin}`, 0.8, 'daily', today))
    originCurrencyPairs.forEach((lastmod, pair) =>
      addUrlsForAllLocales(`/historico/${pair}`, 0.7, 'daily', lastmod)
    )
    sucursalesOrigins.forEach(origin => addUrlsForAllLocales(`/sucursales/${origin}`, 0.8))
    sucursalesLocationPairs.forEach(pair => addUrlsForAllLocales(`/sucursales/${pair}`, 0.7))
    departmentSlugs.forEach(slug => addUrlsForAllLocales(`/dolar/${slug}`, 0.7, 'daily', today))
    // /casa/:origin ya NO va al sitemap: la ficha declara canónica a la página de marca de la casa,
    // /historico/:origin (ver utils/casaBrandPage.ts), y un sitemap que declara la URL no canónica
    // le contradice a Google la etiqueta. La excepción —una casa sin cotización hoy, cuya ficha se
    // queda canónica de sí misma— no tiene /historico/:origin y no compensa un caso aparte: la ficha
    // sigue enlazada desde la portada, la comparativa y la pizarra.

    // --- /precio/<slug>: un articulo del SIPC por pagina --------------------
    // Los precios viven en la Mongo del BACKEND, no en la del app, asi que esto
    // va por la API publica y no por un modelo como el resto de este archivo.
    // Solo entran los articulos con muestra suficiente: uno que casi ningun
    // local declara tiene su pagina (alguien puede llegar por un enlace) pero
    // se declara noindex, y mandar al sitemap una URL noindex es pedirle a
    // Google que ignore lo que le acabamos de ofrecer.
    let precioArticleSlugs = 0
    try {
      const apiBase = useRuntimeConfig().apiBaseServer
      const catalogue = await $fetch<{
        day?: unknown
        articles?: Array<{ name: string; n?: number }>
      }>(`${apiBase}/precios/articles`, { timeout: 15000 })
      // El dia del relevamiento del SIPC que trae el propio catalogo, no el de hoy: el job corre
      // a las 03:12 UTC y un dia sin relevamiento deja los precios como estaban.
      const precioLastmod = isSitemapDay(catalogue?.day) ? catalogue.day : undefined
      for (const article of catalogue?.articles ?? []) {
        if ((article.n ?? 0) < PRECIOS_MIN_OBSERVATIONS) continue
        const slug = preciosSlug(article.name)
        if (!slug) continue
        addUrlsForAllLocales(`/precio/${slug}`, 0.6, 'daily', precioLastmod)
        precioArticleSlugs++
      }
    } catch (error) {
      complete = false
      // Un catalogo caido recorta el sitemap, no lo rompe.
      console.warn('[sitemap] no se pudo listar los articulos de precios:', error)
    }

    // --- /supermercado/<slug>: un local del SIPC por pagina ------------------
    // Solo espanol (el cuerpo son precios de gondola de un local uruguayo, como autos y motos) y
    // solo los locales que la pagina declara indexables: al menos 30 precios de las ultimas dos
    // semanas (`STORE_PAGE_MIN_FRESH` en classes/precios/storePage.ts). Un local que casi no
    // declara tiene su pagina, noindex, y no se ofrece aca.
    let precioStorePages = 0
    try {
      const apiBase = useRuntimeConfig().apiBaseServer
      const index = await $fetch<{
        day?: unknown
        stores?: Array<{ id: number; name: string; department?: string; indexable?: boolean }>
      }>(`${apiBase}/precios/store-index`, { timeout: 15000 })
      const storeLastmod = isSitemapDay(index?.day) ? index.day : undefined
      for (const store of Array.isArray(index?.stores) ? index.stores : []) {
        if (!store?.indexable) continue
        const path = preciosStorePath(store)
        if (!path) continue
        urls.push({
          loc: path,
          changefreq: 'daily',
          priority: 0.5,
          ...(storeLastmod ? { lastmod: storeLastmod } : {}),
        })
        precioStorePages++
      }
    } catch (error) {
      complete = false
      console.warn('[sitemap] no se pudo listar los locales de precios:', error)
    }

    console.log(
      `Generated ${urls.length} sitemap URLs:`,
      `\n- Static + catalogue: ${staticCount} URLs`,
      `\n- Historico origins: ${origins.size} routes`,
      `\n- Historico currency pairs: ${originCurrencyPairs.size} routes`,
      `\n- Sucursales origins: ${sucursalesOrigins.size} routes`,
      `\n- Sucursales location pairs: ${sucursalesLocationPairs.size} routes`,
      `\n- Dolar department pages: ${departmentSlugs.size} routes`,
      `\n- Precio article pages: ${precioArticleSlugs} routes`,
      `\n- Precio store pages: ${precioStorePages} routes`,
      `\n- Cotizacion currency pages: ${currencySlugs.length} routes`,
      `\n- Casa pages: ${sucursalesOrigins.size} routes`,
      `\n- Total across ${CORE_LOCALES.length + EXTRA_LOCALES.length} locales: ${urls.length} URLs`
    )
  } catch (error) {
    complete = false
    console.error('Error adding API-derived sitemap URLs:', error)
    console.error(`Serving the ${urls.length} static URLs without live data.`)
  }

  // Se avisa ACÁ y no en el handler: con `swr` la reconstrucción corre por detrás mientras se
  // sirve la foto guardada, y ése es justo el caso de un bloque que falla para siempre. Los
  // `console.warn` de cada bloque dicen cuál fue.
  if (!complete) console.warn('[sitemap] fuente incompleta: esta corrida no se guarda')

  return { urls, complete }
}

/**
 * La lista se arma UNA vez cada media hora y la comparten los 56 sitemaps hijos y los dos workers.
 *
 * El módulo arma cada hijo con su propia caché (`defineCachedFunction` con TTL fijo) y en cada
 * reconstrucción vuelve a pedir esta fuente, que tardaba 9–20 s medida en producción
 * (2026-11-20): 56 hijos eran 56 fotos distintas, tomadas a distinta hora. Así el sitemap rumano,
 * armado a las 04:00 UTC, seguía listando dos páginas de equipar que el español de las 04:34 ya
 * no tenía, y cada archivo estampaba su propio instante como `lastmod`.
 *
 * `base: 'sitemap'` es el montaje en disco que ya usa el módulo (`runtimeCacheStorage`,
 * `.data/sitemap`): una sola foto para los dos workers, que sobrevive al deploy (el `integrity`
 * de Nitro la invalida cuando cambia el código). Una corrida con algún bloque caído se sirve pero
 * NO se guarda (`validate`): una caída no puede fijar media hora de lista recortada, y mientras
 * tanto `swr` sigue sirviendo la última completa, pero nunca una de más de
 * SITEMAP_SOURCE_MAX_STALE_MS (`validate` corre también al leer, con el `mtime` guardado; al
 * escribir Nitro ya le puso el instante actual).
 */
export function isUsableSitemapSource(
  entry: { value?: { complete?: boolean }; mtime?: number },
  now: number = Date.now()
): boolean {
  return entry.value?.complete === true && now - (entry.mtime ?? 0) < SITEMAP_SOURCE_MAX_STALE_MS
}

const cachedSitemapUrls = defineCachedFunction(buildSitemapUrls, {
  name: 'sitemap-source-urls',
  base: 'sitemap',
  getKey: () => 'all',
  maxAge: 30 * 60,
  swr: true,
  validate: entry => isUsableSitemapSource(entry),
})

// Devuelve la LISTA, no el objeto: sync_rag_index.ts y scripts/check-og-images.mjs la leen así.
export default defineEventHandler(async () => {
  const { urls, complete } = await cachedSitemapUrls()
  // Sólo llega acá recortada si no había una foto completa de menos de seis horas.
  if (!complete) console.warn('[sitemap] sin foto completa vigente: se sirve recortada')
  return urls
})
