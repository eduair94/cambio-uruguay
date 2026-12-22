// @vitest-environment jsdom
// Nine pages drew their axes in Chart.js's own #666 on the dark theme, and /comparar wrote a pale
// grey legend that disappeared on the light one (visual sweep, 2026-12-22). The ink belongs to the
// shared components; a page only writes a colour when the colour means something.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
} from 'chart.js'
import { describe, expect, it } from 'vitest'
import { withChartInk } from '../../utils/chartInk'

const read = (path: string) => readFileSync(join(__dirname, '..', '..', path), 'utf8')

Chart.register(CategoryScale, LinearScale, LineController, LineElement, PointElement)

describe('tinta de los gráficos', () => {
  // Against Chart.js itself: the first version set `options.color` alone, which the legend reads and
  // the axes ignore, and a test of the object it returned stayed green (2026-12-22).
  const draw = (options: object) => {
    const wrapper = document.createElement('div')
    wrapper.style.color = 'rgb(1, 2, 3)'
    wrapper.style.borderColor = 'rgb(4, 5, 6)'
    const canvas = document.createElement('canvas')
    wrapper.append(canvas)
    document.body.append(wrapper)
    const state: Record<string, unknown> = { canvas }
    const context = new Proxy(state, {
      get: (target, key: string) =>
        key in target
          ? target[key]
          : key === 'measureText'
            ? () => ({ width: 10 })
            : () => ({ addColorStop: () => {} }),
    })
    canvas.getContext = (() => context) as never
    return new Chart(canvas, {
      type: 'line',
      data: { labels: ['a', 'b'], datasets: [{ label: 's', data: [1, 2] }] },
      options: { responsive: false, animation: false, ...withChartInk(wrapper, options) } as never,
    })
  }
  const ink = (chart: Chart, axis: string) => {
    const { ticks, grid } = chart.scales[axis]!.options as unknown as {
      ticks: { color: string }
      grid: { color: string }
    }
    return [ticks.color, grid.color]
  }

  it('la leen la leyenda y los dos ejes, los declare la página o no', () => {
    const chart = draw({ scales: { x: { ticks: { maxRotation: 0 } } } })
    expect(chart.options.color).toBe('rgb(1, 2, 3)')
    expect(ink(chart, 'x')).toEqual(['rgb(1, 2, 3)', 'rgb(4, 5, 6)'])
    expect(ink(chart, 'y')).toEqual(['rgb(1, 2, 3)', 'rgb(4, 5, 6)'])
    expect((chart.scales.x!.options as { ticks: { maxRotation: number } }).ticks.maxRotation).toBe(
      0
    )
  })

  it('respeta el color que la página escribió', () => {
    const chart = draw({ scales: { y: { ticks: { color: 'red' }, grid: { color: 'blue' } } } })
    expect(ink(chart, 'y')).toEqual(['red', 'blue'])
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
