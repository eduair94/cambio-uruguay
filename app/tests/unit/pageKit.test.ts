import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { usesPageKit } from './helpers/pageKit'
import baseline from './pageKit.baseline.json'

// A page does not write by hand what the kit already draws. Until 2026-12-22 every page copied its
// own SEO, sources, questions and highlighted note from the last one, and the copies drifted: the
// same tinted card had twelve class names, the same accordion ten markups.
//
// `pageKit.baseline.json` lists the pages that still do. It only shrinks: a page not in it fails
// here, and one that stopped doing it has to be taken off. If CI sent you here with a NEW page, use
// the component the message names; adding the page to the list is not the fix. A design none of them
// covers goes in a component of its own (`components/<topic>/`), which this test does not read: what
// it stops is the same block typed again inside a page.
// Recipe: docs/app/PAGINAS_DE_CONTENIDO.md.

const PAGES = join(__dirname, '..', '..', 'pages')

const RULES: Record<keyof typeof baseline, { use: string; by: (source: string) => boolean }> = {
  seo: {
    use: '<ContentPage :page="…"> o usePageSeo()',
    by: source => /\buseSeoMeta\s*\(/.test(source) && !usesPageKit(source),
  },
  sources: {
    use: '<PageSources :sources="…">',
    by: source => /<h[23][^>]*>\s*Fuentes\s*<\/h[23]>/.test(source),
  },
  faq: {
    use: '<FaqSection :items="…"> o <FaqPanels :items="…">',
    by: source =>
      [...source.matchAll(/<VExpansionPanels[\s\S]*?<\/VExpansionPanels>/g)].some(
        ([panels]) =>
          /<VExpansionPanel\s[^>]*v-for/.test(panels) && /\.(?:question|q)\b/.test(panels)
      ),
  },
  note: {
    use: '<KeyNote label="…"> (o title="…")',
    by: source =>
      /<VCard[^>]*>\s*<div class="d-flex align-start">\s*<VIcon[^>]*>\s*<div[^>]*>\s*<(?:div|p) class="(?:text-overline|\w+-title)\b/.test(
        source
      ),
  },
}

const pages = readdirSync(PAGES, { recursive: true, encoding: 'utf8' })
  .filter(file => file.endsWith('.vue'))
  .map(file => ({
    name: relative('.', file).replaceAll('\\', '/'),
    source: readFileSync(join(PAGES, file), 'utf8').replace(/<!--[\s\S]*?-->/g, ''),
  }))

describe('las páginas usan el kit', () => {
  it.each(Object.keys(RULES) as (keyof typeof baseline)[])('%s', rule => {
    const { use, by } = RULES[rule]
    const found = pages.filter(page => by(page.source)).map(page => page.name)
    const known = new Set<string>(baseline[rule])

    expect(
      found.filter(name => !known.has(name)),
      `escriben a mano lo que ya hace ${use}; un diseño propio va en components/<tema>/`
    ).toEqual([])
    expect(
      baseline[rule].filter(name => !found.includes(name)),
      `ya no lo escriben a mano: sacalas de pageKit.baseline.json («${rule}»)`
    ).toEqual([])
  })
})
