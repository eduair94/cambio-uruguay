// What `npm run new:page` writes, as pure functions: a brief in, file contents out. The CLI
// (`scripts/new-page.mjs`) reads and writes; `tests/unit/newPage.test.ts` runs this against the real
// registries, so a registry that changes shape fails there and not in the middle of a new page.
//
// The registries are edited by position in the syntax tree, never by regular expression: each has
// comments between its entries and a hand-kept order that has to survive.
import ts from 'typescript'

/** Replace every one of these before the page ships: `contentPages.test.ts` fails while one is left. */
export const PLACEHOLDER = 'COMPLETAR'

/** Set of `classes/revenueplan/value.ts` each kind of page is counted in. */
export const TIER_SETS = { contenido: 'CONTENIDO_PATHS', directorio: 'DIRECTORIO_PATHS' }

const REQUIRED = ['path', 'topic', 'h1', 'title', 'description', 'eyebrow', 'icon', 'section']

/** What is missing or wrong in a brief, in Spanish. Empty when the page can be created. */
export function briefIssues(brief) {
  const issues = REQUIRED.filter(field => !String(brief[field] ?? '').trim()).map(
    field => `falta «${field}»`
  )
  if (brief.path && !/^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(brief.path))
    issues.push(`path «${brief.path}»: minúsculas, guiones y sin barra final`)
  if (brief.topic && !/^[a-z][a-zA-Z0-9]*$/.test(brief.topic))
    issues.push(`topic «${brief.topic}»: camelCase, es el nombre del catálogo (utils/<topic>.ts)`)
  for (const locale of ['es', 'en', 'pt'])
    if (!brief.navLabel?.[locale]) issues.push(`falta «navLabel.${locale}» (el nombre en el menú)`)
  if (!brief.keywords?.length) issues.push('falta «keywords» (cómo la busca la gente)')
  if (!brief.sources?.length) issues.push('falta «sources» ({ label, url })')
  if (!brief.hypothesis || !brief.queries?.length)
    issues.push('faltan «queries» e «hypothesis»: la fila de docs/seo/experiments.json')
  for (const name of brief.components ?? [])
    if (!/^[A-Z][a-zA-Z0-9]*$/.test(name))
      issues.push(`components «${name}»: PascalCase y sin el tema adelante («CostCalculator»)`)
  const tier = brief.tier ?? 'contenido'
  if (!(tier in TIER_SETS)) issues.push(`tier «${tier}»: ${Object.keys(TIER_SETS).join(' o ')}`)
  return issues
}

/** `healthCard` → `HEALTH_CARD`. */
export const constantName = topic => topic.replace(/[A-Z]/g, letter => `_${letter}`).toUpperCase()

const quote = text =>
  text.includes("'") && !text.includes('"')
    ? `"${text}"`
    : `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

const objectList = (rows, keys, indent) =>
  rows
    .map(
      row =>
        `${indent}{ ${keys
          .filter(key => row[key])
          .map(key => `${key}: ${quote(row[key])}`)
          .join(', ')} },\n`
    )
    .join('')

export function catalogueSource(brief, today) {
  const NAME = constantName(brief.topic)
  const sections = brief.sections?.length
    ? `
/** The body, in the blocks of utils/pageBlocks.ts. */
export const ${NAME}_SECTIONS: readonly PageSectionData[] = ${JSON.stringify(brief.sections, null, 2)}
`
    : ''
  const faqs = brief.faqs?.length
    ? brief.faqs
    : [{ id: 'pregunta', question: PLACEHOLDER, answer: PLACEHOLDER }]
  return `// Content of \`${brief.path}\`. PURE module: no Vue or Nuxt, relative imports only.
//
// ${PLACEHOLDER}: why this page exists and which question it answers that the site did not.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
${sections ? "import type { PageSectionData } from './pageBlocks'\n" : ''}import type { PageSource } from './pageSeo'

/** Day every figure below was read from its source. */
export const ${NAME}_VERIFIED_AT = '${brief.verifiedAt ?? today}'

export const ${NAME}_SOURCES: readonly PageSource[] = [
${objectList(brief.sources, ['label', 'url', 'publisher'], '  ')}]

export const ${NAME}_FAQS: readonly FaqItem[] = [
${objectList(faqs, ['id', 'question', 'answer'], '  ')}]

export const ${NAME}_PAGE: ContentPageMeta = {
  path: '${brief.path}',
  title: ${quote(brief.title)},
  description: ${quote(brief.description)},
  h1: ${quote(brief.h1)},
  eyebrow: ${quote(brief.eyebrow)},
  icon: '${brief.icon}',
  lead: ${quote(brief.lead ?? PLACEHOLDER)},
  verifiedAt: ${NAME}_VERIFIED_AT,
  sources: ${NAME}_SOURCES,
  faqs: ${NAME}_FAQS,
  related: [
${objectList(brief.related ?? [{ to: PLACEHOLDER, label: PLACEHOLDER }], ['to', 'label'], '    ')}  ],
}
${sections}`
}

/** `fishingLicense` + `CostCalculator` → `FishingLicenseCostCalculator`, its file and its tag. */
export const componentName = (topic, name) =>
  `${topic.charAt(0).toUpperCase()}${topic.slice(1)}${name}`

/** A component of the page's own, for what no piece of the kit draws. */
export function componentSource() {
  return `<!--
  ${PLACEHOLDER}: what it draws, and why no piece of the kit does it.
  Built from the site's bases (SurfaceCard, StatTile, FactTable, Vuetify's fields) and the tokens of
  assets/css/tokens.css: DESIGN.md, «Find it before you write it».
-->
<template>
  <SurfaceCard>
    <p>${PLACEHOLDER}</p>
  </SurfaceCard>
</template>
`
}

export function pageSource(brief) {
  const PAGE = `${constantName(brief.topic)}_PAGE`
  const own = (brief.components ?? [])
    .map(
      name => `
    <PageSection id="${PLACEHOLDER}" title="${PLACEHOLDER}" free>
      <${componentName(brief.topic, name)} />
    </PageSection>`
    )
    .join('')
  const SECTIONS = `${constantName(brief.topic)}_SECTIONS`
  const body = brief.sections?.length
    ? `<PageBlocks :sections="${SECTIONS}" />`
    : `<PageSection id="${PLACEHOLDER}" title="${PLACEHOLDER}" intro="${PLACEHOLDER}">
      <p>${PLACEHOLDER}</p>
    </PageSection>`
  return `<template>
  <ContentPage :page="${PAGE}">
    ${body}${own}
  </ContentPage>
</template>

<script setup lang="ts">
import { ${PAGE}${brief.sections?.length ? `, ${SECTIONS}` : ''} } from '~/utils/${brief.topic}'
</script>
`
}

export function testSource(brief) {
  const NAME = constantName(brief.topic)
  return `import { describe, expect, it } from 'vitest'
import { ${NAME}_SOURCES } from '../../utils/${brief.topic}'

// The object of the page (title, links, sources…) is already checked by contentPages.test.ts. Here
// goes what only this topic knows: its arithmetic, its brackets, that a figure matches its norm.
describe('${brief.path}', () => {
  it('cita sus fuentes por https', () => {
    for (const source of ${NAME}_SOURCES) expect(source.url).toMatch(/^https:/)
  })
})
`
}

const parse = (source, name) =>
  ts.createSourceFile(
    name,
    source,
    ts.ScriptTarget.Latest,
    true,
    name.endsWith('.json') ? ts.ScriptKind.JSON : ts.ScriptKind.TS
  )

function find(node, matches) {
  if (matches(node)) return node
  return ts.forEachChild(node, child => find(child, matches))
}

const property = (object, name) =>
  object.properties.find(item => item.name && (item.name.text ?? item.name.getText()) === name)
    ?.initializer

/** Puts `text` after the last item of an array or object, keeping the comma style of the file. */
function append(source, list, text, trailingComma = true) {
  const items = list.elements ?? list.properties
  const last = items[items.length - 1]
  if (!last) throw new Error('la lista está vacía: agregá el primer elemento a mano')
  const comma = items.hasTrailingComma
  const at = comma ? source.indexOf(',', last.getEnd()) + 1 : last.getEnd()
  return `${source.slice(0, at)}${comma ? '' : ','}\n${text}${trailingComma ? ',' : ''}${source.slice(at)}`
}

/** The object with `key: value` among its own properties. */
const objectWith = (file, key, value) =>
  find(
    file,
    node =>
      ts.isObjectLiteralExpression(node) &&
      node.properties.some(
        item =>
          ts.isPropertyAssignment(item) &&
          item.name.getText() === key &&
          ts.isStringLiteralLike(item.initializer) &&
          item.initializer.text === value
      )
  )

export function addNavEntry(source, brief) {
  const section = objectWith(parse(source, 'siteNav.ts'), 'id', brief.section)
  const entries = section && property(section, 'entries')
  if (!entries) throw new Error(`siteNav.ts no tiene la sección «${brief.section}»`)
  return append(
    source,
    entries,
    `      {
        to: '${brief.path}',
        labelKey: 'nav.${brief.topic}',
        icon: '${brief.icon}',
        priority: ${brief.priority ?? 0.7},
        changefreq: '${brief.changefreq ?? 'monthly'}',
        keywords: [
${brief.keywords.map(word => `          ${quote(word)},\n`).join('')}        ],
      }`
  )
}

export function addHubResource(source, brief) {
  const hub = objectWith(parse(source, 'guideHubs.ts'), 'slug', brief.hub.slug)
  const resources = hub && property(hub, 'resources')
  if (!resources) throw new Error(`guideHubs.ts no tiene el tema «${brief.hub.slug}» con resources`)
  return append(
    source,
    resources,
    `      {
        label: ${quote(brief.navLabel.es)},
        description: ${quote(brief.hub.description)},
        to: '${brief.path}',
      }`
  )
}

export function addNavLabel(source, brief, locale) {
  const nav = property(parse(source, `${locale}.json`).statements[0].expression, 'nav')
  if (property(nav, brief.topic)) throw new Error(`nav.${brief.topic} ya existe en ${locale}.json`)
  return append(
    source,
    nav,
    `    ${JSON.stringify(brief.topic)}: ${JSON.stringify(brief.navLabel[locale])}`,
    false
  )
}

export function addTier(source, brief, today) {
  const name = TIER_SETS[brief.tier ?? 'contenido']
  const set = find(
    parse(source, 'value.ts'),
    node => ts.isVariableDeclaration(node) && node.name.getText() === name
  )?.initializer.arguments[0]
  return append(
    source,
    set,
    `  // ${today}: página nueva, clasificada en el mismo commit que la publica.\n  ${JSON.stringify(brief.path)}`
  )
}

export function addExperiment(source, brief, today) {
  const rows = property(parse(source, 'experiments.json').statements[0].expression, 'experiments')
  const row = {
    id: brief.path.slice(1).replaceAll('/', '-') + '-pagina-nueva',
    shippedOn: today,
    routes: [brief.path],
    queries: brief.queries,
    hypothesis: brief.hypothesis,
  }
  return append(source, rows, JSON.stringify(row, null, 2).replace(/^/gm, '    '), false)
}

/**
 * Every file of the new page: `{ path, content, created }`, with paths relative to the repository.
 * `read` returns a file of the repository as text, or null when it does not exist.
 */
export function planPage(brief, read, today) {
  const issues = briefIssues(brief)
  if (issues.length) throw new Error(`El brief no alcanza:\n- ${issues.join('\n- ')}`)

  const created = [
    [`app/pages${brief.path}.vue`, pageSource(brief)],
    [`app/utils/${brief.topic}.ts`, catalogueSource(brief, today)],
    [`app/tests/unit/${brief.topic}.test.ts`, testSource(brief)],
    ...(brief.components ?? []).map(name => [
      `app/components/${brief.topic}/${componentName(brief.topic, name)}.vue`,
      componentSource(),
    ]),
  ].map(([path, content]) => {
    if (read(path) !== null) throw new Error(`${path} ya existe`)
    return { path, content, created: true }
  })

  const edits = [
    ['app/utils/siteNav.ts', source => addNavEntry(source, brief)],
    ...['es', 'en', 'pt'].map(locale => [
      `app/i18n/locales/json/${locale}.json`,
      source => addNavLabel(source, brief, locale),
    ]),
    ['classes/revenueplan/value.ts', source => addTier(source, brief, today)],
    ['docs/seo/experiments.json', source => addExperiment(source, brief, today)],
  ]
  if (brief.hub) edits.push(['app/utils/guideHubs.ts', source => addHubResource(source, brief)])

  return [
    ...created,
    ...edits.map(([path, edit]) => ({ path, content: edit(read(path)), created: false })),
  ]
}
