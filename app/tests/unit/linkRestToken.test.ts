import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Ningún enlace del sitio lleva línea EN REPOSO (el dueño, 7/12/2026: «queda horrible», sobre los
 * títulos de tarjeta de /directorios-uruguay, que llevaban el subrayado propio del navegador). La
 * decisión vive en `assets/css/critical.css`: `--cu-link-line` vale `none` y la capa más baja le
 * saca a todo `a` el subrayado del navegador. Una página sigue escribiendo
 *
 *   .mi-enlace { text-decoration: var(--cu-link-line); }
 *
 * y nunca un `underline` pelado, que esquivaría la decisión. Un enlace DENTRO de una oración se
 * distingue por el peso (600), no por una línea: el color solo no le alcanza contra el texto
 * (WCAG 1.4.1). El hover tiene su propio token y su propio test (`linkHoverToken.test.ts`).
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
  it('critical.css apaga la línea, marca el enlace en la oración y corta la línea bajo los íconos', () => {
    const css = readFileSync(resolve(appRoot, 'assets/css/critical.css'), 'utf8')
    expect(css).toMatch(/:root\s*\{[^}]*--cu-link-line:\s*none;/)
    // El subrayado del navegador se va en la capa más baja: cualquier regla del sitio le gana.
    expect(css).toMatch(
      /@layer vuetify-core\.cu-links \{\s*(?:\/\*[\s\S]*?\*\/\s*)?a:any-link \{[^}]*text-decoration-line: none;/
    )
    // Dentro de una oración, el peso reemplaza a la línea (WCAG 1.4.1: el color solo no alcanza).
    // También en una fila de lista con texto, en una celda y en un span dentro del párrafo; no en
    // las listas que son sólo enlaces (`.cu-list-reset`) ni en las migas.
    const sentence = css.match(/:where\(([^{}]*)\)\s*> a:any-link \{\s*font-weight: 600;\s*\}/)
    expect(sentence).not.toBeNull()
    const contexts = sentence![1]!.replace(/\s+/g, ' ')
    for (const ctx of ['p,', 'dd,', 'blockquote,', 'figcaption,', 'td,', 'p > span']) {
      expect(contexts).toContain(ctx)
    }
    expect(contexts).toContain(':is(ul, ol):not(.cu-list-reset, .v-breadcrumbs) > li')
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
