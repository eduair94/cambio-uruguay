// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { describe, expect, it } from 'vitest'
import * as carOwnershipUtils from '../../utils/carOwnership'

// El costo mensual es un botón que abre su desglose. A la vista sólo lo dice la flecha (pedido del
// dueño, 2026-12-03), así que el nombre, el tipo de popup y si está abierto tienen que llegar por texto.
const filename = join(__dirname, '..', '..', 'components/cars/MonthlyCost.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })

function load(): vue.Component {
  const { content } = compileScript(descriptor, { id: 'car-monthly-cost', inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {} as { default: vue.Component }
  const globals = {
    ref: vue.ref,
    computed: vue.computed,
    nextTick: vue.nextTick,
    defineAsyncComponent: () => ({ render: () => null }),
    useTrack: () => () => {},
  }
  new Function('exports', 'require', ...Object.keys(globals), outputText)(
    exports,
    (name: string) => (name === 'vue' ? vue : carOwnershipUtils),
    ...Object.values(globals)
  )
  return exports.default
}

describe('el botón del costo mensual', () => {
  it('dice qué abre a quien no ve la flecha, y si está abierto', async () => {
    const car = {
      ownership: {
        patente: { annualUyu: 26_541, basis: 'model', adverts: 4, sellers: 3 },
        monthly: { soa12: 10_879 },
      },
    }
    const app = vue.createApp({ render: () => vue.h(load(), { car }) })
    app.component('VBtn', (_: unknown, { attrs, slots }: vue.SetupContext) =>
      vue.h('button', attrs, slots.default?.())
    )
    app.component('VIcon', (_: unknown, { attrs }: vue.SetupContext) => vue.h('i', attrs))
    const host = document.createElement('div')
    app.mount(host)

    const button = host.querySelector('button')!
    expect(button.textContent?.replace(/\s+/g, ' ')).toContain('$ 10.879 por mes')
    expect(button.querySelector('.d-sr-only')?.textContent).toBe('Ver el desglose')
    expect(button.querySelector('i')?.getAttribute('aria-hidden')).toBe('true')
    expect(button.getAttribute('aria-haspopup')).toBe('dialog')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    button.click()
    await new Promise(resolve => setTimeout(resolve))
    expect(button.getAttribute('aria-expanded')).toBe('true')
    app.unmount()
  })

  it('sólo el botón va encima del enlace de la tarjeta: tocar la patente abre el aviso', () => {
    const css = descriptor.styles[0]!.content
    expect(css.match(/\.car-cost \{[^}]*\}/)?.[0]).not.toMatch(/position|z-index/)
    expect(css.match(/\.car-cost__open \{[^}]*\}/)?.[0]).toContain('z-index: 1')
  })
})
