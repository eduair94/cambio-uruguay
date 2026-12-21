// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as vue from 'vue'
import { describe, expect, it } from 'vitest'
import * as carAdvisorFigures from '../../utils/carAdvisorFigures'
import * as carParts from '../../utils/carParts'
import * as carsUtils from '../../utils/cars'
import type { CarPartsYearResponse } from '../../utils/carParts'
import type { PublicCarListing } from '../../utils/carsPublic'

// El bloque «Repuestos» de la vista rápida y de la ficha (components/cars/Parts.vue): tres filas por
// grupo, el golpe típico sólo con las tres piezas medidas, y «difícil» en ámbar, nunca en rojo.

const APP = join(__dirname, '..', '..')
const filename = join(APP, 'components/cars/Parts.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })

let lastFetchOptions: Record<string, unknown> = {}

function loadBlock(response: CarPartsYearResponse | null): vue.Component {
  const { content } = compileScript(descriptor, { id: 'car-parts', inlineTemplate: true })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {} as { default: vue.Component }
  new Function('exports', 'require', 'computed', 'useLazyFetch', outputText)(
    exports,
    (name: string) => {
      if (name === 'vue') return vue
      if (name === '~/utils/carParts') return carParts
      if (name === '~/utils/cars') return carsUtils
      if (name === '~/utils/carAdvisorFigures') return carAdvisorFigures
      throw new Error(`Unexpected module ${name}`)
    },
    vue.computed,
    (_url: unknown, options: Record<string, unknown>) => {
      lastFetchOptions = options
      return { data: vue.ref(response) }
    }
  )
  return exports.default
}

const slots = (tag: string) =>
  vue.defineComponent({
    setup:
      (_, { slots: s }) =>
      () =>
        vue.h(tag, [s.title?.(), s.end?.(), s.default?.()]),
  })

async function render(car: PublicCarListing, response: CarPartsYearResponse | null) {
  const { renderToString } = await import('vue/server-renderer')
  const app = vue.createSSRApp({ render: () => vue.h(loadBlock(response), { car }) })
  app.component('CarsFigureBlock', slots('section'))
  app.component('CollapsibleSection', slots('div'))
  app.component('DataTableTools', slots('table'))
  app.component('VChip', slots('span'))
  app.config.warnHandler = () => {}
  const root = document.createElement('div')
  root.innerHTML = await renderToString(app)
  return root
}

const grade = {
  ease: 'dificil',
  cost: 'caro',
  easeRank: 0.4,
  costIndex: 1.3,
  hitUyu: 14500,
  readAt: '2026-12-21',
} as const
const CAR = {
  key: 'ml-MLU1',
  marketSlug: 'chevrolet-onix',
  year: 2018,
  parts: grade,
} as unknown as PublicCarListing
const response = (hitUyu: number | null): CarPartsYearResponse => ({
  marketSlug: 'chevrolet-onix',
  model: 'Onix',
  readAt: '2026-12-21',
  year: {
    year: 2018,
    groups: {
      choque: { ease: 'dificil', easeScore: 0.4, cost: 'caro', costIndex: 1.3 },
      mecanica: { ease: 'facil', easeScore: 1, cost: 'promedio', costIndex: 1 },
      mantenimiento: { ease: null, easeScore: null, cost: 'economico', costIndex: 0.8 },
    },
    parts: [
      {
        key: 'capot',
        state: 'sin_oferta',
        offers: 0,
        sellers: 0,
        median: null,
        p25: null,
        p75: null,
      },
    ],
    grade: { ...grade, hitUyu },
  },
})

describe('bloque de repuestos', () => {
  it('tres filas por grupo, el golpe típico y difícil en ámbar', async () => {
    const root = await render(CAR, response(14500))
    for (const group of ['choque', 'mecanica', 'mantenimiento'])
      expect(root.querySelector(`[data-testid="car-parts-${group}"]`)).not.toBeNull()
    expect(root.querySelector('[data-testid="car-parts-hit"]')?.textContent?.trim()).toBe(
      'Un golpe delantero típico: ~$ 14.500 en piezas'
    )
    const choque = root.querySelector('[data-testid="car-parts-choque"]')!
    expect(choque.querySelector('.car-parts__ease--hard')?.textContent).toBe(
      'Difíciles de conseguir'
    )
    expect(choque.textContent).toContain('Salen 30 % más que los de un auto promedio')
    expect(root.querySelector('[data-testid="car-parts-mantenimiento"]')?.textContent).toContain(
      'Salen 20 % menos'
    )
    expect(root.innerHTML).not.toContain('text-error')
  })

  it('en un eléctrico la mecánica dice que no aplica, no «sin medir»', async () => {
    const base = response(14500)
    const electric: CarPartsYearResponse = {
      ...base,
      year: {
        ...base.year,
        groups: {
          ...base.year.groups,
          mecanica: { ease: null, easeScore: null, cost: null, costIndex: null },
        },
      },
    }
    const root = await render({ ...CAR, fuel: 'electrico' } as PublicCarListing, electric)
    const mecanica = root.querySelector('[data-testid="car-parts-mecanica"]')!
    expect(mecanica.textContent).toContain('No aplica: es eléctrico')
    expect(mecanica.textContent).not.toContain('sin medir')
  })

  it('sin golpe típico medido no hay frase', async () => {
    const root = await render(CAR, response(null))
    expect(root.querySelector('[data-testid="car-parts-hit"]')).toBeNull()
  })

  it('sin detalle todavía, el resumen del aviso', async () => {
    const root = await render(CAR, null)
    expect(root.querySelector('[data-testid="car-parts-summary"]')?.textContent?.trim()).toBe(
      'Repuestos difíciles · caros'
    )
  })

  it('sin calificación no aparece', async () => {
    const root = await render({ ...CAR, parts: null } as PublicCarListing, response(14500))
    expect(root.querySelector('[data-testid="car-parts"]')).toBeNull()
    expect(root.textContent?.trim()).toBe('')
  })
})

describe('Repuestos: cableado de la ficha y del pedido', () => {
  it('la clave del pedido sigue al auto: al pasar a otra ficha no se reusa el detalle del anterior', async () => {
    await render(CAR as PublicCarListing, null)
    const key = lastFetchOptions.key
    expect(typeof key).toBe('function')
    expect((key as () => string)()).toBe('car-parts-chevrolet-onix-2018')
  })

  it('la ruta conecta a la base antes de leer', () => {
    const route = readFileSync(join(APP, 'server/api/cars/repuestos/[slug].get.ts'), 'utf8')
    const connect = route.indexOf('await connectDb()')
    expect(connect).toBeGreaterThan(-1)
    expect(connect).toBeLessThan(route.indexOf('CarPartsReportModel.findOne'))
  })

  it('la ficha muestra el bloque aunque el auto no tenga seguridad ni consumo, y el título lo nombra', () => {
    const page = readFileSync(join(APP, 'pages/autos-usados-uruguay/[key].vue'), 'utf8')
    const section = page.match(/<section\s+v-if="([^"]+)"\s+id="seguridad-y-medidas"/)
    expect(section?.[1]).toContain('car.parts')
    const stack = page.match(/<div v-if="([^"]+)" class="car-figures__stack">/)
    expect(stack?.[1]).toContain('car.parts')
    // Lo nombra por la calificación del modelo o porque hay repuestos en venta, que se sabe en el navegador.
    expect(page).toMatch(/car\.value\?\.parts \|\| partsForSale\.value \? 'repuestos'/)
    expect(page).toContain('@available="partsForSale = $event"')
  })
})
