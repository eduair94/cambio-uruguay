// @vitest-environment jsdom
// La torre en una página que ya llegó dibujada del servidor. Ahí Nuxt monta un componente `.client`
// con un hueco y recién después dibuja su plantilla, así que en `onMounted` el lienzo todavía no
// existe: el 23/12/2026 eso tumbó /armar-pc-uruguay entera para quien entraba directo, y el e2e, que
// llega navegando, no lo vio.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as computadoras from '../../utils/computadoras'
import * as motionPresets from '../../utils/motionPresets'
import * as pcBuilder from '../../utils/pcBuilder'
import * as pcTower from '../../utils/pcTower'

const MODULES: Record<string, object> = {
  vue,
  vuetify: {
    useTheme: () => ({
      name: vue.ref('light'),
      current: vue.ref({ dark: false, colors: { primary: '#1565c0' } }),
    }),
  },
  '~/utils/computadoras': computadoras,
  '~/utils/motionPresets': motionPresets,
  '~/utils/pcBuilder': pcBuilder,
  '~/utils/pcTower': pcTower,
}

function tower(): vue.Component {
  const filename = join(__dirname, '../../components/pc/Tower.client.vue')
  const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
  const { content } = compileScript(descriptor, { id: 'tower', inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const module = { exports: {} as { default: vue.Component } }
  const auto = ['ref', 'shallowRef', 'computed', 'watch', 'onBeforeUnmount']
  new Function('module', 'exports', 'require', 'useI18n', ...auto, outputText)(
    module,
    module.exports,
    (name: string) => MODULES[name],
    () => ({ t: (key: string) => key }),
    ...auto.map(name => vue[name as keyof typeof vue])
  )
  return module.exports.default
}

/** Lo que hace `createClientOnly` de Nuxt al activar la página. */
function hydrating(component: vue.Component): vue.Component {
  const own = component as { setup: (props: object, context: object) => unknown }
  return {
    ...own,
    setup(props: object, context: object) {
      const mounted = vue.shallowRef(false)
      vue.onMounted(() => (mounted.value = true))
      const render = own.setup(props, context) as (...args: unknown[]) => vue.VNode
      return (...given: unknown[]) =>
        mounted.value ? vue.h(render(...given)) : vue.createCommentVNode('placeholder')
    },
  } as vue.Component
}

const observe = vi.fn()
beforeEach(() => {
  observe.mockClear()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      disconnect() {}
      observe(target: unknown) {
        if (!(target instanceof Element)) throw new TypeError('parameter 1 is not of type Element')
        observe(target)
      }
    }
  )
})
afterEach(() => vi.unstubAllGlobals())

it.each([
  ['llegando de otra página', (component: vue.Component) => component],
  ['activando la que dibujó el servidor', hydrating],
])('espera a su lienzo: %s', async (_, wrap) => {
  const errors: unknown[] = []
  const app = vue.createApp(wrap(tower()), { slots: {}, missing: [] })
  app.config.errorHandler = error => errors.push(error)
  app.config.warnHandler = () => {}
  const host = document.createElement('div')
  app.mount(host)
  await vue.nextTick()
  await vue.nextTick()
  expect(errors).toEqual([])
  expect(observe).toHaveBeenCalledTimes(1)
  expect(observe).toHaveBeenCalledWith(host.querySelector('[data-testid="pc-tower"]'))
  app.unmount()
})
