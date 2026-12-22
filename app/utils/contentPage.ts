// The content of an editorial page: one object with everything around the body, which
// `components/ContentPage.vue` draws. The catalogue of each topic exports one
// (`export const RENEWAL_PAGE: ContentPageMeta = {…}`) and `tests/unit/contentPages.test.ts` runs
// `contentPageIssues` over every one of them, with the real values: a title cut by Google, a broken
// link in «Seguí por acá» or a source without an address fails there and not in production.
//
// Recipe: docs/app/PAGINAS_DE_CONTENIDO.md. PURE module: no Vue or Nuxt, relative imports only.

import type { FaqItem } from './faqAnswers'
import { pageTitle, type PageSeo, type PageSource } from './pageSeo'

/** A page to read next: an internal path and what the reader finds there. */
export interface PageLink {
  readonly to: string
  readonly label: string
  /** What it answers, under the name. In a list, all of them or none. */
  readonly note?: string
}

export interface ContentPageMeta extends PageSeo {
  /** The visible title. It can say more than the `<title>`, which has 60 characters. */
  readonly h1: string
  /** The chip over the h1: the topic in one or two words, uppercase. */
  readonly eyebrow: string
  /** Its mdi icon. */
  readonly icon: string
  /** The answer in one or two sentences. With links or bold text, use the `lead` slot instead. */
  readonly lead?: string
  readonly verifiedAt: string
  readonly sources: readonly PageSource[]
  /** What the reader should know about the sources, after «Leídas el …». */
  readonly sourcesNote?: string
  readonly faqs?: readonly FaqItem[]
  readonly related?: readonly PageLink[]
}

/** What Google shows of a title (with the brand) and of a description. */
export const MAX_PAGE_TITLE = 60
export const MAX_PAGE_DESCRIPTION = 155
const MIN_PAGE_DESCRIPTION = 70

/** What `npm run new:page` leaves where someone has to write. */
export const PLACEHOLDER = 'COMPLETAR'

const PATH = /^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** The path of an internal link, without its query or anchor. */
export function linkPath(to: string): string {
  return to.split(/[?#]/, 1)[0]!
}

function repeated(values: readonly string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}

/** Everything wrong with a page's object, in Spanish and ready to read. Empty when it can ship. */
export function contentPageIssues(page: ContentPageMeta): string[] {
  const issues: string[] = []
  const report = (wrong: boolean, issue: string) => {
    if (wrong) issues.push(`${page.path}: ${issue}`)
  }

  report(JSON.stringify(page).includes(PLACEHOLDER), `queda un ${PLACEHOLDER} sin escribir`)
  report(!PATH.test(page.path), 'la ruta va en minúsculas, con guiones y sin barra final')

  const title = pageTitle(page.title)
  report(
    title.length > MAX_PAGE_TITLE,
    `el título mide ${title.length} con la marca (máximo ${MAX_PAGE_TITLE}): «${title}»`
  )
  const { length } = page.description
  report(
    length > MAX_PAGE_DESCRIPTION || length < MIN_PAGE_DESCRIPTION,
    `la descripción mide ${length} (de ${MIN_PAGE_DESCRIPTION} a ${MAX_PAGE_DESCRIPTION})`
  )
  report(!page.h1.trim(), 'falta el h1')
  report(!page.eyebrow.trim(), 'falta el rótulo (eyebrow)')
  report(
    page.eyebrow !== page.eyebrow.toUpperCase(),
    `el rótulo «${page.eyebrow}» va en mayúsculas`
  )
  report(!/^mdi-[a-z0-9-]+$/.test(page.icon), `«${page.icon}» no es un ícono mdi`)

  report(
    !ISO_DAY.test(page.verifiedAt) || Number.isNaN(Date.parse(page.verifiedAt)),
    `verifiedAt «${page.verifiedAt}» no es un día AAAA-MM-DD`
  )

  report(!page.sources.length, 'no cita ninguna fuente')
  for (const source of page.sources) {
    report(!source.label.trim(), `una fuente sin nombre (${source.url})`)
    report(
      !/^https?:\/\/\S+$/.test(source.url),
      `la fuente «${source.label}» no tiene URL absoluta`
    )
  }
  for (const url of repeated(page.sources.map(source => source.url)))
    report(true, `la fuente ${url} está dos veces`)

  const faqs = page.faqs ?? []
  for (const faq of faqs) {
    report(!faq.question.trim() || !faq.answer.trim(), `la pregunta «${faq.id}» está incompleta`)
    report(/<[a-z/]/i.test(faq.answer), `la respuesta de «${faq.id}» trae HTML: es texto plano`)
  }
  for (const id of repeated(faqs.map(faq => faq.id))) report(true, `el id «${id}» se repite`)

  const links = [...(page.related ?? []), ...(page.parents ?? []).map(p => ({ to: p.path, ...p }))]
  for (const link of links) {
    report(
      !link.to.startsWith('/'),
      `el enlace «${link.label}» no es una ruta interna (${link.to})`
    )
    report(!link.label.trim(), `un enlace a ${link.to} sin texto`)
    report(linkPath(link.to) === page.path, `«${link.label}» enlaza a la propia página`)
  }
  for (const to of repeated((page.related ?? []).map(link => link.to)))
    report(true, `${to} está dos veces en «Seguí por acá»`)

  return issues
}
