// @vitest-environment jsdom
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, type Component } from 'vue'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const APP = join(__dirname, '..', '..')
const load = (path: string): Component =>
  evaluateComponent(compileComponent(`components/${path}.vue`, path.toLowerCase()))
const RangeScale = load('RangeScale')
const OfTen = load('OfTen')
const LevelMeter = load('LevelMeter')
const EngravedHead = load('EngravedHead')
const ValueColumns = load('cars/ValueColumns')

const mounted: Array<() => void> = []
function mount(component: Component, props: Record<string, unknown>): HTMLElement {
  const host = document.createElement('div')
  const app = createApp({ render: () => h(component, props) })
  registerStubs(app)
  app.mount(host)
  mounted.push(() => app.unmount())
  return host
}
afterEach(() => mounted.splice(0).forEach(unmount => unmount()))

const left = (el: Element | null) => (el as HTMLElement).style.left

describe('RangeScale', () => {
  const props = { min: 0, max: 200, band: [50, 100], value: 150, label: 'todo en palabras' }

  it('ubica la franja, la mediana, las marcas y el precio sobre el mismo eje', () => {
    const el = mount(RangeScale, { ...props, median: 80, marks: [20, 180] })
    const band = el.querySelector<HTMLElement>('.range-scale__band')!
    expect([band.style.left, band.style.width]).toEqual(['25%', '25%'])
    expect(left(el.querySelector('.range-scale__median'))).toBe('40%')
    expect([...el.querySelectorAll('.range-scale__mark')].map(left)).toEqual(['10%', '90%'])
    expect(left(el.querySelector('.range-scale__marker'))).toBe('75%')
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('todo en palabras')
  })

  it('cerca de una punta la etiqueta se apoya hacia adentro', () => {
    const edge = (value: number) =>
      mount(RangeScale, { ...props, value, valueLabel: 'Este' }).querySelector(
        '.range-scale__label'
      )!.className
    expect(edge(5)).toContain('--start')
    expect(edge(195)).toContain('--end')
    expect(edge(100)).not.toMatch(/--(start|end)/)
  })
})

describe('las piezas de la ficha', () => {
  it('OfTen dibuja diez y llena las que dice, con la frase para el lector de pantalla', () => {
    const el = mount(OfTen, { count: 3, label: '3 de cada 10' })
    expect(el.querySelectorAll('.of-ten__mark')).toHaveLength(10)
    expect(el.querySelectorAll('.of-ten__mark--on')).toHaveLength(3)
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('3 de cada 10')
  })

  it('LevelMeter llena tantos pasos como el nivel', () => {
    const el = mount(LevelMeter, { level: 2 })
    expect(el.querySelectorAll('.level-meter__step--on')).toHaveLength(2)
  })

  it('las columnas guardan la proporción de sus valores y escriben la cifra', () => {
    const el = mount(ValueColumns, {
      label: 'serie',
      columns: [
        { id: 'a', title: 'Hoy', value: 10_000, on: true },
        { id: 'b', title: '1 año', value: 5_000 },
      ],
    })
    const shares = [...el.querySelectorAll<HTMLElement>('.value-columns__item')].map(item =>
      item.style.getPropertyValue('--share')
    )
    expect(shares).toEqual(['1.000', '0.500'])
    expect(el.textContent).toContain('10.000')
  })

  it('el grabado es un adorno: sin texto alternativo y sin apuro por cargar', () => {
    const img = mount(EngravedHead, { art: 'ficha-senar' }).querySelector('img')!
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('loading')).toBe('lazy')
    expect(img.getAttribute('src')).toBe('/img/grabados/ficha-senar.webp')
  })

  it('cada grabado que un título pide existe y pesa menos de 100 KB', () => {
    const files = ['components', 'pages'].flatMap(dir =>
      readdirSync(join(APP, dir), { recursive: true, encoding: 'utf8' })
        .filter(file => file.endsWith('.vue'))
        .map(file => join(APP, dir, file))
    )
    const arts = files.flatMap(file =>
      [...readFileSync(file, 'utf8').matchAll(/<EngravedHead art="([\w-]+)"/g)].map(
        match => match[1]!
      )
    )
    expect(arts.length).toBeGreaterThanOrEqual(4)
    for (const art of arts) {
      const path = join(APP, 'public/img/grabados', `${art}.webp`)
      expect(existsSync(path), art).toBe(true)
      expect(statSync(path).size, art).toBeLessThan(100_000)
    }
  })
})
