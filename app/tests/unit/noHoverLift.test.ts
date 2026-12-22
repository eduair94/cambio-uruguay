import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Nada salta bajo el puntero (DESIGN.md, "The Still Card Rule"). Hasta el 21/12/2026 cuarenta
 * reglas subían 1 a 3 px la tarjeta, el chip o el botón entero al pasar el mouse; el dueño: «quitar
 * el efecto horrible de salto». Lo que se abre responde con borde, tinte o sombra. Un detalle de
 * adentro sí se puede mover (`.fila:hover .flecha`, el zoom de una foto en su marco): la regla mira
 * si lo que se mueve es el mismo elemento que está bajo el puntero.
 */
const MOVES = /^(?:transform\s*:.*(?:translate|scale|rotate)|(?:translate|scale)\s*:\s*(?!none))/

/** El último compuesto del selector lleva `:hover`: el elemento señalado es el que cambia. */
function isHoveredItself(selector: string): boolean {
  return selector.split(',').some(part => /:hover[^\s>+~]*$/.test(part.trim()))
}

function hoverMoves(css: string): Array<{ line: number; selector: string }> {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' '))
  const found: Array<{ line: number; selector: string }> = []
  const open: string[] = []
  let from = 0
  for (let at = 0; at < clean.length; at++) {
    const char = clean[at]!
    if (char !== '{' && char !== '}' && char !== ';') continue
    const text = clean.slice(from, at).replace(/\s+/g, ' ').trim()
    if (char !== '{' && MOVES.test(text) && isHoveredItself(open.at(-1) ?? '')) {
      found.push({ line: clean.slice(0, at).split('\n').length, selector: open.at(-1)! })
    }
    if (char === '{') open.push(text)
    if (char === '}') open.pop()
    from = at + 1
  }
  return found
}

/** El CSS de un archivo; en un `.vue`, sólo sus bloques de estilo, sin correr las líneas. */
function stylesOf(file: string): string {
  const source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (!source.includes(':hover')) return ''
  if (!file.endsWith('.vue')) return source
  let inside = false
  return source
    .split('\n')
    .map(line => {
      if (line.startsWith('<style')) {
        inside = true
        return ''
      }
      if (line.startsWith('</style')) inside = false
      return inside ? line : ''
    })
    .join('\n')
}

const files = await glob('{pages,components,layouts,assets}/**/*.{vue,css,scss}', {
  cwd: appRoot,
  absolute: true,
})

describe('nothing jumps under the pointer', () => {
  it('recognizes a hovered element that moves', () => {
    expect(hoverMoves('.a:hover {\n  transform: translateY(-3px);\n}')).toEqual([
      { line: 2, selector: '.a:hover' },
    ])
    expect(hoverMoves('.a:hover, .a:focus-visible { scale: 1.02 }')).toHaveLength(1)
    expect(hoverMoves('.a { &:hover { color: red; translate: 3px; } }')).toHaveLength(1)
    expect(
      hoverMoves('@media (hover: hover) { .a li:hover { transform: scale(1.1); } }')
    ).toHaveLength(1)
  })

  it('accepts a detail that moves inside it, and a reset', () => {
    expect(hoverMoves('.a:hover .arrow { transform: translateX(3px); }')).toEqual([])
    expect(hoverMoves('.a { &:hover { .v-icon { transform: translateX(2px); } } }')).toEqual([])
    expect(hoverMoves('.a:hover { transform: none; }')).toEqual([])
    expect(hoverMoves('/* :hover { */ .a { transform: translateY(-3px); }')).toEqual([])
  })

  it('finds files to check', () => {
    expect(files.length).toBeGreaterThan(50)
  })

  it('no stylesheet moves what is under the pointer', () => {
    const offenders = files.flatMap(file =>
      hoverMoves(stylesOf(file)).map(
        rule => `${relative(appRoot, file).replaceAll('\\', '/')}:${rule.line} ${rule.selector}`
      )
    )
    expect(offenders).toEqual([])
  })
})
