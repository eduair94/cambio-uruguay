// An editorial page whose BODY is data too: the frame of `utils/contentPage.ts` plus its sections,
// written with the pieces of `utils/contentBlocks.ts`. `components/JsonPage.vue` draws it. The pages
// live in `contenido/paginas` (JSON, or a module that computes its rows) and are published without a
// build: docs/app/CONTENIDO_SIN_BUILD.md.
//
// A page with a tool, a search or a layout of its own is not one of these: it uses `<ContentPage>`.
//
// PURE module: no Vue or Nuxt, relative imports only.

import {
  BlockReader,
  blockTexts,
  readBlock,
  type BlockSource,
  type ContentBlock,
} from './contentBlocks'
import { contentPageIssues, linkPath, type ContentPageMeta } from './contentPage'
import { richTextLinks } from './richText'

export interface JsonPageSection {
  /** The anchor: short, in Spanish, never changed. */
  readonly id: string
  readonly title: string
  /** What the section answers, in one sentence. */
  readonly intro?: string
  readonly blocks: readonly ContentBlock[]
  /** The small print under the blocks. Bold and links allowed. */
  readonly note?: string
}

export interface JsonPage extends ContentPageMeta {
  /** The answer in one or two sentences. Bold and links allowed. */
  readonly lead: string
  /** Under the lead, before the first section: usually one note. */
  readonly after?: readonly ContentBlock[]
  readonly sections: readonly JsonPageSection[]
}

/** A page of `contenido/paginas/*.json`, which the compiler sees without its types. Its fields are
 *  checked by `jsonPageIssues`, in the tests and again before it is published. */
export const jsonPageFile = (file: unknown): JsonPage => file as JsonPage

/** Every sentence of the body with its marks. */
export function jsonPageTexts(page: JsonPage): string[] {
  return [
    page.lead,
    ...blockTexts(page.after ?? []),
    ...page.sections.flatMap(section => [...blockTexts(section.blocks), section.note ?? '']),
  ]
}

/** The paths of this site the page links to, without query or anchor. */
export function jsonPageLinks(page: JsonPage): string[] {
  const links = [
    ...jsonPageTexts(page).flatMap(richTextLinks),
    ...(page.related ?? []).map(link => link.to),
    ...(page.parents ?? []).map(parent => parent.path),
    ...(page.faqs ?? []).flatMap(faq => (faq.link ? [faq.link.to] : [])),
  ]
  return [...new Set(links.filter(href => href.startsWith('/')).map(linkPath))]
}

/** Everything wrong with a page, in Spanish. Empty when it can be published. */
export function jsonPageIssues(page: JsonPage, source: BlockSource = 'repo'): string[] {
  const r = new BlockReader()
  const blocks = (list: readonly ContentBlock[] | undefined, at: string) =>
    list?.forEach((block, index) => readBlock(r, block, `${at}[${index}]`, source))

  r.rich(page.lead, 'lead', 600)
  blocks(page.after, 'after')
  if (!page.sections?.length) r.fail('sections', 'no trae ninguna')
  page.sections?.forEach((section, index) => {
    const at = `sections[${index}]`
    r.id(section.id, `${at}.id`)
    r.text(section.title, `${at}.title`, 100)
    r.optional(section.intro, `${at}.intro`, 260)
    if (!section.blocks?.length) r.fail(`${at}.blocks`, 'no trae ninguno')
    blocks(section.blocks, `${at}.blocks`)
    if (section.note !== undefined) r.rich(section.note, `${at}.note`, 700)
  })
  const ids = (page.sections ?? []).map(section => section.id)
  if (new Set(ids).size !== ids.length) r.fail('sections', 'dos secciones con el mismo id')
  return [...contentPageIssues(page), ...r.issues.map(issue => `${page.path}: ${issue}`)]
}
