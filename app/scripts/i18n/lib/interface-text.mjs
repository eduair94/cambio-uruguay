// The Spanish the interface can print, read from the source instead of from a rendered page.
// PURE (text in, strings out): tests/unit/interfaceText.test.ts reads the same code the job runs.
//
// The crawl (autotranslate-job.mjs) only sees what the server renders. A closed popup, an error, an
// empty state or a component that only exists in the browser never reached the translation
// memory, so it stayed in Spanish in every language, forever (2026-12-23).

import { babelParse, parse } from 'vue/compiler-sfc'

const NODE = { ELEMENT: 1, TEXT: 2, INTERPOLATION: 5, ATTRIBUTE: 6, DIRECTIVE: 7 }

/** Attributes and props a reader sees or hears, on plain elements and on components. */
const PROSE_ATTRIBUTE =
  /(?:^|-)(?:title|subtitle|label|alt|placeholder|text|hint|message|messages|note|heading|description|caption|summary|cta)$/
const kebab = name => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

const SKIP_TAGS = new Set(['script', 'style', 'code', 'pre', 'kbd', 'samp', 'var', 'svg', 'math'])
/** The other languages of an inline `{ es: {…}, en: {…}, pt: {…} }` catalogue. */
const OTHER_LANGUAGES = new Set(['en', 'pt'])
/** A figure: any number keys the same segment (utils/autoTranslate.ts `segmentKey`). */
const FIGURE = '2'
const COUNTS =
  /(?:count|total|length|size|cantidad|amount|years?|months|weeks|days|hours|minutes|spots|left|page|index)\w*\)?$/i

/** Whether a string from code is a sentence or a label, and not a class, a key or a path. */
export function isProse(text) {
  const value = text.trim()
  if (!/^[¿¡«“(]?[A-ZÁÉÍÓÚÑ0-9]/.test(value) || !/\p{Ll}{2}/u.test(value)) return false
  if (/[{}<>=_\\|]|:\/\/|\$\{/.test(value)) return false
  // "PascalCase", "ArrowDown", "Content-Type": an identifier, not a word.
  return !/^\S*[a-z][A-Z]\S*$/.test(value) && !/^[A-Z][a-z]+(?:-[A-Z][a-z]+)+$/.test(value)
}

const keyName = node => (node?.type === 'Identifier' ? node.name : node?.value)

/** Every prose literal of a program or an expression. */
function literals(root, out) {
  const visit = node => {
    if (!node || typeof node.type !== 'string') return
    if (/^(?:Import|Export(?:All|Named)Declaration$|TS)/.test(node.type) && !node.declaration)
      if (!node.expression) return
    if (node.type === 'StringLiteral') {
      if (isProse(node.value)) out.add(node.value)
      return
    }
    if (node.type === 'TemplateLiteral') {
      const whole = node.quasis
        .map((part, index) => part.value.cooked + (index < node.expressions.length ? '\0' : ''))
        .join('')
      const text = whole.replace(/\0/g, () => FIGURE)
      if (node.expressions.every(isFigure) && isProse(text)) out.add(text)
      node.expressions.forEach(visit)
      return
    }
    if (node.type === 'ObjectProperty') {
      if (OTHER_LANGUAGES.has(keyName(node.key))) return
      visit(node.value)
      return
    }
    // A comparison reads a value, it does not print it: `status === 'Vendido'`.
    if (node.type === 'BinaryExpression' && /^[!=]==?$/.test(node.operator)) return
    for (const [name, value] of Object.entries(node)) {
      if (name === 'loc' || name.endsWith('Comments') || name === 'errors') continue
      if (Array.isArray(value)) value.forEach(visit)
      else if (value && typeof value === 'object') visit(value)
    }
  }
  visit(root)
}

function isFigure(node) {
  if (node.type === 'NumericLiteral') return true
  if (node.type === 'Identifier') return COUNTS.test(node.name) || node.name === 'n'
  if (node.type === 'MemberExpression') return isFigure(node.property)
  if (node.type === 'CallExpression')
    return /^(?:format(?:Count|Number|Int)|count)$/.test(keyName(node.callee) ?? '')
  return false
}

function program(source) {
  try {
    return babelParse(source, { sourceType: 'module', plugins: ['typescript'] }).program
  } catch {
    return null
  }
}

/** The prose of a TypeScript module: labels, notes and messages a component prints. */
export function scriptText(source) {
  const out = new Set()
  literals(program(source), out)
  return out
}

/**
 * The prose of `contenido/` (docs/app/CONTENIDO_SIN_BUILD.md), JSON or TypeScript. A text with
 * `**bold**` or a link is split by its tags on the page, so whole it is no segment of any page.
 */
export function contentText(source, json) {
  const texts = scriptText(json ? `(${source})` : source)
  return new Set([...texts].filter(text => !/\*\*|\]\(/.test(text)))
}

/** The prose of any file `interfaceTier` accepts (autotranslate-plan.mjs). */
export function sourceText(file, source) {
  if (file.endsWith('.vue')) return componentText(source)
  if (file.startsWith('contenido/')) return contentText(source, file.endsWith('.json'))
  return scriptText(source)
}

/** The prose of a single-file component: its template, closed branches included, and its script. */
export function componentText(source) {
  const { descriptor } = parse(source, { sourceMap: false })
  const out = new Set()
  for (const block of [descriptor.script, descriptor.scriptSetup]) {
    if (block) literals(program(block.content), out)
  }
  const expression = content => literals(program(`(${content})`), out)

  const walk = node => {
    if (node.type === NODE.ELEMENT) {
      if (SKIP_TAGS.has(node.tag)) return
      const attributes = node.props.filter(prop => prop.type === NODE.ATTRIBUTE)
      if (
        attributes.some(
          ({ name, value }) =>
            name === 'data-notranslate' ||
            (name === 'translate' && value?.content === 'no') ||
            (name === 'class' && /(?:^|\s)notranslate(?:\s|$)/.test(value?.content ?? ''))
        )
      )
        return
      for (const prop of node.props) {
        if (prop.type === NODE.ATTRIBUTE) {
          const text = prop.value?.content ?? ''
          // `cta="search-see-all"` is a key; a sentence has a space or starts like one.
          if (PROSE_ATTRIBUTE.test(kebab(prop.name)) && (isProse(text) || /\S\s+\S/.test(text)))
            out.add(text)
        } else if (prop.name === 'bind' && prop.exp && prop.arg?.content !== 'class') {
          expression(prop.exp.content)
        }
      }
    }
    // Neighbouring text and `{{ }}` are ONE text node in the browser, and one segment.
    let run = ''
    let mixed = false
    const flush = () => {
      // `<VIcon>mdi-map</VIcon>` names a drawing.
      if (/\p{L}/u.test(run) && !mixed && !/^\s*mdi-\S+\s*$/.test(run)) out.add(run)
      run = ''
      mixed = false
    }
    for (const child of node.children ?? []) {
      if (child.type === NODE.TEXT) run += child.content
      else if (child.type === NODE.INTERPOLATION) {
        expression(child.content.content)
        const parsed = program(`(${child.content.content})`)?.body[0]?.expression
        if (parsed && isFigure(parsed)) run += FIGURE
        else mixed = true
      } else {
        flush()
        walk(child)
      }
    }
    flush()
  }
  if (descriptor.template?.ast) walk(descriptor.template.ast)
  return out
}
