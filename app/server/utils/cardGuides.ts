// «Cómo sacar la tarjeta X»: una guía por cada tarjeta con ficha propia, las 9 de débito de
// /tarjetas-de-debito-uruguay/<tarjeta> y los 23 programas de crédito de
// /tarjetas-de-credito-uruguay/<programa>.
//
// Los datos vienen del relevamiento del 1/12/2026 sobre las páginas OFICIALES de cada emisor
// (formularios, preguntas frecuentes, cartillas y tarifarios en PDF, fichas de las tiendas de
// aplicaciones). Cada dato llevaba una cita literal y un script independiente volvió a bajar cada
// URL y encontró la cita; después cada texto se leyó contra su cita y se reescribió o descartó lo
// que decía más que ella. Las citas y el registro de cada cambio viven en
// docs/app/data/card-guides-research.json; acá llega sólo lo que se publica (`server/data/
// cardGuides.json`), con la URL de donde salió cada dato.
//
// Vive del lado del servidor a propósito: son ~100 KB de texto que la página pide de a una guía por
// `/api/card-guides/<slug>`, en vez de viajar enteros en el bundle del navegador.
//
// Módulo PURO (imports relativos, sin auto-imports de Nitro) para que vitest lo cargue directo.

import raw from '../data/cardGuides.json'
import {
  BRAND_SUFFIX,
  dateLabel,
  fitDescription,
  fitTitle,
  MAX_DESCRIPTION,
  MAX_TITLE,
} from '../../utils/entityPages'
import { cardGuidePath, ENTITY_PAGE_ROUTES } from '../../utils/entityPageSlugs'
import { activeIncident, sinkIncidents } from '../../utils/issuerIncidents'

export type CardGuideKind = 'debito' | 'credito'
export type CardGuideChannelType = 'online' | 'app' | 'sucursal' | 'telefono' | 'whatsapp'

/** Un dato publicado y la página oficial de donde salió. */
export interface CardGuideFact {
  text: string
  url: string
}

/** Una vía para pedir la tarjeta: `href` es donde la persona empieza (formulario, app, buscador). */
export interface CardGuideChannel extends CardGuideFact {
  type: CardGuideChannelType
  label: string
  href: string
}

export interface CardGuideStep extends CardGuideFact {
  title: string
}

export interface CardGuideCost {
  label: string
  value: string
  url: string
}

export interface CardGuide {
  /** Id del catálogo (`utils/debitCards.ts` o `utils/cardRewards.ts`). */
  id: string
  /** El mismo slug que la ficha: /como-sacar-tarjeta/<slug>. */
  slug: string
  kind: CardGuideKind
  /** Nombre corto, el de las listas. */
  name: string
  /** Lo que sigue a «Cómo sacar la tarjeta» en el H1. */
  heading: string
  /** El emisor como lo nombra el relevamiento. */
  issuer: string
  /** El emisor en la prosa («Lo que el BROU no publica»). */
  issuerShort: string
  officialSite: string
  /** El párrafo que contesta antes que cualquier sección, escrito sólo con los datos de abajo. */
  summary: string
  /** Dominios del emisor (y de sus socios) a los que pueden apuntar los botones. */
  domains: string[]
  eligibility: CardGuideFact[]
  channels: CardGuideChannel[]
  steps: CardGuideStep[]
  costs: CardGuideCost[]
  timing: CardGuideFact | null
  /** Lo que se buscó en el sitio del emisor y no está publicado. */
  notFound: string[]
  /** Fecha del relevamiento, `AAAA-MM-DD`. */
  checkedOn: string
  /** La ficha de la tarjeta en el ranking. */
  fichaPath: string
}

/** Tiendas de aplicaciones y WhatsApp: los únicos dominios fuera del emisor que un botón puede abrir. */
export const CARD_GUIDE_PLATFORM_HOSTS: readonly string[] = Object.freeze([
  'play.google.com',
  'apps.apple.com',
  'itunes.apple.com',
  'wa.me',
  'api.whatsapp.com',
])

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const inner of Object.values(value)) deepFreeze(inner)
    Object.freeze(value)
  }
  return value
}

export const CARD_GUIDES: readonly CardGuide[] = deepFreeze(raw as CardGuide[])

const BY_SLUG = new Map(CARD_GUIDES.map(guide => [guide.slug, guide]))

export function cardGuideBySlug(slug: string): CardGuide | undefined {
  return BY_SLUG.get(slug)
}

/** El orden de los botones: el formulario en línea primero, la sucursal al final. */
const CHANNEL_ORDER: Record<CardGuideChannelType, number> = {
  online: 0,
  app: 1,
  whatsapp: 2,
  telefono: 3,
  sucursal: 4,
}

const CHANNEL_WORD: Record<CardGuideChannelType, string> = {
  online: 'online',
  app: 'app',
  whatsapp: 'WhatsApp',
  telefono: 'teléfono',
  sucursal: 'sucursal',
}

/** «el BROU» → «del BROU»; «Itaú» → «de Itaú». */
function deIssuer(issuer: string): string {
  return issuer.startsWith('el ') ? `del ${issuer.slice(3)}` : `de ${issuer}`
}

/** Por dónde se pide, sin repetir y en el orden de los botones. */
function channelWords(channels: readonly CardGuideChannel[]): string[] {
  return [...new Set(sortedChannels(channels).map(channel => CHANNEL_WORD[channel.type]))]
}

/** `['online', 'app', 'sucursal']` → `online, app o sucursal`. */
function joinOr(words: string[]): string {
  if (words.length <= 1) return words.join('')
  return `${words.slice(0, -1).join(', ')} o ${words[words.length - 1]}`
}

export function cardGuideHeading(guide: CardGuide): string {
  return `Cómo sacar la tarjeta ${guide.heading}`
}

/** El `<title>` sin la marca: el escalón más rico que entra en el presupuesto. */
export function cardGuideTitle(guide: CardGuide): string {
  return fitTitle([
    `${cardGuideHeading(guide)}: requisitos`,
    cardGuideHeading(guide),
    `Cómo sacar la ${guide.name}`,
    `Cómo sacar la ${guide.heading}`,
  ])
}

export function cardGuideDescription(guide: CardGuide): string {
  const ways = joinOr(channelWords(guide.channels))
  const tarda = guide.timing ? ', cuánto cuesta y cuánto tarda' : ' y cuánto cuesta'
  const de = deIssuer(guide.issuerShort)
  return fitDescription([
    `${cardGuideHeading(guide)}: quién la puede pedir, dónde (${ways})${tarda}, con enlaces a las páginas oficiales ${de}.`,
    `${cardGuideHeading(guide)}: quién la puede pedir, dónde${tarda}, con enlaces a las páginas oficiales ${de}.`,
    `${cardGuideHeading(guide)}: requisitos, dónde se pide y cuánto cuesta, con enlaces oficiales.`,
  ])
}

export function sortedChannels(channels: readonly CardGuideChannel[]): CardGuideChannel[] {
  return [...channels].sort((a, b) => CHANNEL_ORDER[a.type] - CHANNEL_ORDER[b.type])
}

/** `https://www.itau.com.uy/inst/tarjetaVolar.html` → `itau.com.uy/inst/tarjetaVolar.html`. */
export function sourceLabel(url: string): string {
  const parsed = new URL(url)
  const host = parsed.hostname.replace(/^www\./, '')
  const path = decodeURIComponent(parsed.pathname).replace(/\/$/, '')
  const file = path.split('/').pop() ?? ''
  // Un PDF se reconoce por su nombre de archivo; una página, por su ruta corta.
  if (/\.pdf$/i.test(file)) return `${host} · ${file}`
  const shown = path.length > 48 ? `…${path.slice(-46)}` : path
  return `${host}${shown}`
}

export interface CardGuideLink {
  to: string
  label: string
}

/** Lo que la página necesita, ya armado: la guía, sus metadatos y los enlaces. */
export interface CardGuidePage {
  guide: Omit<CardGuide, 'domains'>
  heading: string
  title: string
  description: string
  issuerShort: string
  checkedLabel: string
  sources: Array<{ url: string; label: string }>
  rankingPath: string
  rankingLabel: string
  siblings: CardGuideLink[]
}

/** El id de la guía es el del emisor en todos los catálogos. */
const issuerIdOfGuide = (guide: CardGuide): string => guide.id

export function cardGuidePage(slug: string): CardGuidePage | undefined {
  const guide = cardGuideBySlug(slug)
  if (!guide) return undefined
  const { domains: _domains, ...shipped } = guide
  const family = guide.kind === 'debito' ? 'tarjetas-de-debito' : 'tarjetas-de-credito'
  const urls = [
    ...guide.channels.map(channel => channel.url),
    ...guide.eligibility.map(fact => fact.url),
    ...guide.steps.map(fact => fact.url),
    ...guide.costs.map(fact => fact.url),
    ...(guide.timing ? [guide.timing.url] : []),
  ]
  return {
    guide: { ...shipped, channels: sortedChannels(guide.channels) },
    heading: cardGuideHeading(guide),
    title: cardGuideTitle(guide),
    description: cardGuideDescription(guide),
    issuerShort: guide.issuerShort,
    checkedLabel: dateLabel(guide.checkedOn),
    sources: [...new Set(urls)].map(url => ({ url, label: sourceLabel(url) })),
    rankingPath: ENTITY_PAGE_ROUTES[family].index,
    rankingLabel: ENTITY_PAGE_ROUTES[family].label,
    siblings: sinkIncidents(CARD_GUIDES, issuerIdOfGuide)
      .filter(other => other.kind === guide.kind && other.slug !== slug)
      .map(other => ({ to: cardGuidePath(other.slug), label: other.name })),
  }
}

/** Una fila del índice /como-sacar-tarjeta. */
export interface CardGuideSummary {
  slug: string
  kind: CardGuideKind
  name: string
  issuer: string
  path: string
  fichaPath: string
  /** Por dónde se pide, en el orden de los botones: «online», «app», «sucursal»… */
  ways: string[]
  /** El renglón de su incidente, si tiene uno activo: va en la tarjeta y la deja al final. */
  incident?: string
}

export function cardGuideSummaries(): CardGuideSummary[] {
  return sinkIncidents(CARD_GUIDES, issuerIdOfGuide).map(guide => ({
    slug: guide.slug,
    kind: guide.kind,
    name: guide.name,
    issuer: guide.issuerShort.replace(/^el /, ''),
    path: cardGuidePath(guide.slug),
    fichaPath: guide.fichaPath,
    ways: channelWords(guide.channels),
    incident: activeIncident(issuerIdOfGuide(guide))?.short,
  }))
}

/** Los topes contra los que se arman título y descripción, re-exportados para el test. */
export const CARD_GUIDE_LIMITS = Object.freeze({ MAX_TITLE, MAX_DESCRIPTION, BRAND_SUFFIX })
