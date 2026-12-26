// El SEO y los vecinos de /apps-hechas-en-uruguay/<slug>: título y descripción dentro de los
// presupuestos del repo (60 con « | Cambio Uruguay», 155), el JSON-LD y las fichas relacionadas.
// Módulo puro para que lo cargue vitest.
import {
  type HechaEnUyPublic,
  type HechaEnUySteamInfo,
  hechasEnUySteamUrl,
  hechasEnUyStudio,
} from './appsHechasEnUruguay'
import type { PhotoViewerMedia } from './photoViewer'
import { usefulAppsLongDate } from './usefulAppsStores'

/** 60 de presupuesto − 17 de « | Cambio Uruguay». */
export const FICHA_TITLE_MAX = 43
export const FICHA_DESCRIPTION_MAX = 155

function cutAtWord(text: string, max: number, ellipsis: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const room = max - ellipsis.length
  const cut = clean.slice(0, room + 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > room * 0.5 ? cut.slice(0, lastSpace) : clean.slice(0, room)).replace(/[\s,;:.—-]+$/, '')}${ellipsis}`
}

/**
 * La frase corta de la app para leerse SOLA (bajada del H1, título): sin el «que» con que se escribe
 * para encadenarse en la lista («Subtitio, que traduce subtítulos con IA»).
 */
export function fichaTagline(app: Pick<HechaEnUyPublic, 'tagline'>): string {
  return app.tagline.trim().replace(/^que\s+/i, '')
}

/**
 * El título: la primera candidata que ENTRA ENTERA en 43 caracteres, nunca una frase cortada a la
 * mitad («Python Social Auth: una biblioteca de»). Nombre + frase corta; el nombre sin lo que sigue
 * a «:» + frase; nombre + «qué es y cómo funciona», que es lo que contesta la página; y, si nada
 * entra, el nombre corto.
 */
export function fichaTitle(app: Pick<HechaEnUyPublic, 'name' | 'tagline'>): string {
  const name = app.name.trim()
  const short = name.split(':')[0]!.trim()
  const tag = fichaTagline(app)
  const candidates = [
    `${name}: ${tag}`,
    `${short}: ${tag}`,
    `${name}: qué es y cómo funciona`,
    `${short}: qué es y cómo funciona`,
    name,
  ]
  return candidates.find(c => c.length <= FICHA_TITLE_MAX) ?? cutAtWord(short, FICHA_TITLE_MAX, '')
}

/** El resumen de la app, cortado en palabra con «…» si pasa de 155. */
export function fichaDescription(app: Pick<HechaEnUyPublic, 'what'>): string {
  return cutAtWord(app.what, FICHA_DESCRIPTION_MAX, '…')
}

type LdType = 'WebApplication' | 'MobileApplication' | 'SoftwareApplication'

export function fichaLdType(app: Pick<HechaEnUyPublic, 'platforms' | 'android' | 'ios'>): LdType {
  if (app.platforms.some(platform => !['web', 'android', 'ios'].includes(platform)))
    return 'SoftwareApplication'
  return app.android || app.ios ? 'MobileApplication' : 'WebApplication'
}

const LD_CATEGORY: Record<string, string> = {
  transporte: 'TravelApplication',
  plata: 'FinanceApplication',
  salidas: 'EntertainmentApplication',
  deporte: 'SportsApplication',
  'dia-a-dia': 'LifestyleApplication',
  herramientas: 'UtilitiesApplication',
  juegos: 'GameApplication',
  negocios: 'BusinessApplication',
  'codigo-abierto': 'DeveloperApplication',
}

const OS: Record<string, string> = {
  web: 'Web',
  android: 'Android',
  ios: 'iOS',
  windows: 'Windows',
  mac: 'macOS',
  linux: 'Linux',
  consola: 'Consola',
  biblioteca: 'Python, JavaScript',
  api: 'Web',
}

/**
 * El nodo de la app para el @graph de la ficha (las migas las escribe la página, donde el contrato
 * de SEO las busca). `offers` SÓLO cuando el proyecto publica que es gratis o de código abierto
 * (precio 0); nunca `aggregateRating`: no hay calificación propia y copiar la de una tienda no corresponde.
 */
export function fichaAppNode(
  app: HechaEnUyPublic,
  canonical: string,
  siteUrl: string
): Record<string, unknown> {
  const desktop = app.shots.find(s => s.kind === 'desktop') ?? app.shots[0]
  const node: Record<string, unknown> = {
    '@type': fichaLdType(app),
    '@id': `${canonical}#app`,
    name: app.name,
    description: app.what,
    applicationCategory: LD_CATEGORY[app.category] ?? 'UtilitiesApplication',
    operatingSystem: [...new Set(app.platforms.map(p => OS[p] ?? 'Web'))].join(', '),
    url: app.url ?? canonical,
    mainEntityOfPage: canonical,
    inLanguage: 'es',
  }
  const image = app.steamInfo?.coverUrl ?? (desktop ? `${siteUrl}${desktop.src}` : null)
  if (image) node.image = image
  const studio = hechasEnUyStudio(app)
  if (studio) node.publisher = { '@type': 'Organization', name: studio }
  if (app.priceKind === 'gratis' || app.priceKind === 'codigo-abierto') {
    node.offers = { '@type': 'Offer', price: 0, priceCurrency: 'UYU' }
  }
  return node
}

export type FichaNeighbour = Pick<HechaEnUyPublic, 'id' | 'name' | 'tagline'>

/** La ficha y sus vecinas: lo que sirve /api/apps-hechas/<slug>. */
export type FichaResponse = HechaEnUyPublic & { related: FichaNeighbour[] }

/**
 * Hasta `n` fichas vecinas, sin la propia: del mismo estudio primero, después del mismo género o
 * categoría y, si no alcanzan, otras. Un juego sólo lleva a juegos y una app sólo a apps.
 */
export function fichaRelated(
  app: HechaEnUyPublic,
  items: readonly HechaEnUyPublic[],
  n = 4
): FichaNeighbour[] {
  const isGame = app.category === 'juegos'
  const studio = hechasEnUyStudio(app)
  const distance = (item: HechaEnUyPublic) => {
    if (studio && hechasEnUyStudio(item) === studio) return 0
    return (isGame ? item.genre === app.genre : item.category === app.category) ? 1 : 2
  }
  return items
    .filter(item => item.id !== app.id && (item.category === 'juegos') === isGame)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, n)
    .map(({ id, name, tagline }) => ({ id, name, tagline }))
}

const QUARTERS = ['primer', 'segundo', 'tercer', 'cuarto']

/**
 * «Salió el 28 de julio de 2014», «Sale en 2027»: con la precisión que publicó el estudio. '' si no
 * hay fecha.
 */
export function fichaReleaseLine(
  info: Pick<HechaEnUySteamInfo, 'state' | 'releaseDate' | 'releasePrecision'>
): string {
  const upcoming = info.state === 'proximamente'
  if (!info.releaseDate) return upcoming ? 'Todavía no tiene fecha de salida en Steam.' : ''
  const [year, month] = info.releaseDate.split('-') as [string, string]
  const long = usefulAppsLongDate(info.releaseDate)
  const when: Record<NonNullable<typeof info.releasePrecision>, string> = {
    dia: `el ${long}`,
    mes: `en ${long.replace(/^\d+ de /, '')}`,
    trimestre: `en el ${QUARTERS[Math.floor((Number(month) - 1) / 3)]} trimestre de ${year}`,
    anio: `en ${year}`,
  }
  const verb = upcoming
    ? 'Sale'
    : info.state === 'acceso-anticipado'
      ? 'En acceso anticipado: salió'
      : 'Salió'
  return `${verb} ${when[info.releasePrecision ?? 'dia']} en Steam.`
}

/**
 * Las imágenes de la ficha para el visor a pantalla completa, en el orden en que la página las
 * dibuja: las de Steam si las hay (el archivo grande, no la miniatura de 600 px) y, si no, la captura
 * de escritorio y la del celular.
 */
export function appsHechasViewerPhotos(
  app: Pick<HechaEnUyPublic, 'name' | 'source' | 'steam' | 'shots'>,
  steamImages: ReadonlyArray<{ src: string; alt: string }>
): PhotoViewerMedia[] {
  if (steamImages.length)
    return steamImages.map(({ src, alt }) => ({
      url: src.replace(/\.600x338(?=\.jpg)/, ''),
      alt,
      sourceName: 'Steam',
      sourceUrl: app.steam ? hechasEnUySteamUrl(app.steam.id) : app.source,
    }))
  return (['desktop', 'mobile'] as const).flatMap(kind => {
    const shot = app.shots.find(item => item.kind === kind)
    return shot
      ? [{ url: shot.src, alt: shot.alt, sourceName: app.name, sourceUrl: app.source }]
      : []
  })
}
