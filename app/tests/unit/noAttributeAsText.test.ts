import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * NINGÚN ATRIBUTO ESCRITO COMO TEXTO (2026-12-16).
 *
 * La migración de enlaces a `cu-link` (#683, 6/12/2026) agregó `class="cu-link"` al final de la
 * línea ANTERIOR al `<NuxtLink>` cuando la etiqueta abría en el renglón siguiente. Ahí ya no es
 * un atributo: es texto, y la página lo mostraba tal cual —«el impuesto: el class="cu-link" ITP
 * del 2 %»—. Lo encontró el barrido del 16/12 en producción: 7 en cuatro páginas (once veces en
 * `/coeficiente-de-reajuste-de-alquileres-uruguay`, porque una estaba en la fila de una tabla).
 * Ni lint ni prettier lo ven: para los dos es texto válido.
 *
 * El test saca las etiquetas de cada plantilla y busca, en lo que queda (el texto que ve el
 * lector), algo con forma de atributo: `class="…"`, `:to="…"`, `href="…"`, `v-if="…"`…
 */
const APP = join(__dirname, '..', '..')
const DIRS = ['pages', 'components', 'layouts']
const ATTRIBUTE_AS_TEXT =
  /(?:^|\s)(?:class|:class|style|href|:to|:href|v-if|v-for|target|rel)="[^"]*"/g

function vueFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...vueFiles(path))
    else if (entry.name.endsWith('.vue')) out.push(path)
  }
  return out
}

/** El texto de la plantilla sin las etiquetas (que pueden llevar `>` dentro de comillas). */
export function templateText(source: string): string {
  const start = source.indexOf('<template')
  const end = source.lastIndexOf('</template>')
  if (start < 0 || end < 0) return ''
  return source
    .slice(start, end)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, '\u0000')
}

export function attributesWrittenAsText(source: string): string[] {
  return [...templateText(source).matchAll(ATTRIBUTE_AS_TEXT)].map(match => match[0].trim())
}

describe('ningún atributo escrito como texto en las plantillas', () => {
  it('reconoce el caso que llegó a producción', () => {
    const broken = `<template>
      <p>
        negocia es el impuesto: el class="cu-link"
        <NuxtLink :to="localePath('/impuesto')">ITP del 2 %</NuxtLink>
      </p>
    </template>`
    expect(attributesWrittenAsText(broken)).toEqual(['class="cu-link"'])
  })

  it('no confunde un atributo de verdad, aunque la etiqueta ocupe varias líneas', () => {
    const ok = `<template>
      <p>
        negocia es el impuesto: el
        <NuxtLink
          class="cu-link"
          :to="localePath('/impuesto')"
          >ITP del 2 %</NuxtLink
        >, con un "dato" entre comillas en el texto.
      </p>
    </template>`
    expect(attributesWrittenAsText(ok)).toEqual([])
  })

  // Recorre el árbol entero (~1.300 plantillas): con el tiempo por defecto una máquina ocupada lo
  // corta antes de terminar de leer (pasó en la primera corrida, 11 s en frío). Igual que noSideTab.
  it('no queda ninguno en pages, components ni layouts', () => {
    const found: string[] = []
    for (const dir of DIRS) {
      for (const file of vueFiles(join(APP, dir))) {
        for (const hit of attributesWrittenAsText(readFileSync(file, 'utf8'))) {
          found.push(`${relative(APP, file).replace(/\\/g, '/')}: ${hit}`)
        }
      }
    }
    expect(found).toEqual([])
  }, 30_000)
})
