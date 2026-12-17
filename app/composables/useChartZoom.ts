import { Chart as ChartJS, type Chart } from 'chart.js'
import zoomPlugin from 'chartjs-plugin-zoom'
import { ref, shallowRef } from 'vue'

// Registered once for every chart, and inert on the ones that do not ask for it: the plugin only
// acts on a chart whose `options.plugins.zoom` enables wheel, pinch or pan. Safe on the server —
// it touches `window` only inside its event handlers.
ChartJS.register(zoomPlugin)

/** What vue-chartjs exposes through a template ref: the Chart.js instance. */
interface ChartComponent {
  chart?: Chart
}

/**
 * Zoom and pan along the x axis of a Chart.js chart: mouse wheel and two-finger pinch zoom, drag
 * (or one-finger swipe) moves the window, and the axis can never leave the data.
 *
 * The wheel only zooms OUT while the chart is zoomed. A reader scrolling down the page with the
 * cursor over an unzoomed chart gets the page scroll they expected, instead of a chart that
 * swallows the wheel; scrolling the other way zooms in, which is what reaching for the wheel over a
 * chart means. On touch the canvas keeps `touch-action: pan-y`, so a vertical swipe still scrolls
 * the page.
 *
 * `minRange` is the narrowest window, in x-axis units: on a category axis that is data points.
 */
export function useChartZoom(options: { minRange?: number } = {}) {
  const chartRef = shallowRef<ChartComponent | null>(null)
  const zoomed = ref(false)

  const sync = ({ chart }: { chart: Chart }) => {
    zoomed.value = chart.isZoomedOrPanned()
  }

  const zoomOptions = {
    limits: { x: { min: 'original', max: 'original', minRange: options.minRange ?? 7 } },
    pan: { enabled: true, mode: 'x', onPanComplete: sync },
    zoom: {
      mode: 'x',
      wheel: { enabled: true, speed: 0.12 },
      pinch: { enabled: true },
      onZoomStart: ({ chart, event }: { chart: Chart; event: Event }) => {
        const wheel = event as WheelEvent
        // Wheel down over a chart that is not zoomed = the reader is scrolling the page.
        if (event.type === 'wheel' && wheel.deltaY > 0 && !chart.isZoomedOrPanned()) return false
        return true
      },
      onZoomComplete: sync,
    },
  }

  /** Back to the whole series. */
  function reset() {
    chartRef.value?.chart?.resetZoom('none')
    zoomed.value = false
  }

  /** Show only `[min, max]` (x-axis units), e.g. the weeks around a picked day. */
  function focus(range: { min: number; max: number }) {
    const chart = chartRef.value?.chart
    if (!chart) return
    chart.zoomScale('x', range, 'default')
    zoomed.value = chart.isZoomedOrPanned()
  }

  return { chartRef, zoomed, zoomOptions, reset, focus }
}
