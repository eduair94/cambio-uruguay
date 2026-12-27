// The page of one money app, /apps-economia-uruguay/<slug>: what it is for, how to start, what it
// costs, who answers when it does not open and how to tell it from a fake one. PURE module: no Vue or
// Nuxt, relative imports only. The facts are read on the server (`server/utils/moneyAppPages.ts`).

import type { ContentPageMeta, PageLink } from './contentPage'
import { fitDescription, fitTitle, lowerFirst, type EntityLink } from './entityPages'
import type { FaqItem } from './faqAnswers'
import { activeIncident, sinkIncidents } from './issuerIncidents'
import {
  MONEY_APP_PAGES,
  MONEY_APPS_PATH,
  moneyAppPagePath,
  type MoneyAppPageRef,
} from './moneyAppPageSlugs'
import type { UsefulApp } from './usefulApps'
import type { UsefulAppsAppFacts } from './usefulAppsStores'

/** One published fact and the official page it was read on. */
export interface SourcedText {
  readonly text: string
  readonly url: string
  /** The page of the half of the text that `url` does not say. */
  readonly also?: { readonly url: string }
}

export type SupportType = 'phone' | 'whatsapp' | 'email' | 'web' | 'chat' | 'branch'

export interface SupportChannel {
  readonly type: SupportType
  readonly label: string
  readonly value: string
  readonly hours?: string
  readonly url: string
}

export interface MoneyAppFacts {
  readonly id: string
  /** Day the official pages were read, YYYY-MM-DD. */
  readonly checkedOn: string
  readonly company: SourcedText
  readonly regulator: SourcedText | null
  readonly cost: SourcedText | null
  readonly signup: ReadonlyArray<SourcedText & { readonly title: string }>
  readonly support: readonly SupportChannel[]
  /** What to do when the card or the phone is lost or stolen. */
  readonly block: SourcedText | null
  readonly limits: SourcedText | null
  /** Usual problems, with the issuer's own answer. */
  readonly trouble: ReadonlyArray<{ readonly q: string; readonly a: string; readonly url: string }>
}

/** The issuer's card in our debit ranking, in the three lines the page shows. */
export interface MoneyAppCard {
  readonly name: string
  readonly path: string
  readonly rank: number
  readonly of: number
  readonly score: number
  /** What a US$ 50 purchase abroad costs on top, already written. */
  readonly abroad: string
}

export interface MoneyAppPagePayload {
  readonly page: MoneyAppPageRef
  readonly app: UsefulApp
  readonly facts: MoneyAppFacts
  readonly stores: UsefulAppsAppFacts | null
  /** Day the stores were read; null when the weekly job has nothing. */
  readonly storesReadAt: string | null
  readonly card: MoneyAppCard | null
  /** Other pages of the site about this issuer. */
  readonly links: readonly EntityLink[]
}

const SUPPORT_ICON: Readonly<Record<SupportType, string>> = {
  phone: 'mdi-phone-outline',
  whatsapp: 'mdi-whatsapp',
  email: 'mdi-email-outline',
  web: 'mdi-web',
  chat: 'mdi-message-text-outline',
  branch: 'mdi-store-marker-outline',
}

/** Where a tap on a support channel leads: a call, a chat, a mail, or the page that explains it. */
export function supportHref(channel: SupportChannel): string {
  const digits = channel.value.replace(/\D/g, '')
  // The short lines of the banks have three digits, and some write the country as «(+598)».
  if (channel.type === 'phone' && digits.length >= 3) {
    return `tel:${/^\s*\(?\+/.test(channel.value) ? '+' : ''}${digits}`
  }
  if (channel.type === 'whatsapp' && digits.length >= 8) {
    // A mobile as published here, 09x xxx xxx, is 598 9x xxx xxx for WhatsApp.
    return `https://wa.me/${digits.startsWith('598') ? digits : `598${digits.replace(/^0/, '')}`}`
  }
  if (channel.type === 'email' && channel.value.includes('@')) return `mailto:${channel.value}`
  return /^https:\/\//.test(channel.value) ? channel.value : channel.url
}

export interface SupportRow {
  readonly icon: string
  readonly label: string
  readonly value: string
  readonly hours?: string
  readonly href: string
  readonly external: boolean
}

export function supportRows(facts: MoneyAppFacts): SupportRow[] {
  return facts.support.map(channel => {
    const href = supportHref(channel)
    return {
      icon: SUPPORT_ICON[channel.type],
      label: channel.label,
      value: /^https?:\/\//.test(channel.value) ? new URL(channel.value).hostname : channel.value,
      ...(channel.hours ? { hours: channel.hours } : {}),
      href,
      external: href.startsWith('https://'),
    }
  })
}

/** The best rated store first, so the page opens with the figure that has more votes behind it. */
export function storeStats(stores: UsefulAppsAppFacts | null) {
  return (['android', 'ios'] as const).flatMap(store => {
    const read = stores?.[store]
    if (read?.status !== 'ok' || read.rating === null || !read.ratingCount) return []
    return [
      {
        store: store === 'android' ? 'Google Play' : 'App Store',
        rating: read.rating,
        votes: read.ratingCount,
        installs: read.installs,
        updated: read.updated,
      },
    ]
  })
}

/** The other apps of its kind, the ones with an open incident last. */
export function siblingApps(page: MoneyAppPageRef, limit = 5): PageLink[] {
  return sinkIncidents(
    MONEY_APP_PAGES.filter(other => other.group === page.group && other.id !== page.id),
    other => other.id
  )
    .slice(0, limit)
    .map(other => ({ to: moneyAppPagePath(other.slug), label: other.name }))
}

/** What an incident changes in the texts: its own, or the one of the account the app signs in with. */
function incidentTexts(page: MoneyAppPageRef) {
  const incident = activeIncident(page.id)
  if (!incident) return undefined
  if (incident.issuerId !== page.id) {
    return {
      short: `Entra con la cuenta de ${incident.issuerName}: ${lowerFirst(incident.short)}`,
      ask: 'Qué hacer si no te deja entrar.',
      lead: `Entra con la cuenta de ${incident.issuerName}, que tiene un incidente. Mientras dure, puede no dejarte entrar.`,
    }
  }
  return {
    short: incident.short,
    ask: 'Qué funciona, qué no y qué hacer si ya sos cliente.',
    lead:
      incident.status === 'open'
        ? 'Hoy no funciona con normalidad. Acá está qué anda, qué no y a quién llamar.'
        : 'Volvió después de un incidente. Acá está cómo sigue y a quién llamar.',
  }
}

function faqs({ page, app, facts }: MoneyAppPagePayload): FaqItem[] {
  const incident = activeIncident(page.id)
  const developers = [...new Set([app.android?.developer, app.ios?.developer])].filter(Boolean)
  return [
    ...facts.trouble.map((item, index) => ({
      id: `problema-${index + 1}`,
      question: item.q,
      answer: item.a,
    })),
    {
      id: 'app-verdadera',
      question: `¿Cómo sé que la app de ${page.name} es la verdadera?`,
      answer: `${incident ? 'En la tienda, mirá' : 'Bajala desde los botones de esta página o buscala en la tienda y mirá'} quién la publica: tiene que decir ${developers.map(name => `«${name}»`).join(' en Google Play y ')}${developers.length > 1 ? ' en el App Store' : ''}. ${page.name} no necesita que instales nada desde un enlace que te llegó por SMS o por WhatsApp.`,
    },
    {
      id: 'quien-esta-detras',
      question: `¿Quién está detrás de ${page.name}?`,
      answer: [facts.company.text, facts.regulator?.text].filter(Boolean).join(' '),
    },
  ]
}

export function moneyAppPageMeta(payload: MoneyAppPagePayload): ContentPageMeta {
  const { page, app, facts, links } = payload
  const incident = incidentTexts(page)
  const phone = facts.support.find(channel => channel.type === 'phone')
  const title = fitTitle(
    incident
      ? [`App de ${page.name}: qué funciona hoy`, `App de ${page.name}`]
      : [
          phone && `App de ${page.name}: qué hace y teléfono`,
          `App de ${page.name}: qué hace y ayuda`,
          `App de ${page.name}: para qué sirve`,
          `App de ${page.name}`,
        ]
  )
  const what = app.summary.replace(/\.$/, '')
  const description = fitDescription(
    [
      incident && `${incident.short} ${incident.ask}`,
      `${what}. Cómo empezar, ${facts.cost ? 'cuánto cuesta ' : ''}y ${phone ? 'a quién llamar' : 'dónde pedir ayuda'} si no anda.`,
      `${what}. Cómo empezar y contacto.`,
      `${what}.`,
    ].map(text => (text && text.length <= 155 ? text : undefined))
  )

  const cited = new Map<string, { label: string; url: string }>()
  const cite = (label: string, url: string) => {
    if (!cited.has(url)) cited.set(url, { label, url })
  }
  const citeFact = (label: string, fact: SourcedText) => {
    cite(label, fact.url)
    if (fact.also) cite(label, fact.also.url)
  }
  cite(`${page.name}: sitio oficial`, app.source)
  cite(`${page.name}: quién es`, facts.company.url)
  if (facts.regulator) cite('Banco Central del Uruguay', facts.regulator.url)
  if (facts.cost) cite(`${page.name}: costos`, facts.cost.url)
  if (facts.limits) citeFact(`${page.name}: límites`, facts.limits)
  if (facts.block) citeFact(`${page.name}: robo o pérdida`, facts.block)
  for (const step of facts.signup) cite(`${page.name}: cómo registrarse`, step.url)
  for (const channel of facts.support) cite(`${page.name}: contacto`, channel.url)
  for (const item of facts.trouble) cite(`${page.name}: ayuda`, item.url)

  return {
    path: moneyAppPagePath(page.slug),
    title,
    description,
    h1: `App de ${page.name}: para qué sirve y qué hacer si no anda`,
    eyebrow: 'APP',
    icon: 'mdi-cellphone',
    crumb: page.name,
    parents: [{ path: MONEY_APPS_PATH, label: 'Apps de dinero' }],
    lead: incident ? incident.lead : app.summary,
    verifiedAt: facts.checkedOn,
    sources: [...cited.values()],
    sourcesNote: 'La nota y las opiniones de las tiendas se leen todas las semanas.',
    faqs: faqs(payload),
    related: [...links.map(({ to, label }) => ({ to, label })), ...siblingApps(page)],
    card: {
      title: `App de ${page.name}`,
      subtitle: incident ? incident.short : lowerFirst(app.summary),
      tag: 'APPS',
    },
  }
}
