// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { layoutSharePills, pillHeight } from '../../utils/shareCard'
import { joinShareFilters, pageShareFilters } from '../../utils/shareFilters'

const measure = (text: string, size: number) => text.length * size * 0.55
/** The search the owner shared on 2026-12-27: the card left the body type out. */
const SUV = ['SUV o crossover', 'Desde 2022', 'Hasta US$ 25.000', 'Hasta 50.000 km']

describe('the filters the page shows', () => {
  it('reads every chip, folded or not, once each and with its parts', () => {
    const page = document.createElement('div')
    const chip = (...parts: string[]) =>
      `<span data-share-filter>${parts.map(part => `<span>${part}</span>`).join('')}</span>`
    page.innerHTML = `
      <button><span>SUV o crossover</span></button>
      <div style="display:none">${chip('SUV o crossover')}${chip(' Hasta 50.000\n km ')}</div>
      <span data-share-filter="Más de $ 10.000 a $ 15.000">10.000–15.000</span>
      <div>${chip('Core i5-8350U', '8 GB')}${chip('SUV o crossover')}</div>`
    expect(pageShareFilters(page)).toEqual([
      'SUV o crossover',
      'Hasta 50.000 km',
      'Más de $ 10.000 a $ 15.000',
      'Core i5-8350U · 8 GB',
    ])
    expect(pageShareFilters(document.createElement('div'))).toEqual([])
  })

  it('joins whole filters and says how many it left out', () => {
    expect(joinShareFilters(SUV, 240)).toBe(SUV.join(' · '))
    expect(joinShareFilters(SUV, 45)).toBe('SUV o crossover · Desde 2022 · +2')
    expect(joinShareFilters([], 240)).toBe('')
    expect(joinShareFilters(['x'.repeat(300)], 240)).toBe('')
  })
})

describe('the filters on the card', () => {
  const inside = ({ size, pills }: ReturnType<typeof layoutSharePills>, height: number) =>
    pills.every(
      pill => pill.x >= 0 && pill.x + pill.width <= 1088 && pill.y + pillHeight(size) <= height
    )

  it('draws all of them, in the biggest letter that fits', () => {
    const few = layoutSharePills(SUV, measure, 1088, 226)
    expect(few.pills.map(pill => pill.text)).toEqual(SUV)
    expect(few.size).toBe(40)
    expect(inside(few, 226)).toBe(true)

    const many = Array.from({ length: 14 }, (_, index) => `Filtro número ${index}`)
    const full = layoutSharePills(many, measure, 1088, 226)
    expect(full.pills.map(pill => pill.text)).toEqual(many)
    expect(full.size).toBeLessThan(40)
    expect(inside(full, 226)).toBe(true)
  })

  it('counts what is left when not even the smallest letter fits', () => {
    const labels = Array.from({ length: 60 }, (_, index) => `Filtro número ${index}`)
    const { pills, size } = layoutSharePills(labels, measure, 1088, 226)
    expect(pills.at(-1)!.text).toBe(`+${60 - (pills.length - 1)}`)
    expect(inside({ size, pills }, 226)).toBe(true)
  })

  it('keeps a long list whole, one pill per name', () => {
    const barrios = Array.from({ length: 12 }, (_, index) => `Villa Española ${index}`)
    const { pills } = layoutSharePills(['Montevideo', barrios.join(', ')], measure, 1088, 226)
    expect(pills.map(pill => pill.text)).toEqual(['Montevideo', ...barrios])
  })

  it('prefers a smaller letter to cutting a filter', () => {
    const long = 'Sin reportes de dos o más usuarios en los últimos treinta días'
    const { pills, size } = layoutSharePills([long], measure, 1088, 226)
    expect(pills[0]!.text).toBe(long)
    expect(size).toBeLessThan(40)
  })

  it('cuts one endless filter to the card', () => {
    const { pills } = layoutSharePills(['x'.repeat(400)], measure, 1088, 226)
    expect(pills[0]!.text).toMatch(/…$/)
    expect(pills[0]!.width).toBeLessThanOrEqual(1088)
  })
})
