// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { layoutSharePills } from '../../utils/shareCard'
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
  type Layout = ReturnType<typeof layoutSharePills>
  const texts = ({ pills }: Layout) => pills.map(pill => pill.lines.join(' '))
  const inside = ({ pills }: Layout, height: number) =>
    pills.every(
      pill => pill.x >= 0 && pill.x + pill.width <= 1088 && pill.y + pill.height <= height
    )
  const apart = ({ pills }: Layout) =>
    pills.every((a, index) =>
      pills
        .slice(index + 1)
        .every(
          b =>
            a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y
        )
    )

  it('draws all of them, in the biggest letter that fits', () => {
    const few = layoutSharePills(SUV, measure, 1088, 226)
    expect(texts(few)).toEqual(SUV)
    expect(few.size).toBe(40)
    expect(inside(few, 226) && apart(few)).toBe(true)

    const many = Array.from({ length: 14 }, (_, index) => `Filtro número ${index}`)
    const full = layoutSharePills(many, measure, 1088, 226)
    expect(texts(full)).toEqual(many)
    expect(full.size).toBeLessThan(40)
    expect(inside(full, 226) && apart(full)).toBe(true)
  })

  // Split into one pill per name, «Sin Pocitos, Cordón» read as if Cordón had been chosen.
  it('keeps a long list in one pill, with its «Sin», and the filters after it', () => {
    const barrios =
      'Pocitos, Cordón, Centro, Aguada, Malvín, Buceo, Unión, La Blanqueada, Parque Rodó, Palermo, Barrio Sur, Punta Carretas, Tres Cruces, Carrasco, Prado, Goes, Reducto, Brazo Oriental, Sayago, Colón'
    for (const list of [barrios, `Sin ${barrios}`]) {
      const labels = ['Montevideo', list, 'Apartamento', '2+ dormitorios', 'Hasta $ 35.000']
      const layout = layoutSharePills(labels, measure, 1088, 226)
      expect(texts(layout)).toEqual(labels)
      expect(inside(layout, 226) && apart(layout)).toBe(true)
    }
  })

  it('cuts the endless list before dropping another filter', () => {
    const list = Array.from({ length: 60 }, (_, index) => `Villa Española ${index}`).join(', ')
    const layout = layoutSharePills(['Montevideo', list, 'Apartamento'], measure, 1088, 226)
    const shown = texts(layout)
    expect([shown[0], shown[2]]).toEqual(['Montevideo', 'Apartamento'])
    expect(shown[1]).toMatch(/^Villa Española 0, .*…$/)
    expect(inside(layout, 226) && apart(layout)).toBe(true)
  })

  it('counts what is left when not even the smallest letter fits', () => {
    const labels = Array.from({ length: 60 }, (_, index) => `Filtro número ${index}`)
    const layout = layoutSharePills(labels, measure, 1088, 226)
    expect(texts(layout).at(-1)).toBe(`+${60 - (layout.pills.length - 1)}`)
    expect(inside(layout, 226)).toBe(true)
  })

  it('cuts one endless filter to the card', () => {
    const layout = layoutSharePills(['x'.repeat(4000)], measure, 1088, 226)
    expect(texts(layout)[0]).toMatch(/…$/)
    expect(inside(layout, 226)).toBe(true)
  })
})
