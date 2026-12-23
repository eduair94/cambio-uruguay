import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Un ícono conserva la caja flex de Vuetify, que CENTRA el dibujo. En un teléfono con la letra
 * agrandada, el navegador interno de X, Instagram o Facebook agranda el dibujo pero no la caja de
 * `1em`: 31 px de lupa en 24 px de caja. Con la caja flex lo que sobra se reparte a los cuatro
 * lados; con `block` o `inline-block` se va todo abajo y a la derecha, y el ícono se sale de su
 * botón. Pasó en todos los íconos dentro de enlaces (el dueño, 23/12/2026: «header totalmente
 * rota») por una regla global, y con la letra normal no se ve nada: por eso lo cuida un test.
 *
 * Para reproducirlo: vista de teléfono en Chrome y `html { text-size-adjust: 130% }`.
 */
const CENTRED = new Set(['flex', 'inline-flex', 'none', 'inherit', 'revert-layer'])

/** Las reglas cuyo sujeto es un `.v-icon` y le cambian la caja, como `selector → display`. */
function uncentredIcons(css: string): string[] {
  const found: string[] = []
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const rule of clean.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    // `:where(…)`, `:deep(…)` e `:is(…)` se abren; lo que está en un `:not(…)` no es el sujeto.
    const selectors = rule[1]!.replace(/:not\([^)]*\)/g, '').replace(/[()]/g, ' ')
    const icons = selectors.split(',').filter(selector => {
      const subject = selector
        .trim()
        .split(/[\s>+~]/)
        .at(-1)!
      return /\.v-icon(?![\w-])/.test(subject)
    })
    if (!icons.length) continue
    const display = rule[2]!.match(/(?:^|;)\s*display:\s*([\w-]+)/)?.[1]
    if (display && !CENTRED.has(display)) found.push(`${rule[1]!.trim()} → ${display}`)
  }
  return found
}

describe('la caja de un ícono', () => {
  it('ninguna regla del sitio le saca el centrado', async () => {
    const files = await glob('{components,pages,layouts,assets}/**/*.{vue,css}', {
      cwd: appRoot,
      absolute: true,
      ignore: ['**/node_modules/**'],
    })
    expect(files.length).toBeGreaterThan(100)
    const offenders: string[] = []
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      const css = file.endsWith('.css') ? source : source.slice(source.indexOf('<style') >>> 0)
      for (const found of uncentredIcons(css)) {
        offenders.push(`${relative(appRoot, file).replace(/\\/g, '/')}: ${found}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('el detector ve la regla que lo rompió y deja pasar lo que no toca la caja', () => {
    expect(
      uncentredIcons(
        "@layer x { :where(a, [role='link']) :where(.v-icon) { display: inline-block; } }"
      )
    ).toHaveLength(1)
    expect(uncentredIcons('.a :deep(.v-icon) { color: red; display: block }')).toHaveLength(1)
    expect(uncentredIcons('.a .v-icon { display: none; }')).toEqual([])
    expect(uncentredIcons('.a .v-icon { display: inline-flex; }')).toEqual([])
    expect(uncentredIcons('.v-icon + span { display: block; }')).toEqual([])
    expect(uncentredIcons('.v-icon__svg { display: block; }')).toEqual([])
  })
})
