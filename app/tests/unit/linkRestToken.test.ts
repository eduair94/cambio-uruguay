import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * La línea que un enlace lleva EN REPOSO es una sola en todo el sitio: `--cu-link-line`, definida en
 * `assets/css/critical.css` (un pelo del color del texto al 40 %). Una página escribe
 *
 *   .mi-enlace { text-decoration: var(--cu-link-line); }
 *
 * y nunca un `underline` pelado: el atajo `text-decoration` reinicia el grosor y el color, y hasta
 * el 30/11/2026 había 38 reglas que dibujaban así una barra gruesa del color pleno del enlace. El
 * dueño lo vio en «Seguí leyendo», donde además la barra corría por debajo de los íconos: eso lo
 * corta la otra regla que se comprueba acá. El hover tiene su propio token y su propio test
 * (`linkHoverToken.test.ts`).
 */
const UNDERLINE = /text-decoration(?:-line)?:\s*underline[^;}]*/g

function styleOf(source: string, file: string): string {
  if (file.endsWith('.css')) return source
  const at = source.indexOf('<style')
  return at < 0 ? '' : source.slice(at)
}

/** Las reglas en reposo (sin :hover ni :focus) que subrayan sin el token, como `archivo selector`. */
function bareRestUnderlines(css: string): string[] {
  const found: string[] = []
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, m => ' '.repeat(m.length))
  for (const rule of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = rule[1]!.trim().replace(/\s+/g, ' ')
    if (/:hover|:focus/.test(selector)) continue
    for (const match of rule[2]!.matchAll(UNDERLINE)) {
      found.push(`${selector} → ${match[0].trim()}`)
    }
  }
  return found
}

describe('la línea de un enlace en reposo', () => {
  it('critical.css define el token y corta la línea bajo los íconos', () => {
    const css = readFileSync(resolve(appRoot, 'assets/css/critical.css'), 'utf8')
    expect(css).toMatch(
      /--cu-link-line:\s*underline 1px color-mix\(in srgb, currentColor 40%, transparent\);/
    )
    // Un `.v-icon` es una caja flex: dentro de un enlace que también es flex recibía la línea.
    // Y en la capa de overrides, no suelta: sin capa le ganaba a `d-none` y mostraba íconos ocultos.
    expect(css).toMatch(
      /@layer vuetify-overrides\.cu-link-icons \{\s*:where\(a, \[role='link'\]\) :where\(\.v-icon\) \{\s*display: inline-block;\s*\}\s*\}/
    )
  })

  it('la línea de un enlace nunca se anima (el dueño, 30/11/2026: «se ve horrible»)', () => {
    const css = readFileSync(resolve(appRoot, 'assets/css/critical.css'), 'utf8').replace(
      /\/\*[\s\S]*?\*\//g,
      ''
    )
    expect(css).not.toMatch(/@keyframes\s+cu-ink/)
    // Ninguna animación ni transición toca la decoración del texto.
    expect(css).not.toMatch(/(?:animation|transition)[^;{}]*(?:text-decoration|underline|ink)/)
    // La línea del hover es fija: un pelo, 72 % del color del texto.
    expect(css).toMatch(
      /text-decoration-color: color-mix\(in srgb, currentColor 72%, transparent\) !important;/
    )
  })

  it('ninguna regla subraya en reposo sin pasar por el token', async () => {
    const files = await glob('{components,pages,layouts,assets}/**/*.{vue,css}', {
      cwd: appRoot,
      absolute: true,
      ignore: ['**/node_modules/**'],
    })
    const offenders: string[] = []
    for (const file of files) {
      const css = styleOf(readFileSync(file, 'utf8'), file)
      for (const found of bareRestUnderlines(css)) {
        offenders.push(`${relative(appRoot, file).replace(/\\/g, '/')}: ${found}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('el detector ve el atajo y la propiedad larga, y deja pasar el token y el hover', () => {
    expect(bareRestUnderlines('.a { text-decoration: underline; }')).toHaveLength(1)
    expect(bareRestUnderlines('.a { text-decoration-line: underline }')).toHaveLength(1)
    expect(bareRestUnderlines('.a { text-decoration: var(--cu-link-line); }')).toEqual([])
    expect(bareRestUnderlines('.a:hover { text-decoration: underline; }')).toEqual([])
    expect(bareRestUnderlines('/* text-decoration: underline */ .a { color: red }')).toEqual([])
  })
})
