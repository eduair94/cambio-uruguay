import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-sfc'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * EL SITIO TIENE UN SOLO INDICADOR DE CARGA: `components/LoadingState.vue` (2026-12-01).
 *
 * Hasta ese día unos 60 lugares escribían «Cargando…» como texto suelto, cada uno a su manera: un
 * `<p>`, un `VAlert` informativo, un `<span>` gris, un `text-h6` debajo de un spinner de 64 px. El
 * dueño los encontró feos. `LoadingState` es siempre un indicador de Vuetify (spinner o skeleton)
 * con su rótulo, `role="status"` y el alto reservado, y este test frena el texto suelto que vuelva:
 *
 *   - un nodo de texto que es un mensaje de carga («Cargando…», «Carregando…», «Loading…»);
 *   - un `{{ t('…loading…') }}` / `{{ $t('…cargando…') }}` interpolado como texto;
 *   - un atributo estático `text="Cargando…"` (el `VAlert` que hacía de cargador).
 *
 * El rótulo va como `label` de `<LoadingState>`; para un plegable de forma conocida, `variant=
 * "skeleton"` con su `type`. Una sección, `variant="block"`. Una línea, el `inline` por defecto.
 * Lo que NO cuenta: `:loading` de botones y campos, `loading-text`/`aria-label` de un skeleton de
 * Vuetify, y una interpolación con más lógica (`pending ? t('loading') : t('results')` es el texto
 * de un encabezado que cambia, no un cargador).
 */

/** Un mensaje de carga escrito a mano: la palabra abre el texto, o la sigue «…»/«...». */
const LOADING_TEXT =
  /^(?:cargando|carregando|loading)\b|\b(?:cargando|carregando|loading)\b[^.!?]{0,80}(?:…|\.\.\.)/i

/** `t('x.loading')`, `$t('cargandoSucursales')`… solo, como expresión entera. */
const LOADING_KEY = /^\$?t\(\s*(['"`])[\w.-]*(?:loading|cargando|carregando)[\w.-]*\1\s*\)$/i

/**
 * Archivos que todavía tienen texto de carga suelto y se arreglan en el mismo PR (los edita otra
 * sesión en paralelo). Sólo puede achicarse.
 */
const ALLOW: Record<string, string> = {}

type Node = {
  type: number
  tag?: string
  content?: string | { content?: string }
  loc?: { start: { line: number } }
  props?: Array<{ type: number; name: string; value?: { content: string } }>
  children?: Node[]
  branches?: Node[]
}

/** Los mensajes de carga sueltos de una plantilla, como `línea texto`. */
function looseLoadingMessages(source: string): string[] {
  if (!/cargando|carregando|loading/i.test(source)) return []
  const ast = parse(source).descriptor.template?.ast as Node | undefined
  const found: string[] = []
  const visit = (node: Node) => {
    // Element: an existing LoadingState owns its label.
    if (node.type === 1) {
      if (node.tag === 'LoadingState' || node.tag === 'loading-state') return
      for (const prop of node.props ?? []) {
        if (prop.type === 6 && prop.name === 'text' && LOADING_TEXT.test(prop.value?.content ?? ''))
          found.push(`${node.loc?.start.line} text="${prop.value?.content}"`)
      }
    }
    // Text node.
    if (node.type === 2 && typeof node.content === 'string') {
      const text = node.content.replace(/\s+/g, ' ').trim()
      if (text && LOADING_TEXT.test(text)) found.push(`${node.loc?.start.line} ${text}`)
    }
    // Interpolation `{{ … }}`.
    if (node.type === 5 && typeof node.content === 'object') {
      const expr = (node.content.content ?? '').trim()
      if (LOADING_KEY.test(expr)) found.push(`${node.loc?.start.line} {{ ${expr} }}`)
    }
    for (const child of node.children ?? []) visit(child)
    for (const branch of node.branches ?? []) visit(branch)
  }
  if (ast) visit(ast)
  return found
}

const files = (await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true }))
  .map(file => ({ file, rel: relative(appRoot, file).replaceAll('\\', '/') }))
  .filter(({ rel }) => rel !== 'components/LoadingState.vue')

describe('loading states are LoadingState, never loose text', () => {
  it('recognizes the hand-written loaders', () => {
    const tpl = (body: string) => `<template><div>${body}</div></template>`
    expect(looseLoadingMessages(tpl('<p>Cargando tu lista…</p>'))).toEqual(['1 Cargando tu lista…'])
    expect(looseLoadingMessages(tpl('<VAlert type="info">Cargando…</VAlert>'))).toHaveLength(1)
    expect(looseLoadingMessages(tpl('<span>Carregando...</span>'))).toHaveLength(1)
    expect(looseLoadingMessages(tpl("<p>{{ $t('casaPage.loading') }}</p>"))).toHaveLength(1)
    expect(looseLoadingMessages(tpl('<p>{{ t("cargando") }}…</p>'))).toHaveLength(1)
    expect(looseLoadingMessages(tpl('<VAlert text="Cargando el mercado de hoy…" />'))).toHaveLength(
      1
    )
  })

  it('accepts LoadingState, Vuetify props and text that only mentions loading', () => {
    const tpl = (body: string) => `<template><div>${body}</div></template>`
    expect(looseLoadingMessages(tpl('<LoadingState :label="t(\'loading\')" />'))).toEqual([])
    expect(looseLoadingMessages(tpl('<LoadingState label="Cargando…" />'))).toEqual([])
    expect(looseLoadingMessages(tpl('<VBtn :loading="busy">Guardar</VBtn>'))).toEqual([])
    expect(
      looseLoadingMessages(tpl('<VSkeletonLoader type="article" loading-text="Cargando hilos…" />'))
    ).toEqual([])
    expect(
      looseLoadingMessages(tpl("<h2>{{ pending ? t('loading') : t('results') }}</h2>"))
    ).toEqual([])
    expect(looseLoadingMessages(tpl('<p>La página tarda en cargar por el mapa.</p>'))).toEqual([])
  })

  it('finds files to check', () => {
    expect(files.length).toBeGreaterThan(300)
  })

  it('no template writes a loading message as loose text', () => {
    const offenders = files.flatMap(({ file, rel }) =>
      looseLoadingMessages(readFileSync(file, 'utf8')).map(hit => `${rel}:${hit}`)
    )
    const allowed = offenders.filter(hit => hit.split(':')[0]! in ALLOW)
    expect(offenders.filter(hit => !allowed.includes(hit))).toEqual([])
  })

  it('the allowlist only names files that still need it', () => {
    const stale = Object.keys(ALLOW).filter(
      rel => !looseLoadingMessages(readFileSync(resolve(appRoot, rel), 'utf8')).length
    )
    expect(stale).toEqual([])
  })
})
