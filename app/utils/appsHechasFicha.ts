// El SEO y los vecinos de /apps-hechas-en-uruguay/<slug>: título y descripción dentro de los
// presupuestos del repo (60 con « | Cambio Uruguay», 155), el JSON-LD y las fichas relacionadas.
// Módulo puro para que lo cargue vitest.
import type { HechaEnUyPublic } from './appsHechasEnUruguay'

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

/** «FirmaUY: para firmar con la cédula desde la terminal», cortado en palabra; si no entra, el nombre solo. */
export function fichaTitle(app: Pick<HechaEnUyPublic, 'name' | 'tagline'>): string {
  const name = app.name.trim()
  if (name.length >= FICHA_TITLE_MAX - 8) return cutAtWord(name, FICHA_TITLE_MAX, '')
  return cutAtWord(`${name}: ${app.tagline.trim()}`, FICHA_TITLE_MAX, '')
}

/** El resumen de la app, cortado en palabra con «…» si pasa de 155. */
export function fichaDescription(app: Pick<HechaEnUyPublic, 'what'>): string {
  return cutAtWord(app.what, FICHA_DESCRIPTION_MAX, '…')
}

type LdType = 'WebApplication' | 'MobileApplication' | 'SoftwareApplication'

export function fichaLdType(app: Pick<HechaEnUyPublic, 'platforms' | 'android' | 'ios'>): LdType {
  if (app.android || app.ios) return 'MobileApplication'
  if (app.platforms.includes('biblioteca') || app.platforms.includes('api'))
    return 'SoftwareApplication'
  return 'WebApplication'
}

const LD_CATEGORY: Record<string, string> = {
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
  if (desktop) node.image = `${siteUrl}${desktop.src}`
  if (app.publisher) node.publisher = { '@type': 'Organization', name: app.publisher.split(',')[0] }
  if (app.priceKind === 'gratis' || app.priceKind === 'codigo-abierto') {
    node.offers = { '@type': 'Offer', price: 0, priceCurrency: 'UYU' }
  }
  return node
}

/** Hasta `n` fichas de la misma categoría, sin la propia; si no alcanzan, completa con otras. */
export function fichaRelated<T extends Pick<HechaEnUyPublic, 'id' | 'category'>>(
  app: T,
  items: readonly T[],
  n = 4
): T[] {
  const others = items.filter(item => item.id !== app.id)
  const same = others.filter(item => item.category === app.category)
  const rest = others.filter(item => item.category !== app.category)
  return [...same, ...rest].slice(0, n)
}
