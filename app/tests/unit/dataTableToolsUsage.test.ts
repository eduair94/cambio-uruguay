import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * `<DataTableTools>` es el `VDataTable` con buscador, filtros y orden (components/DataTableTools.vue,
 * DESIGN.md → «The Long Table Has Tools Rule»). Reemplazó el 1/12/2026 a `<TableTools>`, que leía
 * las celdas del DOM. Tres formas de usarlo mal no fallan en ningún otro lado:
 *
 * - sin `:headers` o sin `:items`: dibuja una barra sobre una tabla vacía;
 * - con una tabla escrita adentro (la costumbre del componente anterior): el contenido de un slot
 *   sin nombre no va a ningún lado y la tabla desaparece sin error;
 * - dejándole `cu-mobile-cards` o `cu-stack-md`: son para las tablas escritas a mano; el
 *   `VDataTable` se apila solo, y esas clases le pisan la fila apilada.
 *
 * Y una del componente: la barra y la tabla tienen que cortar en el mismo ancho, que es el del
 * sitio (`mobileBreakpoint: 'md'`); eso lo mira `responsiveTablesStackMd.test.ts`.
 */
const USE = /<DataTableTools\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/DataTableTools>/g
const SELF_CLOSED = /<DataTableTools\b((?:[^>"']|"[^"]*"|'[^']*')*)\/>/g

function misuses(source: string): string[] {
  const found: string[] = []
  const check = (attrs: string, body: string, index: number) => {
    const line = source.slice(0, index).split('\n').length
    if (!/(?:^|\s):headers=/.test(attrs)) found.push(`${line}: sin :headers`)
    if (!/(?:^|\s):items=/.test(attrs)) found.push(`${line}: sin :items`)
    if (/cu-mobile-cards|cu-stack-md/.test(attrs)) found.push(`${line}: clase de tabla a mano`)
    if (/<(?:VTable|table|thead|tbody)\b/.test(body)) found.push(`${line}: tabla escrita adentro`)
  }
  for (const match of source.matchAll(USE)) check(match[1]!, match[2]!, match.index)
  for (const match of source.matchAll(SELF_CLOSED)) check(match[1]!, '', match.index)
  return found
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

// Se leen una sola vez, al cargar el archivo: tres pruebas releyendo 1.300 plantillas cada una
// se comen el tiempo de una prueba en una máquina ocupada.
const sources = ['pages', 'components', 'layouts']
  .flatMap(dir => vueFiles(join(appRoot, dir)))
  .map(file => ({
    name: relative(appRoot, file).replaceAll('\\', '/'),
    source: readFileSync(file, 'utf8'),
  }))

describe('DataTableTools recibe columnas y filas, no una tabla', () => {
  it('reconoce los cuatro usos equivocados', () => {
    expect(misuses('<DataTableTools :items="rows"></DataTableTools>')).toEqual(['1: sin :headers'])
    expect(misuses('<DataTableTools :headers="h" />')).toEqual(['1: sin :items'])
    expect(
      misuses('<DataTableTools :headers="h" :items="r" class="cu-mobile-cards"></DataTableTools>')
    ).toEqual(['1: clase de tabla a mano'])
    expect(
      misuses('<DataTableTools :headers="h" :items="r">\n<VTable></VTable>\n</DataTableTools>')
    ).toEqual(['1: tabla escrita adentro'])
  })

  it('acepta el uso normal, con slots de celda y con una comparación en un atributo', () => {
    expect(
      misuses(
        '<DataTableTools :headers="h" :items="r" :row-props="({ item }) => ({ a: item.n > 0 })" label="x">\n<template #item.name="{ item }">{{ item.name }}</template>\n</DataTableTools>'
      )
    ).toEqual([])
    expect(misuses('<DataTableTools :headers="h" :items="r" class="cu-roomy" />')).toEqual([])
  })

  it('se usa en algún lado (guarda de vacuidad)', () => {
    const used = sources.filter(({ source }) => source.includes('<DataTableTools'))
    expect(used.length).toBeGreaterThan(10)
  })

  it('ninguna página lo usa mal', () => {
    const offenders = sources.flatMap(({ name, source }) =>
      misuses(source).map(hit => `${name}:${hit}`)
    )
    expect(offenders).toEqual([])
  })

  it('ninguna página volvió al componente anterior', () => {
    const old = sources.filter(({ source }) => /<TableTools\b/.test(source))
    expect(old.map(({ name }) => name)).toEqual([])
  })
})
