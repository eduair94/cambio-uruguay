import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Vuetify 4 hands the list slots of VSelect / VAutocomplete / VCombobox the RAW item as `item`
// (`slots.item({ item: internal.raw, internalItem: internal, ... })`); the wrapper with `.raw`,
// `.title` and `.value` is `internalItem`. A slot that still destructures `item` and reads
// `item.raw.x` throws as soon as the menu renders: that is what Sentry CAMBIO-URUGUAY-BACKEND-N
// caught on /comparar-autos-usados-uruguay (2026-12-08, "Sumar un modelo", VVirtualScrollItem).

const ROOT = resolve(__dirname, '../..')
const DIRS = ['pages', 'components', 'layouts']

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return vueFiles(path)
    return path.endsWith('.vue') ? [path] : []
  })
}

/** Slots whose destructuring names `item` (not `internalItem: item`) and whose body reads `item.raw`. */
function offenders(source: string): string[] {
  const found: string[] = []
  const slot =
    /<template\s+#(item|selection|chip|subheader|divider)="\{([^}]*)\}">([\s\S]*?)<\/template>/g
  for (const match of source.matchAll(slot)) {
    const bindings = match[2]!.split(',').map(part => part.trim())
    const rawItem = bindings.some(binding => binding === 'item')
    if (rawItem && /\bitem\.raw\b/.test(match[3]!)) found.push(`#${match[1]}`)
  }
  return found
}

describe('Vuetify 4 list slots', () => {
  it('finds the old pattern it guards against', () => {
    expect(
      offenders(
        `<template #item="{ props: itemProps, item }"><VListItem :subtitle="item.raw.subtitle" /></template>`
      )
    ).toEqual(['#item'])
    expect(
      offenders(
        `<template #item="{ props: itemProps, internalItem: item }"><VListItem :subtitle="item.raw.subtitle" /></template>`
      )
    ).toEqual([])
  })

  it('never read item.raw from the raw item Vuetify 4 passes as `item`', () => {
    const bad = DIRS.flatMap(dir => vueFiles(join(ROOT, dir))).flatMap(file =>
      offenders(readFileSync(file, 'utf8')).map(slotName => `${relative(ROOT, file)} ${slotName}`)
    )
    expect(bad).toEqual([])
  })
})
