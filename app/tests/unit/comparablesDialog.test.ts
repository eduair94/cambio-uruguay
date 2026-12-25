// @vitest-environment jsdom
// El popup con los avisos detrás de una mediana (components/directory/ComparablesDialog.vue): que
// pida la lista al abrirse, no dos veces la misma, que un error se pueda reintentar y que la
// respuesta tardía de otro aviso no reemplace a la que se mira.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as vue from 'vue'
import * as format from '../../utils/format'
import type { ComparablesResponse } from '../../utils/listingComparables'

const filename = resolve(__dirname, '../../components/directory/ComparablesDialog.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const script = compileScript(descriptor, { id: 'comparables-dialog', inlineTemplate: true }).content

/** Los demás componentes, sólo con lo que se mira acá: sus ranuras, sus datos y sus avisos. */
const box = (name: string) =>
  vue.defineComponent({
    name,
    inheritAttrs: false,
    setup:
      (_, { slots, attrs }) =>
      () =>
        vue.h(
          'div',
          { 'data-is': name, 'data-n': (attrs.items as unknown[])?.length, onRetry: attrs.onRetry },
          [
            attrs.facts
              ? (attrs.facts as { label: string; value: string }[])
                  .map(fact => `${fact.label} ${fact.value}`)
                  .join(' | ')
              : null,
            slots.title?.(),
            slots.default?.(),
          ]
        ),
  })

function load(fetchImpl: (url: string) => Promise<ComparablesResponse>) {
  const { outputText } = ts.transpileModule(script, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const fetch = vi.fn(fetchImpl)
  const context: Record<string, unknown> = {
    ...vue,
    exports: {},
    require: (name: string) => {
      if (name === 'vue') return { ...vue, resolveComponent: (n: string) => box(n) }
      if (name === '~/utils/format') return format
      throw new Error(`Unexpected import: ${name}`)
    },
    useOverlayHistory: () => {},
    $fetch: fetch,
  }
  runInNewContext(outputText, context)
  return { component: (context.exports as { default: vue.Component }).default, fetch }
}

const group = (id: string, n: number) => ({
  id,
  label: `${id} usada`,
  medianUsd: 197,
  n,
  items: Array.from({ length: n }, (_, index) => ({ id: `${id}-${index}` })) as never,
})
const settle = async () => {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve()
  await vue.nextTick()
}

let app: vue.App | null = null
afterEach(() => app?.unmount())

function mount(component: vue.Component, from: string, count: number | null = 6) {
  const state = vue.reactive({ open: true, source: { from, count } })
  const host = document.createElement('div')
  app = vue.createApp(() =>
    vue.h(component, {
      ...state,
      source: { ...state.source },
      'onUpdate:open': (value: boolean) => (state.open = value),
    })
  )
  app.mount(host)
  const is = (name: string) => [...host.querySelectorAll<HTMLElement>(`[data-is="${name}"]`)]
  return { state, host, is }
}

describe('el popup de avisos comparables', () => {
  it('una sola muestra: las dos cifras y la lista, sin plegables', async () => {
    const { component, fetch } = load(async () => ({ priceUsd: 95, groups: [group('cpu', 6)] }))
    const { state, host, is } = mount(component, '/a')
    expect(is('LoadingState')).toHaveLength(1)
    await settle()
    expect(host.textContent).toContain('cpu usada')
    expect(is('FactsGrid')[0]!.textContent).toMatch(/Este aviso .*95.* \| Mediana .*197/)
    expect(is('DirectoryComparablesList')[0]!.dataset.n).toBe('6')
    expect(is('CollapsibleSection')).toHaveLength(0)

    // Cerrar y volver a abrir no la pide de nuevo.
    state.open = false
    await settle()
    state.open = true
    await settle()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('una PC contra sus piezas: un plegable por pieza, sin una mediana que no es la suya', async () => {
    for (const groups of [[group('cpu', 6), group('gpu', 3)], [group('cpu', 6)]]) {
      const { component } = load(async () => ({ priceUsd: 700, groups }))
      const { is } = mount(component, '/a', null)
      await settle()
      expect(is('CollapsibleSection')).toHaveLength(groups.length)
      expect(is('FactsGrid')).toHaveLength(0)
      app?.unmount()
      app = null
    }
  })

  it('un error se dice, y abrirlo otra vez lo reintenta', async () => {
    let fails = true
    const { component, fetch } = load(async () => {
      if (fails) throw new Error('503')
      return { priceUsd: 95, groups: [group('cpu', 6)] }
    })
    const { state, is } = mount(component, '/a')
    await settle()
    expect(is('LoadError')).toHaveLength(1)
    fails = false
    state.open = false
    await settle()
    state.open = true
    await settle()
    expect(is('LoadError')).toHaveLength(0)
    expect(is('DirectoryComparablesList')).toHaveLength(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('la respuesta tardía del aviso anterior no pisa la del que se mira', async () => {
    const answers = new Map<string, (value: ComparablesResponse) => void>()
    const { component } = load(url => new Promise(done => answers.set(url, done)))
    const { state, host } = mount(component, '/a')
    state.open = false
    await settle()
    state.source.from = '/b'
    state.open = true
    await settle()
    answers.get('/b')!({ priceUsd: 95, groups: [group('gpu', 3)] })
    await settle()
    answers.get('/a')!({ priceUsd: 95, groups: [group('cpu', 6)] })
    await settle()
    expect(host.textContent).toContain('gpu usada')
    expect(host.textContent).not.toContain('cpu usada')
  })
})
