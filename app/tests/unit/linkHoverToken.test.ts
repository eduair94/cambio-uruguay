import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * La interacción de un enlace se define UNA vez, en `assets/css/critical.css` ("Links: the line is
 * inked in"). Lo único que escribe una página en su regla de hover es el token:
 *
 *   .mi-enlace:hover { text-decoration: var(--cu-link-hover, underline); }
 *
 * Hasta el 30/11/2026 había 198 reglas con un `underline` pelado, una por página. En el teléfono
 * `:hover` queda pegado después del toque, así que el título de cada tarjeta quedaba subrayado
 * bajo el dedo; el token vale `none` donde no hay puntero y el toque responde con el resaltado
 * del navegador. Un `underline` directo en una regla de hover se saltea las dos cosas.
 */
const UNDERLINE = /text-decoration(?:-line)?:\s*underline[^;}]*/g

/** Las reglas de hover/focus que subrayan sin pasar por el token, como `archivo:línea selector`. */
function bareHoverUnderlines(source: string): Array<{ line: number; selector: string }> {
  const found: Array<{ line: number; selector: string }> = []
  for (const match of source.matchAll(UNDERLINE)) {
    const at = match.index
    const open = source.lastIndexOf('{', at)
    if (open < 0 || source.slice(open, at).includes('}')) continue
    const start = Math.max(
      source.lastIndexOf('}', open),
      source.lastIndexOf(';', open),
      source.lastIndexOf('>', open)
    )
    const selector = source
      .slice(start + 1, open)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!/:hover|:focus/.test(selector)) continue
    found.push({ line: source.slice(0, at).split('\n').length, selector })
  }
  return found
}

const files = await glob('{pages,components,layouts,assets}/**/*.{vue,css,scss}', {
  cwd: appRoot,
  absolute: true,
})

describe('a hover rule underlines through the site token', () => {
  it('recognizes a bare underline in a hover or focus rule', () => {
    expect(bareHoverUnderlines('.a:hover {\n  text-decoration: underline;\n}')).toEqual([
      { line: 2, selector: '.a:hover' },
    ])
    expect(
      bareHoverUnderlines('.a:hover,\n.a:focus-visible { color: red; text-decoration: underline }')
    ).toHaveLength(1)
    expect(bareHoverUnderlines('.a { &:hover { text-decoration-line: underline; } }')).toHaveLength(
      1
    )
  })

  it('accepts the token and a link underlined at rest', () => {
    expect(
      bareHoverUnderlines('.a:hover { text-decoration: var(--cu-link-hover, underline); }')
    ).toEqual([])
    expect(bareHoverUnderlines('.a { text-decoration: underline; }')).toEqual([])
    expect(
      bareHoverUnderlines('/* on :hover it lifts */\n.a { text-decoration: underline; }')
    ).toEqual([])
  })

  it('finds files to check', () => {
    expect(files.length).toBeGreaterThan(50)
  })

  it('no stylesheet underlines on hover by hand', () => {
    const offenders = files.flatMap(file =>
      bareHoverUnderlines(readFileSync(file, 'utf8')).map(
        rule => `${relative(appRoot, file).replaceAll('\\', '/')}:${rule.line} ${rule.selector}`
      )
    )
    expect(offenders).toEqual([])
  })

  // Desde el 1/12/2026 ningún enlace se subraya bajo el puntero (el dueño: «efecto horrible»).
  // Un enlace con línea en reposo la entinta en su lugar (72 %), sin moverla ni engrosarla.
  it('the token is defined once, and no underline appears on hover', () => {
    const critical = readFileSync(resolve(appRoot, 'assets/css/critical.css'), 'utf8')
    expect(critical).toMatch(/:root\s*\{[^}]*--cu-link-hover:\s*none;/)
    expect(critical.match(/--cu-link-hover:/g)).toHaveLength(1)
    expect(critical).toMatch(
      /text-decoration-color:\s*color-mix\(in srgb, currentColor 72%, transparent\) !important/
    )
  })
})
