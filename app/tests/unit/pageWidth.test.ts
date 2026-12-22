// El ancho de la página lo pone el layout, nunca la página.
//
// Por qué existe este archivo: el 2026-12-21 el dueño vio /novedades angosta (860 px) sobre un pie
// de 1224 y preguntó por qué el error se repetía. 125 raíces fijaban su propio `max-width`, con
// veinte valores distintos entre 720 y 1440 px, y pageContainer.test.ts sólo exigía que hubiera un
// <VContainer>. Cada página tenía sus bordes y al navegar el contenido saltaba de lugar.
//
// Si este test falla: borrá el `max-width` de la raíz. Para que el texto no quede en líneas largas,
// `cu-prose` en el contenedor (72ch). Para una página que es sólo un formulario corto,
// `cu-form-column` en su <VRow> y una línea en FORM_PAGES. DESIGN.md → «The Page Fills Its Column Rule».
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { glob } from 'glob'
import postcss from 'postcss'
import { compileStyle } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

const APP = resolve(__dirname, '../..')
const CONTAINERS = new Set(['VContainer', 'v-container'])
const WIDTH = /^(?:max-)?(?:width|inline-size)$/
const FILLS = new Set(['100%', 'none', 'auto'])

/** Páginas que son un formulario corto y nada más: su columna centrada queda angosta. */
const FORM_PAGES = ['pages/contacto.vue', 'pages/newsletter/index.vue', 'pages/offline.vue']

/** Bloques centrados con tope propio (≥ 600 px) adentro de una página: `archivo selector`. */
const CENTRED_BLOCKS = [
  'pages/alquiler-ideal-uruguay.vue .fit-editor', // formulario por pasos
  'pages/descuentos-con-tarjeta-uruguay/index.vue .fs-note', // aclaración de una línea bajo la lista
  'pages/guias/index.vue .gi-search', // buscador
  'pages/index.vue .exchange-card', // conversor de la portada
  'pages/index.vue .hero-content', // portada
  'pages/index.vue .hero-secondary', // portada
  'pages/pizarra.vue .pz-wrap', // layout widget, pantalla completa
  'pages/sillas-escritorio-uruguay/index.vue .empty-state', // mensaje de lista vacía
]

interface Tag {
  name: string
  attrs: string
}

/** El <VContainer> raíz (o el hijo del envoltorio raíz) y el envoltorio, si lo hay. */
function rootTags(template: string): Tag[] {
  const body = template.replace(/<!--[\s\S]*?-->/g, '')
  const tags = [...body.matchAll(/<([a-z][\w-]*)(?=[\s/>])((?:"[^"]*"|[^">])*)>/gi)]
    .slice(0, 2)
    .map(m => ({ name: m[1] as string, attrs: m[2] as string }))
  if (tags[0] && CONTAINERS.has(tags[0].name)) return [tags[0]]
  return tags[1] && CONTAINERS.has(tags[1].name) ? tags : []
}

const STYLE_BLOCK = /^<style([^>]*)>([\s\S]*?)<\/style>/gm

function cssRules(source: string, filename: string): postcss.Rule[] {
  const rules: postcss.Rule[] = []
  // Por texto y no con `parse` de Vue, que además arma el árbol del template de cientos de SFC.
  for (const [, attrs = '', content = ''] of source.matchAll(STYLE_BLOCK)) {
    if (!content.includes('width')) continue
    const lang = attrs.match(/lang="(\w+)"/)?.[1]
    // Sólo SCSS necesita compilarse: el CSS plano se lee directo.
    const code = lang
      ? compileStyle({
          source: content,
          filename,
          id: 'data-v-width',
          scoped: false,
          preprocessLang: lang as 'scss',
        }).code
      : content
    postcss.parse(code).walkRules(rule => {
      rules.push(rule)
    })
  }
  return rules
}

const decls = (rule: postcss.Rule) => rule.nodes.filter(n => n.type === 'decl')

/** Los topes de ancho que una página se pone en su propia raíz. */
export function ownWidths(source: string, filename = 'x.vue'): string[] {
  if (!/<(?:VContainer|v-container)\b/.test(source)) return []
  const start = source.indexOf('<template>') + '<template>'.length
  const template = source.slice(start, source.indexOf('\n</template>', start))
  const roots = rootTags(template)
  const found = roots.flatMap(({ attrs }) =>
    [...attrs.matchAll(/(?:max-width|maxWidth|(?<![\w-])width)['"]?\s*[:=][^;"]*/g)].map(m => m[0])
  )
  const classes = roots.flatMap(
    ({ attrs }) => attrs.match(/(?:^|\s)class="([^"]*)"/)?.[1]?.split(/\s+/) ?? []
  )
  for (const rule of cssRules(source, filename)) {
    const hits = rule.selectors.some(sel => {
      const last =
        sel
          .trim()
          .split(/[\s>+~]+/)
          .pop() ?? ''
      return classes.some(c => c && last.split(/(?=[.:[])/).includes(`.${c}`))
    })
    if (!hits) continue
    for (const d of decls(rule))
      if (WIDTH.test(d.prop) && !FILLS.has(d.value))
        found.push(`${rule.selector} ${d.prop}: ${d.value}`)
  }
  return found
}

/** Bloques de ≥ 600 px con tope y centrados: el mismo efecto, un nivel más adentro. */
function centredBlocks(source: string, filename: string): string[] {
  if (!/margin[^;]*auto/.test(source)) return []
  return cssRules(source, filename).flatMap(rule => {
    const map = new Map(decls(rule).map(d => [d.prop, d.value]))
    const cap = map.get('max-width')?.match(/^([\d.]+)(px|rem)$/)
    const centred = /\bauto\b/.test(`${map.get('margin') ?? ''} ${map.get('margin-inline') ?? ''}`)
    if (!cap || !centred) return []
    return Number(cap[1]) * (cap[2] === 'rem' ? 16 : 1) >= 600 ? [rule.selector] : []
  })
}

const files = (await glob('{pages,components}/**/*.vue', { cwd: APP, posix: true })).sort()
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

describe('el ancho de la página lo pone el layout', () => {
  it('reconoce cada forma de achicar la raíz', () => {
    const page = (attrs: string, css = '') =>
      `<template>\n  <VContainer ${attrs}>\n    <p>x</p>\n  </VContainer>\n</template>\n<style scoped>${css}</style>`
    expect(ownWidths(page('class="a"', '.a{max-width:860px}'))).toHaveLength(1)
    expect(
      ownWidths(page('class="a py-6"', '@media (min-width:1px){.x .a{max-width:78ch}}'))
    ).toHaveLength(1)
    expect(ownWidths(page('style="max-width: 900px"'))).toHaveLength(1)
    expect(ownWidths(page(`:style="{ maxWidth: '900px' }"`))).toHaveLength(1)
    expect(ownWidths(page('max-width="900"'))).toHaveLength(1)
    expect(
      ownWidths(page('class="a"', '.a p{max-width:72ch}.a-b{max-width:9px}.a{max-width:none}'))
    ).toEqual([])
    expect(
      ownWidths(
        '<template>\n  <div class="w">\n    <VContainer class="a">x</VContainer>\n  </div>\n</template>\n<style>.w{max-width:9px}.a{width:9px}</style>'
      )
    ).toHaveLength(2)
  })

  it('ninguna raíz fija su propio ancho', () => {
    const own = files.flatMap(file => ownWidths(read(file), file).map(w => `${file} → ${w}`))
    expect(own).toEqual([])
  })

  it('sólo las páginas de formulario usan cu-form-column', () => {
    expect(files.filter(file => read(file).includes('cu-form-column'))).toEqual(FORM_PAGES)
  })

  it('los bloques centrados con tope propio están declarados', () => {
    const found = files
      .filter(file => file.startsWith('pages/'))
      .flatMap(file => centredBlocks(read(file), file).map(sel => `${file} ${sel}`))
    expect(found.sort()).toEqual([...CENTRED_BLOCKS].sort())
  })
})
