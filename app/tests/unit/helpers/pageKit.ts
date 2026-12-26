import type { PageSectionData } from '../../../utils/pageBlocks'

/**
 * A page whose SEO the kit writes. `usePageSeo()` puts the title, the description, the canonical, the
 * social card and the breadcrumb of the page that calls it, and `<ContentPage>` calls it for the pages
 * it frames. There is nothing left to grep in the page, so what they write is asserted with values in
 * `pageSeo.test.ts`. `useSearchLandingSeo()` calls it for a directory opened with a filter set.
 */
export const usesPageKit = (source: string): boolean =>
  /\b(?:usePageSeo|useSearchLandingSeo)\s*\(|<ContentPage[\s/>]/.test(source)

interface FramedPage {
  /** The page, without comments. */
  source: string
  /** The components of `components/` it uses, by tag. */
  components: ReadonlyMap<string, string>
  faqs: boolean
  related: boolean
}

const HEAD = /<(?:h1|PageHead)[\s>]/
const FOOT = [
  ['PageSources', 'las fuentes'],
  ['FaqSection', 'las preguntas'],
  ['PageNextSteps', '«Seguí por acá»'],
] as const

/**
 * What a page built with `<ContentPage>` gets wrong about its frame: something the frame already
 * draws written again (two canonicals, two «Fuentes»), or a slot that replaces a part of the frame
 * and leaves out what that part carried. The body is the page's: any component goes there.
 */
export function frameIssues({ source, components, faqs, related }: FramedPage): string[] {
  const issues: string[] = []
  const report = (wrong: boolean, issue: string) => {
    if (wrong) issues.push(issue)
  }
  const ownHead = /<template #head\b/.test(source)
  const ownFoot = /<template #foot\b/.test(source)
  const uses = (tag: string) => new RegExp(`<${tag}[\\s>]`).test(source)

  report(
    /\b(?:useSeoMeta|useHead|usePageSeo|defineOgImageComponent)\s*\(/.test(source),
    'SEO a mano: va en el objeto de la página'
  )
  report(
    /<(?:VContainer|VBreadcrumbs|PageCrumbs)[\s>]/.test(source),
    'otro contenedor u otras migas'
  )
  report(
    />\s*(?:Fuentes|Seguí por acá)\s*<\/h2>/.test(source),
    'otra lista de fuentes o de enlaces'
  )

  if (ownHead)
    report(
      !HEAD.test(source) && ![...components.values()].some(code => HEAD.test(code)),
      'reemplaza #head y no pone ningún h1'
    )
  else report(HEAD.test(source), 'un segundo encabezado: para uno propio, el slot #head')

  const drawn = { PageSources: true, FaqSection: faqs, PageNextSteps: related }
  for (const [tag, what] of FOOT)
    report(
      ownFoot ? drawn[tag] && !uses(tag) : uses(tag),
      ownFoot
        ? `reemplaza #foot y deja afuera ${what} (<${tag}>)`
        : `repite ${what}: para otro orden, el slot #foot`
    )
  return issues
}

/** What draws a picture of the thing the page is about: the kit's pieces, a component's own image. */
const PICTURE =
  /<(?:PhotoTiles|CarsModelTiles|DirectoryCardImage|DirectoryGallery|EngravedHead|OwnVideoLink|NuxtImg|VImg|img|picture)[\s/>]/

/**
 * Whether a page shows the reader a picture, in its own body, in one of its components or in a card
 * of its data. `PageBlocks` does not count by itself: it can draw cards, and the page may have none.
 */
export const showsPicture = (
  source: string,
  components: ReadonlyMap<string, string>,
  sections: readonly PageSectionData[] = []
): boolean =>
  [source, ...components.values()].some(code => PICTURE.test(code)) ||
  sections.some(section =>
    section.blocks.some(block => block.type === 'cards' && block.cards.some(card => card.image))
  )
