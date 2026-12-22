import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * `localePath` no es global: cada `.vue` que lo usa tiene que pedirlo con `useLocalePath()`. Si
 * falta, el build pasa y la página entera responde 500 («localePath is not a function»). Pasó el
 * 22/12/2026 en /factura-de-ute-uruguay al sumarle un enlace.
 */
// Los comentarios se quitan sólo para buscar el uso: un `/*` adentro de una URL no es un comentario y
// se llevaría la declaración.
function usesUndeclaredLocalePath(source: string): boolean {
  const code = source.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
  return /(?<![\w$.])localePath\(/.test(code) && !/\blocalePath\s*=\s*useLocalePath\(/.test(source)
}

describe('localePath', () => {
  it('distingue el uso sin declarar', () => {
    const link = `<template><NuxtLink :to="localePath('/x')" /></template>`
    expect(usesUndeclaredLocalePath(link)).toBe(true)
    expect(
      usesUndeclaredLocalePath(`${link}<script setup>const localePath = useLocalePath()</script>`)
    ).toBe(false)
    expect(usesUndeclaredLocalePath(`<!-- <A :to="localePath('/x')" /> --><template />`)).toBe(
      false
    )
  })

  it('todo componente que lo usa lo declara', async () => {
    const files = await glob('**/*.vue', {
      cwd: appRoot,
      absolute: true,
      ignore: ['**/node_modules/**', '**/.nuxt/**', '**/.output/**', '**/dist/**'],
    })
    expect(files.length).toBeGreaterThan(100)
    const missing = files
      .filter(file => usesUndeclaredLocalePath(readFileSync(file, 'utf8')))
      .map(file => relative(appRoot, file).replaceAll('\\', '/'))
    expect(missing).toEqual([])
  })
})
