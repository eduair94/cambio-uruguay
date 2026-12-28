// El texto llena la misma columna que las tablas y las tarjetas de su página.
//
// Por qué existe este archivo: hasta el 2026-12-27 el sitio cortaba cada párrafo y cada lista en 72ch
// (`cu-prose`, `cu-measure`, el layout y 650 reglas propias en 306 archivos). Una nota mostraba la
// tabla a 942 px y las viñetas de abajo a 620, y el dueño lo vio como lo que es: la página parecía
// cortada, con un hueco a la derecha en cada sección.
//
// Si este test falla: borrá el `max-width`. El ancho ya lo pone el layout. Un texto CENTRADO
// (`margin: … auto` o `text-align: center`) puede tener tope, porque el hueco queda parejo a los dos
// lados. DESIGN.md → «The Text Fills The Column Rule».
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const APP = resolve(__dirname, '../..')
/** Menos que esto es una celda, una etiqueta o un título corto, no un texto que cruza la página. */
const READING_CH = 56

/** En `px` y `rem` el tope también lo lleva un campo o un gráfico: sólo cuenta si la regla es de texto. */
const READING_PX = 540
const TEXT =
  /(?:^|[\s>+~(])(?:p|ul|ol|blockquote)(?:[:.[][^\s>+~]*)?$|\.[\w-]*(?:lead|lede|intro|prose|prosa|hint|note|copy)[\w-]*$/

const CAP =
  /(?<![\w-])max-(?:width|inline-size):\s*(?:(?:var|min)\([^)]*?)?(?<![\w.-])([\d.]+)(ch|px|rem)/g

const centred = (css: string) =>
  /margin[\w-]*:[^;]*\bauto\b/.test(css) || /text-align:\s*center/.test(css)

const caps = (css: string, isText: boolean) =>
  [...css.matchAll(CAP)]
    .filter(([, size, unit]) =>
      unit === 'ch'
        ? Number(size) >= READING_CH
        : isText && Number(size) * (unit === 'rem' ? 16 : 1) >= READING_PX
    )
    .map(m => m[0])

/** Los topes de lectura de un archivo: reglas de estilo y atributos `style`. */
export function textCaps(source: string, isCss = false): string[] {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const blocks = isCss
    ? [clean]
    : [...clean.matchAll(/^<style[^>]*>([\s\S]*?)^<\/style>/gm)].map(m => m[1] ?? '')
  // Partido por llaves: cada tramo es el cuerpo de la regla cuyo selector cierra el tramo anterior.
  const rules = blocks.flatMap(css => {
    const parts = css.split(/[{}]/)
    return parts.flatMap((body, i) => {
      const selector = ((parts[i - 1] ?? '').split(';').pop() ?? '').trim().replace(/\s+/g, ' ')
      const isText = selector.split(',').some(one => TEXT.test(one.trim()))
      return centred(body) ? [] : caps(body, isText).map(cap => `${selector} ${cap}`)
    })
  })
  if (isCss) return rules
  const inline = [...clean.matchAll(/<[a-z](?:"[^"]*"|[^">])*>/gi)].flatMap(([tag]) => {
    const style = tag.match(/(?<![:\w-])style="([^"]*)"/)?.[1] ?? ''
    return /\bmx-auto\b|\btext-center\b/.test(tag) || centred(style)
      ? []
      : caps(style, /^<(?:p|ul|ol|blockquote|ProseText)\b/.test(tag))
  })
  return [...rules, ...inline]
}

const files = (
  await glob(['{pages,components,layouts}/**/*.{vue,css}', 'assets/css/*.css'], {
    cwd: APP,
    posix: true,
  })
).sort()
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

describe('el texto llena la columna de su página', () => {
  it('reconoce un tope de lectura y deja el de un texto centrado o el de una celda', () => {
    const style = (css: string) => `<template><p /></template>\n<style scoped>\n${css}\n</style>\n`
    expect(textCaps(style('.a { max-width: 72ch; }'))).toHaveLength(1)
    expect(textCaps(style('.a { max-width: var(--x, 70ch); }'))).toHaveLength(1)
    expect(textCaps(style('@media (min-width: 1px) { .a p { max-inline-size: 65ch } }'))).toEqual([
      '.a p max-inline-size: 65ch',
    ])
    expect(textCaps('<template><p style="max-width: 75ch">x</p></template>')).toHaveLength(1)
    expect(textCaps('p { max-width: 72ch }', true)).toHaveLength(1)
    expect(textCaps(style('.a { max-width: min(72ch, 100%); }'))).toHaveLength(1)
    expect(textCaps(style('.hero-lead { max-width: 760px; }'))).toHaveLength(1)
    expect(textCaps(style('.a > p { max-width: 48rem; }'))).toHaveLength(1)
    expect(textCaps('<template><p style="max-width: 760px">x</p></template>')).toHaveLength(1)
    expect(textCaps(style('.search-form { max-width: 640px; }'))).toEqual([])
    expect(textCaps(style('.a { margin: 0 auto; max-width: 72ch; }'))).toEqual([])
    expect(textCaps(style('.a { max-width: 72ch; text-align: center; }'))).toEqual([])
    expect(textCaps(style('/* max-width: 72ch */ .a { max-width: 44ch; }'))).toEqual([])
    expect(
      textCaps('<template><p class="mx-auto" style="max-width: 60ch">x</p></template>')
    ).toEqual([])
  })

  it('ninguna página, componente ni hoja global corta el texto antes que la columna', () => {
    expect(files.length).toBeGreaterThan(500)
    const found = files.flatMap(file =>
      textCaps(read(file), file.endsWith('.css')).map(cap => `${file} → ${cap}`)
    )
    expect(found).toEqual([])
  })

  it('las clases que ponían ese tope no vuelven', () => {
    const back = files.filter(file => /(?<![\w-])cu-(?:prose|measure)(?![\w-])/.test(read(file)))
    expect(back).toEqual([])
  })
})
