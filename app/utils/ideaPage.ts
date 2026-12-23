// The page of one stopped project, /ideas-de-negocio-para-retomar-uruguay/<slug>: what it was, why it
// stopped, what was published about it and whether the idea is worth taking up. PURE module: no Vue or
// Nuxt, relative imports only.
//
// Every outside fact comes from `classes/incubadoras/research.ts`, which opened the page it cites and
// found the quote in it. When nobody published why a project stopped, the page says that and does not
// guess: `stopReading` is where that rule lives.

import { sourceHost } from './actualidad'
import { MAX_PAGE_DESCRIPTION, MAX_PAGE_TITLE, type ContentPageMeta } from './contentPage'
import { formatIsoDay } from './format'
import {
  IDEA_SECTOR,
  IDEA_SOURCE,
  ideaDetail,
  ideaRow,
  type IdeaDetail,
  type IdeaDoc,
  type IdeaRow,
} from './ideaEvaluation'
import { pageTitle, type PageSource } from './pageSeo'

export const IDEAS_PATH = '/ideas-de-negocio-para-retomar-uruguay'
export const ideaPath = (slug: string): string => `${IDEAS_PATH}/${slug}`

/** A fact with the sentence that proves it and the page it is in. */
export interface IdeaFact {
  text: string
  /** YYYY or YYYY-MM. A page without a date has the one it was read on: see `isUndated`. */
  when: string
  quote: string
  url: string
}

export interface IdeaDossier {
  story: string
  reason: IdeaFact | null
  today: (IdeaFact & { status: 'active' | 'renamed' | 'closed' }) | null
  facts: IdeaFact[]
  /** The copies Internet Archive kept of its site, YYYY-MM. */
  archive: { first: string; last: string; url: string } | null
  /** YYYY-MM-DD. */
  researchedAt: string
}

export interface IdeaRecordEntry {
  label: string
  value: string
}

export interface IdeaPage extends IdeaDetail {
  website: string | null
  accounts: string[]
  record: IdeaRecordEntry[]
  dossier: IdeaDossier | null
  /** Others of the same line of business, best score first. */
  related: IdeaRow[]
}

const MAX_RELATED = 3

export function ideaPage(doc: IdeaDoc, sameSector: readonly IdeaDoc[]): IdeaPage | null {
  const detail = ideaDetail(doc)
  if (!detail) return null
  const { dossier } = doc
  return {
    ...detail,
    website: doc.website,
    accounts: doc.accounts,
    record: doc.record,
    dossier: dossier && {
      story: dossier.story,
      reason: dossier.reason,
      today: dossier.today,
      facts: dossier.facts,
      archive: dossier.archive,
      researchedAt: dossier.researchedAt,
    },
    related: sameSector
      .map(ideaDetail)
      .filter(other => other !== null)
      .filter(other => other.key !== doc.key)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'es'))
      .slice(0, MAX_RELATED)
      .map(ideaRow),
  }
}

/** «enero de 2024», or the year alone. */
export function ideaMonth(when: string): string {
  if (!/^\d{4}-\d{2}$/.test(when)) return when
  return new Date(`${when}-15T12:00:00Z`).toLocaleDateString('es', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** The page has no date, so all that is known is when it was read. */
const isUndated = (fact: IdeaFact, researchedAt: string) =>
  fact.when === researchedAt.slice(0, 7) || fact.when === researchedAt.slice(0, 4)

/** «enero de 2024», or «Leído en diciembre de 2026» when the page has no date. */
export function factDate(fact: IdeaFact, researchedAt: string): string {
  return isUndated(fact, researchedAt)
    ? `Leído en ${ideaMonth(researchedAt.slice(0, 7))}`
    : ideaMonth(fact.when)
}

/** Everything published outside the official sheet, oldest first. */
function outsideFacts({ dossier }: Pick<IdeaPage, 'dossier'>): IdeaFact[] {
  if (!dossier) return []
  return [...dossier.facts, dossier.reason, dossier.today]
    .filter(fact => fact !== null)
    .sort((a, b) => a.when.localeCompare(b.when))
}

const MIN_OUTSIDE_PAGES = 2

/**
 * A search engine gets the page only when it says more than the official sheet: with at least two
 * outside pages behind it. The rest are for who comes from the list.
 */
export function isIdeaIndexable(idea: Pick<IdeaPage, 'dossier'>): boolean {
  return new Set(outsideFacts(idea).map(fact => fact.url)).size >= MIN_OUTSIDE_PAGES
}

export interface StopReading {
  /** Still active, stopped with a published reason, or stopped and nobody said why. */
  kind: 'active' | 'published' | 'unknown'
  tone: 'primary' | 'success' | 'info'
  icon: string
  label: string
  title: string
  text: string
  /** The page that says so. */
  fact: IdeaFact | null
}

/** The answer to «why did it stop?», in the order that matters: it did not stop, it says why, nobody says. */
export function stopReading({ dossier, name }: Pick<IdeaPage, 'dossier' | 'name'>): StopReading {
  const today = dossier?.today ?? null
  if (today && today.status !== 'closed')
    return {
      kind: 'active',
      tone: 'success',
      icon: 'mdi-store-check-outline',
      label: 'Ojo: no está parado',
      title:
        today.status === 'renamed'
          ? 'Figura como detenido, pero siguió con otro nombre o dentro de otra empresa'
          : 'Figura como detenido, pero encontramos señales de que sigue activo',
      text: today.text,
      fact: today,
    }
  const reason = dossier?.reason ?? null
  if (reason)
    return {
      kind: 'published',
      tone: 'primary',
      icon: 'mdi-comment-quote-outline',
      label: 'El motivo que se publicó',
      title: reason.text,
      text: '',
      fact: reason,
    }
  const unknown = {
    kind: 'unknown',
    tone: 'info',
    icon: 'mdi-help-circle-outline',
    label: 'El motivo no es público',
  } as const
  if (!dossier)
    return {
      ...unknown,
      title: 'Su ficha no dice por qué se detuvo',
      text: 'Todavía estamos buscando qué se publicó sobre el proyecto. Mientras tanto, abajo está lo que dice el registro.',
      fact: null,
    }
  const searched = `Lo buscamos en la prensa, en su sitio y en sus redes el ${formatIsoDay(dossier.researchedAt)} y no encontramos una explicación. No suponemos ninguna: abajo está lo que sí se puede comprobar.`
  return {
    ...unknown,
    title: `Nadie publicó por qué se detuvo ${name}`,
    text: today ? `${today.text} ${searched}` : searched,
    fact: today,
  }
}

export interface IdeaSignal {
  icon: string
  text: string
  link?: { url: string; label: string }
}

const NO_START = 'Sin fecha de inicio registrada'

/** What can be checked about how it ended, without calling any of it the reason. */
export function ideaSignals(idea: IdeaPage): IdeaSignal[] {
  const { dossier, record, site, source, website } = idea
  const signals: IdeaSignal[] = [
    { icon: 'mdi-clipboard-text-outline', text: IDEA_SOURCE[source].meaning },
  ]
  if (record.some(entry => entry.value === NO_START))
    signals.push({
      icon: 'mdi-calendar-remove-outline',
      text: 'El registro no tiene fecha de inicio: el apoyo se aprobó y no consta que haya empezado.',
    })
  if (site && website) {
    const state = site.status === 'up' ? 'respondía' : 'ya no respondía'
    const reading = site.status === 'up' ? ': puede tener dueño activo.' : '.'
    signals.push({
      icon: site.status === 'up' ? 'mdi-web-check' : 'mdi-web-off',
      text: `Su sitio, ${sourceHost(website)}, ${state} el ${formatIsoDay(site.checkedAt)}${reading}`,
    })
  }
  if (dossier?.archive) {
    const { first, last, url } = dossier.archive
    signals.push({
      icon: 'mdi-archive-clock-outline',
      text:
        first === last
          ? `Internet Archive guardó una copia de su sitio en ${ideaMonth(first)}.`
          : `Internet Archive guardó copias de su sitio entre ${ideaMonth(first)} y ${ideaMonth(last)}.`,
      link: { url, label: 'Ver la última copia' },
    })
  }
  const latest = dossier?.facts.findLast(fact => !isUndated(fact, dossier.researchedAt))
  if (latest)
    signals.push({
      icon: 'mdi-newspaper-variant-outline',
      text: `Lo último que encontramos publicado sobre el proyecto es de ${ideaMonth(latest.when)}.`,
    })
  return signals
}

const firstFitting = (options: readonly string[], max: number): string =>
  options.find(option => option.length <= max) ?? options.at(-1)!

/** The name a title can carry: without the explanation after the colon and cut between words. */
function shortName(name: string, max = 30): string {
  const short = name.split(/[:(,]| - /)[0]!.trim()
  return short.length <= max ? short : `${short.slice(0, short.lastIndexOf(' ', max - 1))}…`
}

/** What the page can promise, which depends on what was found. */
const PROMISE: Record<StopReading['kind'], { title: string; h1: string; description: string }> = {
  active: {
    title: 'qué es y qué pasó',
    h1: 'qué es, por qué figura detenido y qué se sabe hoy',
    description: 'qué es, por qué figura como detenido, qué se sabe hoy',
  },
  published: {
    title: 'qué era y por qué paró',
    h1: 'qué era, por qué se detuvo y si la idea sirve hoy',
    description: 'qué era, por qué se detuvo, qué se publicó',
  },
  unknown: {
    title: 'qué era y qué pasó',
    h1: 'qué era, qué se sabe de su final y si la idea sirve hoy',
    description: 'qué era, qué se sabe de por qué se detuvo, qué se publicó',
  },
}

export function ideaPageMeta(idea: IdeaPage): ContentPageMeta {
  const name = shortName(idea.name)
  const promise = PROMISE[stopReading(idea).kind]
  const verifiedAt = idea.dossier?.researchedAt ?? idea.evaluatedAt
  const title = firstFitting(
    [`${name}: ${promise.title}`, `${name}: qué pasó`, name],
    MAX_PAGE_TITLE - pageTitle('').length
  )
  const description = firstFitting(
    [
      `${name}: ${promise.description} y si conviene retomar la idea en Uruguay. Le dimos ${idea.score} puntos de 100.`,
      `${name}: ${promise.description} y si conviene retomar la idea en Uruguay.`,
    ],
    MAX_PAGE_DESCRIPTION
  )
  const cited = new Map<string, PageSource>(
    outsideFacts(idea).map(fact => [
      fact.url,
      {
        label: `${sourceHost(fact.url)}, ${factDate(fact, verifiedAt).toLowerCase()}`,
        url: fact.url,
      },
    ])
  )
  return {
    path: ideaPath(idea.slug),
    title,
    description,
    crumb: name,
    parents: [{ label: 'Ideas para retomar', path: IDEAS_PATH }],
    h1: `${idea.name}: ${promise.h1}`,
    eyebrow: IDEA_SECTOR[idea.sector].label.toUpperCase(),
    icon: 'mdi-lightbulb-on-outline',
    lead: idea.idea,
    verifiedAt,
    sources: [
      {
        label: `Ficha oficial de ${name}`,
        url: idea.url,
        publisher: IDEA_SOURCE[idea.source].label,
      },
      ...cited.values(),
    ],
    sourcesNote: 'Cada dato de afuera de la ficha lleva la frase textual de la página que lo dice.',
    related: [
      ...idea.related.map(other => ({
        to: ideaPath(other.slug),
        label: other.name,
        note: other.idea,
      })),
      {
        to: IDEAS_PATH,
        label: 'Todas las ideas para retomar',
        note: 'La lista completa, con filtros por rubro y por lo que pide cada una.',
      },
    ],
    ...(isIdeaIndexable(idea) ? {} : { robots: 'noindex, follow' }),
  }
}
