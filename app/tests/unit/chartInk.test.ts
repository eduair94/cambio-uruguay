// @vitest-environment jsdom
// Nine pages drew their axes in Chart.js's own #666 on the dark theme, and /comparar wrote a pale
// grey legend that disappeared on the light one (visual sweep, 2026-12-22). The ink belongs to the
// shared components; a page only writes a colour when the colour means something.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { withChartInk } from '../../utils/chartInk'

const read = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8')

describe('tinta de los gráficos', () => {
  it('toma el texto y la línea del contenedor, y respeta lo que la página escribió', () => {
    const wrapper = document.createElement('div')
    wrapper.style.color = 'rgb(1, 2, 3)'
    wrapper.style.borderColor = 'rgb(4, 5, 6)'
    document.body.append(wrapper)
    expect(withChartInk(wrapper, { responsive: true })).toEqual({
      color: 'rgb(1, 2, 3)',
      borderColor: 'rgb(4, 5, 6)',
      responsive: true,
    })
    expect(withChartInk(wrapper, { color: 'red' }).color).toBe('red')
  })

  for (const file of ['BarChart.vue', 'LineChart.vue']) {
    it(`${file} la usa y se vuelve a dibujar al cambiar de tema`, () => {
      const source = read(`components/charts/${file}`)
      expect(source).toContain('withChartInk(canvas.parentElement, this.options)')
      expect(source).toMatch(/themeName: \{\s*flush: 'post'/)
      expect(source).toContain('color: var(--cu-ink-soft)')
    })
  }

  it('/comparar no fija un gris que sólo se lee en un tema', () => {
    expect(read('pages/comparar.vue')).not.toMatch(/color: '#(?:e0e0e0|9e9e9e)'/)
  })
})
